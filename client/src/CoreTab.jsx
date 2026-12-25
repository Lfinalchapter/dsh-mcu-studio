import React, { useRef, useState } from 'react';
import {
  coreStateLabel,
  coreStateTone,
  fmtInt,
  formatRegisterHex,
  registerDisplayName,
} from './format.js';
import { Notice, Spinner } from './ui.jsx';

const ACTIONS = [
  { action: 'halt', label: '暂停', busy: '正在暂停…' },
  { action: 'resume', label: '继续', busy: '正在继续…' },
  { action: 'step', label: '单步', busy: '正在单步…' },
  { action: 'reset-run', label: '复位并运行', busy: '正在复位并运行…' },
  { action: 'reset-halt', label: '复位并暂停', busy: '正在复位并暂停…' },
  { action: 'refresh', label: '刷新', busy: '正在刷新…' },
];

function actionDisabledReason(action, { connected, online, activeOperation, busy, state, pending }) {
  if (!connected) return '请先连接目标。';
  if (!online) return '状态同步中断，恢复后才能操作。';
  if (activeOperation) return '硬件操作进行中，请等待完成或取消。';
  if (busy) return pending ? '正在等待上一个内核操作完成。' : '正在执行内核操作。';
  if (action === 'step' && state !== 'halted') {
    return state === 'running' ? '单步需要先暂停内核。' : '内核状态未知；请先刷新或重新连接。';
  }
  if (action === 'halt' && state === 'halted') return '内核已经暂停。';
  if (action === 'resume' && state === 'running') return '内核已经在运行。';
  return '';
}

/** Core control + registers. Registers are only shown while the core is known halted. */
export function CoreTab({ snapshot, api, online }) {
  const connection = snapshot.connection || {};
  const status = connection.status || 'disconnected';
  const connected = status === 'ready';
  const activeOperation = snapshot.activeOperation || null;
  const target = connection.target || null;
  const state = target && target.state ? target.state : 'unknown';
  const registers = Array.isArray(target && target.registers) ? target.registers : [];

  const [pending, setPending] = useState(null);
  const pendingRef = useRef(null);
  const [feedback, setFeedback] = useState(null);

  const busy = pending !== null;

  async function run(action) {
    if (pendingRef.current) return;
    const def = ACTIONS.find((a) => a.action === action);
    const reason = actionDisabledReason(action, { connected, online, activeOperation, busy, state, pending });
    if (reason) return;
    pendingRef.current = action;
    setPending(action);
    setFeedback(null);
    try {
      const res = await api.post('/core', { action });
      if (res.ok) {
        const nextState = res.data?.state?.connection?.target?.state;
        setFeedback({
          tone: 'success',
          text: `${def ? def.label : action} 完成：内核${coreStateLabel(nextState)}。`,
        });
        if (res.data && res.data.state) api.applyState(res.data.state);
      } else {
        setFeedback({
          tone: 'error',
          text: `${def ? def.label : action} 失败（${res.error.code || 'ERROR'}）：${res.error.message}`,
        });
      }
    } finally {
      pendingRef.current = null;
      setPending(null);
    }
  }

  const showRegs = connected && state === 'halted' && registers.length > 0;

  let regsEmpty = null;
  if (!connected) {
    regsEmpty = status === 'error'
      ? '连接已失效、内核状态未知：旧寄存器已隐藏。请重新连接后再查看。'
      : '连接目标后可查看内核寄存器。';
  } else if (state === 'running') {
    regsEmpty = '内核运行中，暂停后可查看寄存器。运行状态下不会展示或保留上一组寄存器。';
  } else if (state === 'unknown' || !target) {
    regsEmpty = '内核状态未知，旧寄存器已隐藏。请点击“刷新”或重新连接后再读取。';
  } else if (registers.length === 0) {
    regsEmpty = '目标没有返回寄存器数据。可点击“刷新”重试，或重新连接目标。';
  }

  return (
    <>
      {connected && !online ? (
        <Notice tone="warn">状态同步中断，正在重试；恢复前内核操作不可用。</Notice>
      ) : null}

      <section className="mcu-card" aria-labelledby="mcu-core-title">
        <div className="mcu-card-head">
          <h2 id="mcu-core-title" className="mcu-h2"><span className="mcu-kicker">CORE</span> 内核控制</h2>
          <div className="mcu-core-badge-row">
            <span className="mcu-hint">{connected && target?.name ? <code>{target.name}</code> : '未连接目标'}</span>
            <span className={`mcu-statebadge is-${connected ? coreStateTone(state) : 'idle'}`}>
              <span className="mcu-dot" aria-hidden="true" />
              {connected ? coreStateLabel(state) : '未连接'}
            </span>
          </div>
        </div>

        <div className="mcu-core-buttons" role="group" aria-label="内核操作">
          {ACTIONS.map((def) => {
            const reason = actionDisabledReason(def.action, { connected, online, activeOperation, busy, state, pending });
            const isPending = pending === def.action;
            const isPrimaryState = def.action === 'resume' && state === 'halted';
            return (
              <button
                key={def.action}
                type="button"
                className={`mcu-btn${isPrimaryState ? ' mcu-btn-primary' : def.action === 'refresh' ? ' mcu-btn-ghost' : ''}`}
                onClick={() => run(def.action)}
                disabled={Boolean(reason)}
                title={reason || `内核操作：${def.label}`}
                aria-busy={isPending ? 'true' : undefined}
              >
                {isPending ? (
                  <>
                    <Spinner /> {def.busy}
                  </>
                ) : (
                  def.label
                )}
              </button>
            );
          })}
        </div>

        {!connected ? (
          <p className="mcu-hint">
            {status === 'error'
              ? '连接已失效：请先到页面顶部重新连接；重新连接时 OpenOCD 会再次暂停内核并读取 Flash 与寄存器。'
              : '连接目标后可用：暂停、继续、单步、复位并运行、复位并暂停、刷新。'}
          </p>
        ) : (
          <p className="mcu-hint">
            单步仅在“已暂停”时可用；暂停/继续与当前状态不符时也会禁用。所有内核操作都会在读回结果后刷新上方状态。
            断开连接时是否恢复目标运行可在页面顶部勾选。
          </p>
        )}

        {feedback ? (
          <Notice tone={feedback.tone === 'success' ? 'success' : 'error'}>{feedback.text}</Notice>
        ) : null}
      </section>

      <section className="mcu-card" aria-labelledby="mcu-regs-title">
        <div className="mcu-card-head">
          <h2 id="mcu-regs-title" className="mcu-h2"><span className="mcu-kicker">REGISTERS</span> 寄存器</h2>
          <span className="mcu-hint">
            {showRegs ? `${fmtInt(registers.length)} 个 · 来自 OpenOCD 的暂停快照` : '仅在已暂停且状态已知时显示'}
          </span>
        </div>

        {showRegs ? (
          <div className="mcu-table-scroll" tabIndex={0} role="region" aria-label="内核寄存器表">
            <table className="mcu-table mcu-reg-table">
              <thead>
                <tr>
                  <th scope="col">名称</th>
                  <th scope="col">位宽</th>
                  <th scope="col">十六进制值</th>
                </tr>
              </thead>
              <tbody>
                {registers.map((reg, i) => {
                  const raw = String(reg?.name ?? '');
                  const shown = registerDisplayName(raw);
                  return (
                    <tr key={`${raw}-${i}`}>
                      <th scope="row" className="mcu-reg-name" title={shown !== raw ? `原始名称：${raw}` : raw}>
                        {shown || '—'}
                      </th>
                      <td>{Number.isFinite(reg?.bits) ? `${reg.bits} 位` : '—'}</td>
                      <td className="mcu-mono mcu-reg-value">{formatRegisterHex(reg?.hex)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mcu-empty">{regsEmpty}</div>
        )}
      </section>
    </>
  );
}
