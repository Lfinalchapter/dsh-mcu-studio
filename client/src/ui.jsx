import React, { useEffect, useRef, useState } from 'react';
import {
  bytesToHexPreview,
  describeResult,
  eraseModeLabel,
  fmtBytes,
  fmtClock,
  fmtDuration,
  fmtHex,
  fmtInt,
  formatIndexRanges,
  kindLabel,
  phaseLabel,
  resetAfterLabel,
} from './format.js';

export function Spinner({ large = false }) {
  return <span className={`mcu-spinner${large ? ' is-large' : ''}`} aria-hidden="true" />;
}

/** Inline alert box. tone: info | warn | error | success */
export function Notice({ tone = 'info', title, children, role, className = '' }) {
  const glyph = tone === 'error' ? '!' : tone === 'success' ? '✓' : tone === 'warn' ? '!' : 'i';
  return (
    <div
      className={`mcu-alert is-${tone} ${className}`.trim()}
      role={role || (tone === 'error' ? 'alert' : 'status')}
    >
      <span className="mcu-alert-glyph" aria-hidden="true">{glyph}</span>
      <div className="mcu-alert-body">
        {title ? <div className="mcu-alert-title">{title}</div> : null}
        <div className="mcu-alert-text">{children}</div>
      </div>
    </div>
  );
}

export function Toasts({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null;
  return (
    <div className="mcu-toasts" aria-label="通知">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`mcu-toast is-${t.kind || 'info'}`}
          role={t.kind === 'error' ? 'alert' : 'status'}
        >
          <div className="mcu-toast-main">
            <div className="mcu-toast-title">{t.title}</div>
            {t.message ? <div className="mcu-toast-msg">{t.message}</div> : null}
          </div>
          <button type="button" className="mcu-iconbtn" aria-label="关闭通知" onClick={() => onDismiss(t.id)}>
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

/** Sticky bar shown while activeOperation exists on any tab. */
export function OperationBar({ op, cancelling, onCancel }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [op.id]);

  const elapsed = Math.max(0, now - (Number.isFinite(op.startedAt) ? op.startedAt : now));
  const p = op.progress;
  const determinate = Boolean(
    p && Number.isFinite(p.total) && p.total > 0 && Number.isFinite(p.done),
  );
  const pct = determinate ? Math.max(0, Math.min(100, Math.round((p.done / p.total) * 100))) : null;

  return (
    <div className="mcu-opbar" role="group" aria-label="活动硬件操作">
      <div className="mcu-opbar-row">
        <Spinner />
        <span className="mcu-chip is-kind">{kindLabel(op.kind)}</span>
        <span className="mcu-chip is-phase">{phaseLabel(op.phase)}</span>
        <span className="mcu-opbar-msg">{op.message || '正在执行…'}</span>
        <span className="mcu-opbar-elapsed" title="已耗时">
          <span className="mcu-opbar-elapsed-k">已耗时</span> {fmtDuration(elapsed)}
        </span>
        {op.cancellable ? (
          <button
            type="button"
            className="mcu-btn mcu-btn-sm mcu-btn-danger-outline"
            onClick={onCancel}
            disabled={cancelling}
          >
            {cancelling ? '正在取消…' : '取消操作'}
          </button>
        ) : (
          <span className="mcu-opbar-lock">{cancelling ? '正在取消…' : '正在收尾，不可取消'}</span>
        )}
      </div>
      <div
        className={`mcu-progress ${determinate ? 'is-determinate' : 'is-indeterminate'}`}
        role="progressbar"
        aria-label="操作进度"
        aria-valuemin={determinate ? 0 : undefined}
        aria-valuemax={determinate ? p.total : undefined}
        aria-valuenow={determinate ? Math.min(Math.max(0, p.done), p.total) : undefined}
        aria-valuetext={determinate ? `${pct}%` : '进度不确定'}
      >
        {determinate ? (
          <div className="mcu-progress-fill" style={{ width: `${pct}%` }} />
        ) : (
          <div className="mcu-progress-slide" />
        )}
      </div>
      <div className="mcu-opbar-sub">
        <span className="mcu-opbar-progress-text">
          {determinate ? `进度：${fmtInt(p.done)} / ${fmtInt(p.total)} 字节 · ${pct}%` : '进度：不确定（由 OpenOCD 阶段驱动）'}
        </span>
        <span className="sr-only" aria-live="polite">{`${phaseLabel(op.phase)}：${op.message || ''}`}</span>
      </div>
    </div>
  );
}

/** lastResult strip: always visible until dismissed or replaced by a newer result. */
export function ResultBar({ result, onDismiss }) {
  const info = describeResult(result);
  if (!info) return null;
  return (
    <div
      className={`mcu-resultbar is-${info.tone}`}
      role={info.tone === 'error' ? 'alert' : 'status'}
      aria-label="最近一次操作结果"
    >
      <span className="mcu-resultbar-glyph" aria-hidden="true">
        {info.tone === 'success' ? '✓' : info.tone === 'warn' ? '!' : '×'}
      </span>
      <div className="mcu-resultbar-main">
        <div className="mcu-resultbar-title">
          <strong>{info.title}</strong>
          <span className="mcu-resultbar-meta">
            {kindLabel(result.kind)} · {fmtClock(result.finishedAt)} · 耗时 {fmtDuration(result.durationMs)}
          </span>
        </div>
        <div className="mcu-resultbar-text">{info.text}</div>
        {info.stale && info.staleText ? <div className="mcu-resultbar-warn">{info.staleText}</div> : null}
      </div>
      <button type="button" className="mcu-iconbtn" aria-label="关闭最近结果提示" onClick={onDismiss}>
        ×
      </button>
    </div>
  );
}

function PlanRow({ label, children }) {
  return (
    <div className="plan-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function groupAffected(list) {
  const map = new Map();
  for (const item of list || []) {
    const key = item.bank;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return Array.from(map.entries()).map(([bank, items]) => ({
    bank,
    indices: items.map((item) => item.index),
    totalBytes: items.reduce((sum, item) => sum + (Number(item.size) || 0), 0),
  }));
}

function SegmentsList({ segments }) {
  if (!Array.isArray(segments) || segments.length === 0) return <span>—</span>;
  return (
    <div className="plan-lines">
      {segments.map((seg, i) => (
        <div key={`${seg.address}-${i}`} className="plan-mono-line">
          <code>{fmtHex(seg.address)}</code>
          <span aria-hidden="true">–</span>
          <code>{fmtHex(seg.address + Math.max(0, seg.size - 1))}</code>
          <span className="plan-dim">（{fmtBytes(seg.size)}）</span>
        </div>
      ))}
    </div>
  );
}

/**
 * Two-step destructive confirmation. Only rendered after POST /plans succeeded.
 * Escape / backdrop close only while not executing. Initial focus goes to Cancel.
 */
export function PlanDialog({ plan, context, busy, onConfirm, onCancel }) {
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const cancelRefFn = useRef(onCancel);
  cancelRefFn.current = onCancel;

  useEffect(() => {
    const previous = typeof document !== 'undefined' ? document.activeElement : null;
    const timer = setTimeout(() => {
      if (cancelRef.current) cancelRef.current.focus();
    }, 0);
    return () => {
      clearTimeout(timer);
      if (previous && typeof previous.focus === 'function') {
        try {
          previous.focus();
        } catch {
          // The trigger may be gone after a tab switch; nothing to restore.
        }
      }
    };
  }, []);

  useEffect(() => {
    function onKeyDown(event) {
      if (!dialogRef.current) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (!busyRef.current) cancelRefFn.current?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const nodes = Array.from(
        dialogRef.current.querySelectorAll(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0);
      if (nodes.length === 0) {
        event.preventDefault();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement;
      if (!dialogRef.current.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, []);

  const type = plan.type;
  const d = plan.details || {};
  const chipErase = type === 'erase-chip' || (type === 'program' && d.eraseMode === 'chip');
  const title =
    type === 'program'
      ? '确认烧录并校验'
      : type === 'erase-sectors'
        ? '确认擦除所选扇区'
        : type === 'erase-chip'
          ? '确认全片擦除'
          : '确认写入内存';
  const confirmLabel =
    type === 'program'
      ? '确认烧录'
      : type === 'erase-sectors'
        ? '确认擦除'
        : type === 'erase-chip'
          ? '确认全片擦除'
          : '确认写入';
  const titleId = 'mcu-plan-title';
  const descId = 'mcu-plan-desc';

  let body = null;
  if (type === 'program') {
    const affected = groupAffected(d.affectedSectors);
    const affectedBytes = (d.affectedSectors || []).reduce((sum, s) => sum + (Number(s.size) || 0), 0);
    body = (
      <>
        {chipErase ? (
          <div className="plan-danger-banner">
            <strong>不可恢复：</strong>
            先全片擦除会清空目标 Flash 存储体{(d.bankIndices || []).map((n) => ` ${n}`).join('、')} 的全部内容，包括不属于该固件的区域。
          </div>
        ) : null}
        <dl className="plan-rows">
          <PlanRow label="目标">
            <strong>{context?.targetName || '目标'}</strong>
            {context?.targetConfig ? <span className="plan-dim"> · target/{context.targetConfig}.cfg</span> : null}
            {context?.probe ? <span className="plan-dim"> · 探针 {context.probe}</span> : null}
          </PlanRow>
          <PlanRow label="固件摘要">
            <strong>{d.imageName || '—'}</strong>
            <span className="plan-dim">
              {' '}· {String(d.format || '').toUpperCase()} · {fmtBytes(d.totalBytes)}
            </span>
            <div className="plan-hash">
              <span className="plan-hash-k">SHA-256</span>
              <code>{d.imageSha256 || '—'}</code>
            </div>
          </PlanRow>
          <PlanRow label="加载地址范围">
            <SegmentsList segments={d.segments} />
          </PlanRow>
          <PlanRow label="擦除模式">
            <strong>{eraseModeLabel(d.eraseMode)}</strong>
            {chipErase ? (
              <span className="plan-dim"> · 先擦除 Flash 存储体 {(d.bankIndices || []).join('、') || '—'}</span>
            ) : d.sectorsKnown === false ? (
              <div className="plan-note">扇区几何未知：“按需擦除”由 OpenOCD 按其默认方式处理，无法在确认前列出具体擦除扇区。</div>
            ) : affected.length > 0 ? (
              <div className="plan-note">
                将擦除 {fmtInt((d.affectedSectors || []).length)} 个受影响扇区（共 {fmtBytes(affectedBytes)}）：
                {affected.map((g) => (
                  <div key={g.bank} className="plan-mono-line">
                    存储体 {g.bank}：{formatIndexRanges(g.indices, '#')}（{fmtBytes(g.totalBytes)}）
                  </div>
                ))}
              </div>
            ) : (
              <div className="plan-note">没有匹配到需要按需擦除的扇区；OpenOCD 将按其默认流程写入，请核对上面的加载地址范围。</div>
            )}
          </PlanRow>
          <PlanRow label="复位方式">
            <strong>{resetAfterLabel(d.resetAfter)}</strong>
          </PlanRow>
        </dl>
        <p className="plan-footnote">确认后才会执行；写入完成后由 OpenOCD 回读校验，只有结果带 verified=true 才显示“已校验”。</p>
      </>
    );
  } else if (type === 'erase-sectors') {
    const ranges = Array.isArray(d.ranges) ? d.ranges : [];
    body = (
      <>
        <div className="plan-danger-banner">
          <strong>不可恢复：</strong>所选扇区中的内容将被永久擦除，不会自动备份。
        </div>
        <dl className="plan-rows">
          <PlanRow label="目标">
            <strong>{context?.targetName || '目标'}</strong>
            {context?.probe ? <span className="plan-dim"> · 探针 {context.probe}</span> : null}
          </PlanRow>
          <PlanRow label="Flash 存储体">
            存储体 <strong>{d.bank}</strong>
            {context?.bank ? <span className="plan-dim"> · {context.bank.name} · {fmtHex(context.bank.base)}，{fmtBytes(context.bank.size)}</span> : null}
          </PlanRow>
          <PlanRow label="已选扇区">
            {formatIndexRanges(d.sectors || [], '#') || '—'}
          </PlanRow>
          <PlanRow label="合计大小">
            {fmtInt((d.sectors || []).length)} 个扇区 · {fmtBytes(d.totalBytes)}（{fmtInt(d.totalBytes)} 字节）
          </PlanRow>
          <PlanRow label="擦除范围">
            <div className="plan-ranges">
              {ranges.length === 0 ? '—' : ranges.map((r) => (
                <div key={`${r.bank}-${r.index}`} className="plan-range-line">
                  <span className="plan-range-idx">#{r.index}</span>
                  <code>{fmtHex(r.start)}</code>
                  <span aria-hidden="true">–</span>
                  <code>{fmtHex(r.start + r.size - 1)}</code>
                  <span className="plan-dim">{fmtBytes(r.size)}</span>
                </div>
              ))}
            </div>
          </PlanRow>
        </dl>
        <p className="plan-footnote">确认后才会执行；擦除期间请勿断开探针或断电。</p>
      </>
    );
  } else if (type === 'erase-chip') {
    const banks = Array.isArray(d.banks) ? d.banks : [];
    body = (
      <>
        <div className="plan-danger-banner is-strong">
          <strong>危险 · 不可恢复：</strong>全片擦除会清空整个 Flash 存储体。固件、配置与校准数据都会丢失，且无法撤销。
        </div>
        <dl className="plan-rows">
          <PlanRow label="目标">
            <strong>{context?.targetName || '目标'}</strong>
            {context?.probe ? <span className="plan-dim"> · 探针 {context.probe}</span> : null}
          </PlanRow>
          <PlanRow label="Flash 存储体">
            {(d.bankIndices || []).length > 0 ? (d.bankIndices || []).map((n) => (
              <span key={n} className="mcu-tag">存储体 {n}</span>
            )) : '—'}
          </PlanRow>
          <PlanRow label="擦除范围">
            <div className="plan-ranges">
              {banks.length === 0 ? '—' : banks.map((b) => (
                <div key={b.index} className="plan-range-line">
                  <span className="plan-range-idx">存储体 {b.index}</span>
                  <code>{fmtHex(b.base)}</code>
                  <span aria-hidden="true">–</span>
                  <code>{fmtHex(b.base + b.size - 1)}</code>
                  <span className="plan-dim">{fmtBytes(b.size)}{b.sectorsKnown ? '' : ' · 扇区几何未知'}</span>
                </div>
              ))}
            </div>
          </PlanRow>
          <PlanRow label="擦除总量">
            <strong>{fmtBytes(d.totalBytes)}</strong>
            <span className="plan-dim">（{fmtInt(d.totalBytes)} 字节）</span>
          </PlanRow>
        </dl>
        <p className="plan-footnote">全片擦除完成后目标 Flash 为空；请准备好要重新烧录的固件。控制台会在完成后报告结果。</p>
      </>
    );
  } else if (type === 'memory-write') {
    const bytes = d.hex ? (() => {
      const clean = String(d.hex).replace(/[^0-9a-fA-F]/g, '');
      const out = [];
      for (let i = 0; i < clean.length; i += 2) out.push(parseInt(clean.slice(i, i + 2), 16));
      return out;
    })() : [];
    body = (
      <>
        <Notice tone="warn" title="仅用于 RAM 或外设寄存器">
          不要用原始写入烧录 Flash。若地址落在已知 Flash 存储体内，服务端会拒绝计划；Flash 编程请使用“烧录”页。
        </Notice>
        <dl className="plan-rows">
          <PlanRow label="目标">
            <strong>{context?.targetName || '目标'}</strong>
            <span className="plan-dim"> · 内核已暂停</span>
          </PlanRow>
          <PlanRow label="写入地址">
            <code>{fmtHex(d.address)}</code>
          </PlanRow>
          <PlanRow label="长度">
            {fmtInt(d.length)} 字节
          </PlanRow>
          <PlanRow label="写入内容">
            <code className="plan-hex">
              {bytes.length ? bytesToHexPreview(bytes, 256) : (d.hex || '—')}
            </code>
          </PlanRow>
          <PlanRow label="内容摘要">
            <div className="plan-hash">
              <span className="plan-hash-k">SHA-256</span>
              <code>{d.sha256 || '—'}</code>
            </div>
          </PlanRow>
          <PlanRow label="Flash 重叠">
            {d.flashOverlap === false ? '未落在已知 Flash 存储体内（服务端已校验）' : '请核对目标地址'}
          </PlanRow>
        </dl>
        <p className="plan-footnote">确认后才会写入，并在写入后回读校验；回读不一致会判定失败。</p>
      </>
    );
  }

  const expiry = Number.isFinite(plan.expiresAt) ? `有效期至 ${fmtClock(plan.expiresAt)}` : '';

  return (
    <div
      className="mcu-modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        className={`mcu-modal${chipErase ? ' is-danger' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="mcu-modal-head">
          <span className="mcu-modal-glyph" aria-hidden="true">!</span>
          <div className="mcu-modal-heading">
            <h2 id={titleId}>{title}</h2>
            <p id={descId} className="mcu-modal-summary">{plan.summary || ''}</p>
          </div>
        </div>
        <div className="mcu-modal-body">{body}</div>
        <div className="mcu-modal-foot">
          <span className="mcu-modal-expiry">
            计划仅可执行一次{expiry ? ` · ${expiry}` : ''}
          </span>
          <div className="mcu-modal-actions">
            <button ref={cancelRef} type="button" className="mcu-btn" onClick={onCancel} disabled={busy}>
              取消
            </button>
            <button
              type="button"
              className={`mcu-btn ${chipErase || type === 'erase-sectors' || type === 'memory-write' ? 'mcu-btn-danger' : 'mcu-btn-primary'}`}
              onClick={onConfirm}
              disabled={busy}
            >
              {busy ? '正在提交…' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
