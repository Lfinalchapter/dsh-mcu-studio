import React, { useEffect, useMemo, useState } from 'react';
import { Notice, Spinner } from './ui.jsx';

// Windows PnP shows USB serial spaces as underscores; Host de-obfuscates them, so spaces are valid.
const SERIAL_RE = /^[A-Za-z0-9._: -]{1,128}$/;

export function deriveSerial(form) {
  const choice = form.probeChoice || 'auto';
  if (choice === 'auto') return { ok: true, serial: null };
  if (choice === 'manual') {
    const value = String(form.manualSerial || '').trim();
    if (!value) return { ok: false, serial: null, error: '请输入探针序列号，或改回“自动选择”。' };
    if (!SERIAL_RE.test(value)) {
      return {
        ok: false,
        serial: null,
        error: '序列号只能包含字母、数字、点、下划线、冒号、连字符和空格（1–128 个字符）。',
      };
    }
    return { ok: true, serial: value };
  }
  if (choice.startsWith('serial:')) {
    const value = choice.slice('serial:'.length);
    if (SERIAL_RE.test(value)) return { ok: true, serial: value };
    return { ok: false, serial: null, error: '检测到的探针序列号无效，请改用“自动选择”或手动输入。' };
  }
  return { ok: true, serial: null };
}

function probeOptionLabel(probe) {
  const parts = [probe.label || 'DAPLink / CMSIS-DAP'];
  if (probe.serial) parts.push(probe.serial);
  if (probe.vidPid) parts.push(probe.vidPid);
  if (probe.status && probe.status !== 'OK') parts.push(probe.status);
  return parts.join(' · ');
}

/**
 * Environment check + explicit probe / target selection.
 * Rendered only while the connection is not ready (disconnected, error, connecting).
 */
export function ConnectionPanel({
  env,
  connection,
  activeOperation,
  online,
  maxSpeedKHz = 50000,
  busyKeys,
  connectError,
  envError,
  form,
  setForm,
  onConnect,
  onRefreshEnv,
}) {
  const [query, setQuery] = useState('');
  const environment = env || {};
  const envReady = Boolean(environment.ready);
  const targets = Array.isArray(environment.targets) ? environment.targets : [];
  const probes = Array.isArray(environment.probes) ? environment.probes : [];
  const problems = Array.isArray(environment.problems) ? environment.problems : [];
  const warnings = Array.isArray(environment.warnings) ? environment.warnings : [];
  const status = connection?.status || 'disconnected';
  const lastError = connection?.lastError || null;
  const envBusy = Boolean(busyKeys['env-refresh']);
  const connectingLocal = Boolean(busyKeys.connect);
  const connecting = connectingLocal || status === 'connecting';
  const discovering = !envReady && (problems.length === 0 || problems.every((p) => p && p.code === 'DISCOVERING'));

  // Drop selections that no longer exist after an environment refresh.
  useEffect(() => {
    if (!envReady || !form.targetConfig) return;
    if (form.targetConfig === 'auto') return;
    if (!targets.some((t) => t.id === form.targetConfig)) setForm({ targetConfig: '' });
  }, [envReady, targets, form.targetConfig, setForm]);

  useEffect(() => {
    if (!form.probeChoice.startsWith('serial:')) return;
    const serial = form.probeChoice.slice('serial:'.length);
    if (!probes.some((p) => p.serial === serial)) setForm({ probeChoice: 'auto' });
  }, [probes, form.probeChoice, setForm]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return targets;
    return targets.filter((t) => {
      const hay = `${t.id || ''} ${t.group || ''} ${t.path || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [targets, query]);

  const groups = useMemo(() => {
    const map = new Map();
    for (const t of filtered) {
      const key = t.group || '其他';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(t);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const serialInfo = deriveSerial(form);
  const speedRaw = String(form.speedInput ?? '').trim();
  const speedAuto = speedRaw === '';
  const speedNumber = Number(speedRaw);
  const speedOk = speedAuto || (/^\d+$/.test(speedRaw) && Number.isInteger(speedNumber) && speedNumber >= 100 && speedNumber <= maxSpeedKHz);
  const autoTarget = form.targetConfig === 'auto';
  const targetValid = autoTarget
    ? form.transport !== 'jtag'
    : Boolean(form.targetConfig) && targets.some((t) => t.id === form.targetConfig);
  const locked = Boolean(activeOperation) || status === 'disconnecting';
  const canConnect = envReady && online && serialInfo.ok && speedOk && targetValid && !connecting && !locked;

  function submit(event) {
    event.preventDefault();
    if (connecting || !envReady || !online || locked) return;
    if (!serialInfo.ok) return;
    if (!speedOk) return;
    if (!targetValid) return;
    onConnect({
      serial: serialInfo.serial,
      targetConfig: form.targetConfig,
      transport: form.transport === 'jtag' ? 'jtag' : 'swd',
      speedKHz: speedAuto ? 'auto' : speedNumber,
    });
  }

  const chosenTarget = targets.find((t) => t.id === form.targetConfig) || null;

  return (
    <section className="mcu-card mcu-setup" aria-labelledby="mcu-setup-title">
      <div className="mcu-card-head">
        <h2 id="mcu-setup-title" className="mcu-h2">
          <span className="mcu-kicker">LINK</span> 探针与目标
        </h2>
        <span className="mcu-hint">连接后内核会被暂停，并读取寄存器与 Flash 布局</span>
      </div>

      {status === 'error' ? (
        <div className="mcu-alert is-error" role="alert">
          <span className="mcu-alert-glyph" aria-hidden="true">!</span>
          <div className="mcu-alert-body">
            <div className="mcu-alert-title">
              {connection?.target ? '连接已中断，目标状态未知' : '连接失败，目标状态未知'}
            </div>
            <div className="mcu-alert-text">
              {lastError ? (
                <span className="mcu-errcode-line">
                  {lastError.code ? <code className="mcu-code-tag">{lastError.code}</code> : null} {lastError.message}
                </span>
              ) : (
                '上一个连接不可用。'
              )}
              <div>请检查探针、接线与供电后重新连接；在重新连接成功前，请勿继续烧录、擦除或写入内存。</div>
            </div>
          </div>
        </div>
      ) : null}

      {connectError && !(status === 'error' && lastError) ? (
        <Notice tone="error" title="连接失败">
          {connectError.code ? <code className="mcu-code-tag">{connectError.code}</code> : null} {connectError.message}
          <div>请检查探针与目标选择后重试连接。</div>
        </Notice>
      ) : null}

      {status === 'connecting' ? (
        <div className="mcu-inline-status" role="status">
          <Spinner /> 正在连接探针并暂停内核…（OpenOCD 启动可能需要数秒）
        </div>
      ) : null}

      {!envReady ? (
        <div className="mcu-env">
          {discovering ? (
            <div className="mcu-inline-status" role="status">
              <Spinner /> 正在探测本机 OpenOCD 与 DAPLink / CMSIS-DAP 探针…（首次可能需要数秒）
            </div>
          ) : (
            <Notice tone="error" title="环境未就绪">
              需要 OpenOCD 0.12 及可用的 DAPLink 探针。请按下面的提示修复后重新探测。
            </Notice>
          )}
          {problems.length > 0 ? (
            <ul className="mcu-issue-list" aria-label="环境问题">
              {problems.map((p, i) => (
                <li key={`${p?.code || 'problem'}-${i}`} className={discovering && p?.code === 'DISCOVERING' ? 'is-muted' : 'is-problem'}>
                  <span className="mcu-issue-tag">{p?.code || 'PROBLEM'}</span>
                  <span className="mcu-issue-text">{p?.message || String(p)}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {warnings.length > 0 ? (
            <ul className="mcu-issue-list" aria-label="环境警告">
              {warnings.map((w, i) => (
                <li key={`${w?.code || 'warning'}-${i}`} className="is-warning">
                  <span className="mcu-issue-tag">警告 · {w?.code || 'WARNING'}</span>
                  <span className="mcu-issue-text">{w?.message || String(w)}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {envError ? (
            <Notice tone="error" title="重新探测失败">
              {envError.code ? <code className="mcu-code-tag">{envError.code}</code> : null} {envError.message}
            </Notice>
          ) : null}
          <div className="mcu-actions-row">
            <button
              type="button"
              className="mcu-btn"
              onClick={onRefreshEnv}
              disabled={envBusy || Boolean(activeOperation) || !online}
            >
              {envBusy ? '正在重新探测…' : '重新探测环境'}
            </button>
            {warnings.length > 0 && envReady ? <span className="mcu-hint">存在环境警告，见上方列表。</span> : null}
          </div>
        </div>
      ) : null}

      {envReady ? (
        <>
          <div className="mcu-env-line">
            <span className="mcu-dot is-ok" aria-hidden="true" />
            <span className="mcu-env-version">
              OpenOCD <code>{environment.openocd?.version || 'unknown'}</code>
            </span>
            <span className="mcu-env-path" title={environment.openocd?.path || ''}>
              {environment.openocd?.path || '路径未知'}
            </span>
            <span className="mcu-env-count">
              {targets.length} 个目标脚本 · {probes.length} 个检测到的探针
            </span>
            <button
              type="button"
              className="mcu-btn mcu-btn-sm mcu-btn-ghost"
              onClick={onRefreshEnv}
              disabled={envBusy || locked || connecting || !online}
              title="重新扫描 OpenOCD、target 脚本与探针"
            >
              {envBusy ? '探测中…' : '重新探测'}
            </button>
          </div>
          {envError ? (
            <Notice tone="error" title="重新探测失败">
              {envError.code ? <code className="mcu-code-tag">{envError.code}</code> : null} {envError.message}
            </Notice>
          ) : null}
          {warnings.length > 0 ? (
            <ul className="mcu-issue-list" aria-label="环境警告">
              {warnings.map((w, i) => (
                <li key={`${w?.code || 'warning'}-${i}`} className="is-warning">
                  <span className="mcu-issue-tag">警告 · {w?.code || 'WARNING'}</span>
                  <span className="mcu-issue-text">{w?.message || String(w)}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {problems.length > 0 ? (
            <ul className="mcu-issue-list" aria-label="环境问题">
              {problems.map((p, i) => (
                <li key={`${p?.code || 'problem'}-${i}`} className="is-problem">
                  <span className="mcu-issue-tag">{p?.code || 'PROBLEM'}</span>
                  <span className="mcu-issue-text">{p?.message || String(p)}</span>
                </li>
              ))}
            </ul>
          ) : null}

          <form className="mcu-setup-form" onSubmit={submit} noValidate>
            <fieldset className="mcu-fieldset mcu-setup-col" disabled={connecting || locked}>
              <legend>探针与接口</legend>

              <label className="mcu-field">
                <span className="mcu-field-label">调试探针</span>
                <select
                  className="mcu-input"
                  value={form.probeChoice}
                  onChange={(event) => setForm({ probeChoice: event.target.value })}
                  aria-label="调试探针"
                >
                  <option value="auto">自动选择（由 OpenOCD 选择第一个可用探针）</option>
                  {probes.map((probe) => {
                    const serial = probe.serial;
                    if (!serial) {
                      return (
                        <option key={probe.id || probe.label} value={`detected:${probe.id}`} disabled>
                          {probeOptionLabel(probe)}（未读到序列号，请用自动选择或手动输入）
                        </option>
                      );
                    }
                    return (
                      <option key={probe.id || serial} value={`serial:${serial}`}>
                        {probeOptionLabel(probe)}
                      </option>
                    );
                  })}
                  <option value="manual">手动输入序列号…</option>
                </select>
              </label>

              {form.probeChoice === 'manual' ? (
                <label className="mcu-field">
                  <span className="mcu-field-label">探针序列号</span>
                  <input
                    className="mcu-input mcu-mono"
                    type="text"
                    value={form.manualSerial}
                    onChange={(event) => setForm({ manualSerial: event.target.value })}
                    placeholder="例如 0001A0001234"
                    spellCheck={false}
                    autoComplete="off"
                    aria-invalid={!serialInfo.ok && Boolean(form.manualSerial) ? 'true' : undefined}
                    aria-describedby={!serialInfo.ok && form.manualSerial ? 'mcu-manual-serial-error' : undefined}
                  />
                  {!serialInfo.ok && form.manualSerial ? (
                    <span className="mcu-field-error" id="mcu-manual-serial-error" role="alert">{serialInfo.error}</span>
                  ) : (
                    <span className="mcu-field-hint">作为 OpenOCD 的 adapter serial 使用；留空会禁用连接。</span>
                  )}
                </label>
              ) : null}
              {form.probeChoice === 'manual' && !form.manualSerial ? (
                <span className="mcu-field-error" role="alert">{serialInfo.error}</span>
              ) : null}
              {probes.length === 0 ? (
                <span className="mcu-field-hint">未从系统枚举到 DAPLink 探针；仍可用“自动选择”或手动输入序列号连接。</span>
              ) : null}

              <div className="mcu-field-pair">
                <div className="mcu-field">
                  <span className="mcu-field-label" id="mcu-transport-label">传输接口</span>
                  <div className="mcu-segmented" role="radiogroup" aria-labelledby="mcu-transport-label">
                    <label>
                      <input
                        type="radio"
                        name="mcu-transport"
                        value="swd"
                        checked={form.transport !== 'jtag'}
                        onChange={() => setForm({ transport: 'swd' })}
                      />
                      <span>SWD</span>
                    </label>
                    <label>
                      <input
                        type="radio"
                        name="mcu-transport"
                        value="jtag"
                        checked={form.transport === 'jtag'}
                        onChange={() => setForm({ transport: 'jtag' })}
                      />
                      <span>JTAG</span>
                    </label>
                  </div>
                </div>
                <label className="mcu-field">
                  <span className="mcu-field-label">适配器速度（kHz）</span>
                  <input
                    className="mcu-input mcu-mono"
                    type="number"
                    inputMode="numeric"
                    min={100}
                    max={maxSpeedKHz}
                    step={100}
                    placeholder="自动"
                    value={form.speedInput}
                    onChange={(event) => setForm({ speedInput: event.target.value })}
                    aria-invalid={!speedOk ? 'true' : undefined}
                    aria-describedby={!speedOk ? 'mcu-speed-error' : undefined}
                    aria-label="适配器速度（kHz，留空自动）"
                  />
                  {!speedOk ? (
                    <span className="mcu-field-error" id="mcu-speed-error" role="alert">
                      速度需为 100–{maxSpeedKHz} 之间的整数，或留空使用自动选择。
                    </span>
                  ) : speedAuto ? (
                    <span className="mcu-field-hint">留空 = 自动（推荐）：从当前上限（默认 50 MHz）逐级尝试并回退，选通过连接与 16 KiB 回读校验的最高速度；目标识别阶段固定 1000 kHz。</span>
                  ) : (
                    <span className="mcu-field-hint">手动指定 100–{maxSpeedKHz} kHz；清空此栏恢复自动。</span>
                  )}
                </label>
              </div>
            </fieldset>

            <fieldset className="mcu-fieldset mcu-setup-col mcu-target-col" disabled={connecting || locked}>
              <legend>目标</legend>
              <label className={`mcu-target-row mcu-target-auto${autoTarget ? ' is-auto-selected' : ''}`}>
                <input
                  type="radio"
                  name="mcu-target"
                  value="auto"
                  checked={autoTarget}
                  onChange={() => setForm({ targetConfig: 'auto' })}
                />
                <span className="mcu-target-row-main">
                  <span className="mcu-target-id">自动识别（推荐）</span>
                  <span className="mcu-target-path">
                    {form.transport === 'jtag'
                      ? '自动识别目前只支持 SWD；请切回 SWD，或在下方手动选择目标脚本。'
                      : '连接时先读取 CPUID 与 STM32 DBGMCU IDCODE，再自动加载匹配的 OpenOCD target 脚本。'}
                  </span>
                </span>
              </label>
              <div className="mcu-target-search">
                <input
                  className="mcu-input"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="搜索 target id、分组或路径，例如 stm32f1 / STM32"
                  aria-label="搜索目标脚本"
                  autoComplete="off"
                  spellCheck={false}
                />
                {query ? (
                  <button type="button" className="mcu-btn mcu-btn-sm mcu-btn-ghost" onClick={() => setQuery('')}>
                    清除搜索
                  </button>
                ) : null}
              </div>
              <div className="mcu-target-meta">
                <span>
                  共 {targets.length} 个脚本{query ? `，匹配 ${filtered.length} 个` : ''}
                </span>
                <span className="mcu-target-chosen">
                  {autoTarget ? (
                    <>
                      已选：<strong>自动识别</strong>
                      <span className="mcu-hint"> · {form.transport === 'jtag' ? '仅支持 SWD' : '连接时探测'}</span>
                    </>
                  ) : chosenTarget ? (
                    <>
                      已选：<strong>{chosenTarget.id}</strong>
                      <span className="mcu-hint"> · {chosenTarget.group || '其他'}</span>
                    </>
                  ) : (
                    '尚未选择目标或自动识别'
                  )}
                </span>
              </div>
              <div className="mcu-target-list" role="radiogroup" aria-label="目标脚本">
                {targets.length === 0 ? (
                  <div className="mcu-empty mcu-empty-sm">OpenOCD 的 scripts/target 目录里没有可用脚本。</div>
                ) : filtered.length === 0 ? (
                  <div className="mcu-empty mcu-empty-sm">没有匹配“{query.trim()}”的目标脚本，请换个关键字。</div>
                ) : (
                  groups.map(([group, items]) => (
                    <div key={group} className="mcu-target-group">
                      <div className="mcu-target-group-head">{group} <span>{items.length}</span></div>
                      <div className="mcu-target-group-items">
                        {items.map((t) => (
                          <label key={t.id} className="mcu-target-row">
                            <input
                              type="radio"
                              name="mcu-target"
                              value={t.id}
                              checked={form.targetConfig === t.id}
                              onChange={() => setForm({ targetConfig: t.id })}
                            />
                            <span className="mcu-target-row-main">
                              <span className="mcu-target-id">{t.id}</span>
                              <span className="mcu-target-path">{t.path || `target/${t.id}.cfg`}</span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
              <span className="mcu-field-hint">
                自动识别覆盖常见 STM32 系列（SWD），只有读取到明确匹配的 DEV_ID 才会选择脚本；其他厂商或未覆盖型号请在下方手动选择。
              </span>
            </fieldset>

            <div className="mcu-setup-foot">
              <button
                type="submit"
                className="mcu-btn mcu-btn-primary mcu-btn-lg"
                disabled={!canConnect}
                aria-busy={connecting ? 'true' : undefined}
              >
                {connecting ? (
                  <>
                    <Spinner /> 连接中…
                  </>
                ) : busyKeys.connect ? (
                  '连接中…'
                ) : (
                  '连接目标'
                )}
              </button>
              <div className="mcu-setup-notes">
                {!online ? (
                  <span className="mcu-field-error">状态同步中断；恢复后才能连接。</span>
                ) : autoTarget && form.transport === 'jtag' ? (
                  <span className="mcu-field-error">自动识别目前只支持 SWD；请改用 SWD，或手动选择目标脚本。</span>
                ) : !targetValid ? (
                  <span className="mcu-hint">请选择自动识别，或在目标列表中手动选择一个目标脚本。</span>
                ) : !serialInfo.ok ? (
                  <span className="mcu-field-error">请修正探针序列号。</span>
                ) : !speedOk ? (
                  <span className="mcu-field-error">请修正适配器速度。</span>
                ) : locked ? (
                  <span className="mcu-hint">当前有硬件操作进行中，暂时不能连接。</span>
                ) : (
                  <span className="mcu-hint">
                    {autoTarget
                      ? `将先用通用 Cortex-M 目标读取 CPUID / DBGMCU ID，再以 ${form.transport === 'jtag' ? 'JTAG' : 'SWD'} · ${speedAuto ? '自动速度' : `${speedRaw} kHz`} 连接匹配的 STM32 脚本；不会写入或擦除 Flash。`
                      : `连接以 ${form.transport === 'jtag' ? 'JTAG' : 'SWD'} · ${speedAuto ? '自动速度' : `${speedRaw} kHz`} 暂停内核；连接期间不会写入或擦除 Flash。`}
                  </span>
                )}
              </div>
            </div>
          </form>
        </>
      ) : null}
    </section>
  );
}
