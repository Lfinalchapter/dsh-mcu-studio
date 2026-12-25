import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getState, postApi } from './api.js';
import {
  connectionLabel,
  connectionTone,
  coreStateLabel,
  coreStateTone,
  describeResult,
  fmtInt,
} from './format.js';
import { Notice, OperationBar, PlanDialog, ResultBar, Spinner, Toasts } from './ui.jsx';
import { ConnectionPanel } from './ConnectionPanel.jsx';
import { FlashTab } from './FlashTab.jsx';
import { MemoryTab } from './MemoryTab.jsx';
import { CoreTab } from './CoreTab.jsx';
import { LogTab } from './LogTab.jsx';

const LOCAL_LOG_LIMIT = 1500;
const MAX_TOASTS = 4;
const EMPTY_FORM = {
  probeChoice: 'auto',
  manualSerial: '',
  targetConfig: 'auto',
  transport: 'swd',
  speedInput: '',
};
const TAB_IDS = ['flash', 'memory', 'core', 'log'];
const TAB_LABELS = { flash: '烧录', memory: '内存', core: '内核', log: '日志' };

function StudioMark() {
  const pins = [];
  for (const x of [10.5, 14, 17.5]) {
    pins.push(<line key={`t${x}`} x1={x} y1="3" x2={x} y2="7" />);
    pins.push(<line key={`b${x}`} x1={x} y1="21" x2={x} y2="25" />);
    pins.push(<line key={`l${x}`} x1="3" y1={x} x2="7" y2={x} />);
    pins.push(<line key={`r${x}`} x1="21" y1={x} x2="25" y2={x} />);
  }
  return (
    <svg className="mcu-mark" viewBox="0 0 28 28" width="26" height="26" aria-hidden="true" focusable="false">
      <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">{pins}</g>
      <rect x="7" y="7" width="14" height="14" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M9.6 14h2.2l1.3-2.7 1.8 5.4 1.3-2.7h2.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Root of the MCU 烧录调试 workbench. One /state poller owns all live data. */
export function App(props) {
  void props; // sessionId is injected by the slot; the workbench is intentionally global per tab.

  const [snapshot, setSnapshot] = useState(null);
  const snapshotRef = useRef(null);
  const [events, setEvents] = useState([]);
  const eventsSeqRef = useRef(0);
  const seqRef = useRef(0);
  const [pollError, setPollError] = useState(null);
  const [online, setOnline] = useState(true);
  const [toasts, setToasts] = useState([]);
  const toastSeqRef = useRef(0);
  const toastTimersRef = useRef(new Map());
  const [tab, setTab] = useState('flash');
  const [busyKeys, setBusyKeys] = useState({});
  const busyRef = useRef({});
  const [confirm, setConfirm] = useState(null);
  const confirmRef = useRef(null);
  const [dialogBusy, setDialogBusy] = useState(false);
  const [stalePlan, setStalePlan] = useState(null);
  const [dismissedResultId, setDismissedResultId] = useState(null);
  const [connectError, setConnectError] = useState(null);
  const [envError, setEnvError] = useState(null);
  const [resumeOnDisconnect, setResumeOnDisconnect] = useState(true);
  const [form, setFormState] = useState(EMPTY_FORM);
  const pokeRef = useRef(null);
  const stateInitRef = useRef(false);
  const lastResultSeenRef = useRef(null);
  const tabRefs = useRef({});

  const setForm = useCallback((patch) => {
    setFormState((prev) => ({ ...prev, ...patch }));
  }, []);

  const markBusy = useCallback((key, on) => {
    const next = { ...busyRef.current };
    if (on) next[key] = true;
    else delete next[key];
    busyRef.current = next;
    setBusyKeys(next);
  }, []);

  // ------------------------------------------------------------ toasts
  const dismissToast = useCallback((id) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) clearTimeout(timer);
    toastTimersRef.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((kind, title, message) => {
    const id = ++toastSeqRef.current;
    setToasts((prev) => [...prev.slice(-(MAX_TOASTS - 1)), { id, kind: kind || 'info', title, message: message || '' }]);
    const timer = setTimeout(() => {
      toastTimersRef.current.delete(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, kind === 'error' || kind === 'warn' ? 9000 : 4500);
    toastTimersRef.current.set(id, timer);
  }, []);

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  // ------------------------------------------------------------ state application
  const applyState = useCallback((next) => {
    if (!next || typeof next !== 'object') return false;
    const cur = snapshotRef.current;
    if (cur && Number.isFinite(cur.revision) && Number.isFinite(next.revision) && next.revision < cur.revision) {
      // A late poll response from before a POST must never roll the UI backwards.
      return false;
    }
    if (cur === next) return false;
    snapshotRef.current = next;
    setSnapshot(next);
    if (!stateInitRef.current) {
      stateInitRef.current = true;
      lastResultSeenRef.current = next.lastResult ? next.lastResult.id : null;
    } else if (next.lastResult && next.lastResult.id !== lastResultSeenRef.current) {
      lastResultSeenRef.current = next.lastResult.id;
      const info = describeResult(next.lastResult);
      if (info) addToast(info.tone === 'success' ? 'success' : info.tone === 'error' ? 'error' : 'warn', info.title, info.text);
    }
    return true;
  }, [addToast]);

  const appendEvents = useCallback((incoming) => {
    if (!Array.isArray(incoming) || incoming.length === 0) return;
    const fresh = [];
    for (const ev of incoming) {
      if (!ev || !Number.isFinite(ev.seq)) continue;
      if (ev.seq > eventsSeqRef.current) {
        fresh.push(ev);
        eventsSeqRef.current = ev.seq;
      }
    }
    if (fresh.length === 0) return;
    setEvents((prev) => {
      const merged = prev.concat(fresh);
      return merged.length > LOCAL_LOG_LIMIT ? merged.slice(merged.length - LOCAL_LOG_LIMIT) : merged;
    });
  }, []);

  const processPoll = useCallback((data) => {
    if (!data || typeof data !== 'object' || !data.state || typeof data.state !== 'object') {
      throw new Error('服务返回的状态数据格式异常。');
    }
    appendEvents(data.events);
    applyState(data.state);
    const lastSeq = Number.isFinite(data.lastSeq)
      ? data.lastSeq
      : Number.isFinite(data.state.events?.lastSeq)
        ? data.state.events.lastSeq
        : null;
    if (lastSeq !== null && lastSeq > seqRef.current) seqRef.current = lastSeq;
  }, [appendEvents, applyState]);

  // ------------------------------------------------------------ the single poller
  useEffect(() => {
    let disposed = false;
    let timer = null;
    let controller = null;
    let busy = false;
    let wantImmediate = false;
    let retryDelay = 0;

    const clearTimer = () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    };
    const schedule = (ms) => {
      if (disposed) return;
      clearTimer();
      timer = setTimeout(() => {
        timer = null;
        void tick();
      }, ms);
    };

    async function tick() {
      if (disposed) return;
      if (busy) {
        wantImmediate = true;
        return;
      }
      busy = true;
      const ctrl = new AbortController();
      controller = ctrl;
      let nextDelay = 1000;
      try {
        const data = await getState(seqRef.current, ctrl.signal);
        if (disposed) return;
        processPoll(data);
        setPollError(null);
        setOnline(true);
        retryDelay = 0;
        const st = data.state;
        const hot =
          Boolean(st.activeOperation) ||
          st.connection?.status === 'connecting' ||
          st.connection?.status === 'disconnecting';
        nextDelay = hot ? 300 : 1000;
      } catch (error) {
        if (disposed || (error && (error.name === 'AbortError' || error.code === 20))) return;
        setPollError({ message: (error && error.message) || '状态请求失败。', code: (error && error.code) || 'NETWORK' });
        setOnline(false);
        retryDelay = retryDelay === 0 ? 1500 : Math.min(Math.round(retryDelay * 1.8), 5000);
        nextDelay = retryDelay;
      } finally {
        if (controller === ctrl) controller = null;
        busy = false;
        if (!disposed) {
          if (wantImmediate) {
            wantImmediate = false;
            schedule(0);
          } else {
            schedule(nextDelay);
          }
        }
      }
    }

    const poke = () => {
      if (disposed) return;
      wantImmediate = true;
      if (!busy) {
        wantImmediate = false;
        schedule(0);
      }
    };
    pokeRef.current = poke;
    schedule(0);

    return () => {
      disposed = true;
      clearTimer();
      if (controller) controller.abort();
      if (pokeRef.current === poke) pokeRef.current = null;
    };
  }, [processPoll]);

  // ------------------------------------------------------------ POST wrapper (always pokes)
  const post = useCallback(async (path, body) => {
    try {
      const data = await postApi(path, body === undefined ? {} : body);
      return { ok: true, data };
    } catch (error) {
      if (error && error.name === 'AbortError') {
        return { ok: false, error: { code: 'ABORTED', message: '请求已取消。', network: false } };
      }
      return {
        ok: false,
        error: {
          code: (error && error.code) || 'REQUEST_FAILED',
          message: (error && error.message) || '请求失败。',
          status: (error && error.status) || 0,
          details: error && error.details,
          network: Boolean(error && error.network),
        },
      };
    } finally {
      if (pokeRef.current) pokeRef.current();
    }
  }, []);

  // ------------------------------------------------------------ plan lifecycle
  const requestPlan = useCallback(async (request) => {
    const res = await post('/plans', request);
    if (res.ok && res.data && res.data.plan && res.data.plan.id) {
      confirmRef.current = { plan: res.data.plan };
      setConfirm(confirmRef.current);
      setStalePlan(null);
      return { ok: true, plan: res.data.plan };
    }
    const error = res.ok
      ? { code: 'INVALID_PLAN_RESPONSE', message: '服务端没有返回有效的操作计划。', network: false }
      : res.error;
    if (error.code === 'PLAN_EXPIRED' || error.code === 'PLAN_INVALID') {
      setStalePlan({ message: error.message, code: error.code, at: Date.now() });
    }
    return { ok: false, error };
  }, [post]);

  const closeConfirm = useCallback(() => {
    if (busyRef.current.execute) return;
    confirmRef.current = null;
    setConfirm(null);
  }, []);

  async function executeConfirm() {
    const current = confirmRef.current;
    if (!current || !current.plan || busyRef.current.execute) return;
    const plan = current.plan;
    markBusy('execute', true);
    setDialogBusy(true);
    let res;
    try {
      // Exactly one execute attempt per generated plan id. Never retried automatically.
      res = await post('/plans/execute', { planId: plan.id });
    } finally {
      markBusy('execute', false);
      setDialogBusy(false);
    }
    confirmRef.current = null;
    setConfirm(null);
    if (res.ok) {
      setStalePlan(null);
      addToast('info', '操作已提交', '正在执行，可在页面顶部查看进度并取消。');
      return;
    }
    const err = res.error || { code: 'REQUEST_FAILED', message: '请求失败。' };
    const unknown = Boolean(err.network) || err.code === 'BAD_RESPONSE';
    const message = unknown
      ? `提交结果未知：${err.message} 请先查看顶部活动操作与状态，确认没有开始后再重新生成计划；不要立即重复提交。`
      : `计划未执行（${err.code || 'ERROR'}）：${err.message}`;
    setStalePlan({ message, code: err.code, at: Date.now() });
    addToast('error', '操作计划未执行', err.message);
  }

  // ------------------------------------------------------------ connection actions
  async function doRefreshEnv() {
    if (busyRef.current['env-refresh']) return;
    markBusy('env-refresh', true);
    setEnvError(null);
    try {
      const res = await post('/environment/refresh', {});
      if (res.ok) {
        setEnvError(null);
        if (res.data && res.data.state) applyState(res.data.state);
      } else {
        setEnvError(res.error);
      }
    } finally {
      markBusy('env-refresh', false);
    }
  }

  async function doConnect(payload) {
    if (busyRef.current.connect) return;
    markBusy('connect', true);
    setConnectError(null);
    try {
      const res = await post('/connect', payload);
      if (res.ok) {
        setConnectError(null);
        if (res.data && res.data.state) applyState(res.data.state);
        const resolvedConfig = res.data?.state?.connection?.targetConfig || payload.targetConfig;
        const resolvedSpeed = res.data?.state?.connection?.speedKHz;
        const autoSpeed = payload.speedKHz === 'auto' || res.data?.state?.connection?.speedMode === 'auto';
        const speedText = autoSpeed
          ? Number.isFinite(resolvedSpeed) ? `自动速度 ${resolvedSpeed} kHz` : '自动速度'
          : `${payload.speedKHz} kHz`;
        addToast(
          'success',
          payload.targetConfig === 'auto' ? '已自动识别并连接目标' : '已连接目标',
          `target/${resolvedConfig}.cfg · ${payload.transport.toUpperCase()} · ${speedText}`,
        );
      } else {
        setConnectError(res.error);
      }
    } finally {
      markBusy('connect', false);
    }
  }

  async function doDisconnect() {
    if (busyRef.current.disconnect) return;
    const resume = resumeOnDisconnect !== false;
    markBusy('disconnect', true);
    try {
      const res = await post('/disconnect', { resume });
      if (res.ok) {
        if (res.data && res.data.state) applyState(res.data.state);
        addToast('info', '已断开探针', resume ? '手动断开前已恢复目标运行。' : '已断开，目标保持当前状态。');
      } else {
        addToast('error', '断开失败', res.error.message);
      }
    } finally {
      markBusy('disconnect', false);
    }
  }

  async function doCancel() {
    if (busyRef.current.cancel) return;
    const op = snapshotRef.current && snapshotRef.current.activeOperation;
    markBusy('cancel', true);
    try {
      const res = await post('/cancel', op ? { opId: op.id } : {});
      if (!res.ok) {
        addToast('error', '取消操作失败', res.error.message);
      }
    } finally {
      markBusy('cancel', false);
    }
  }

  const api = useMemo(() => ({ post, applyState, requestPlan, addToast }), [post, applyState, requestPlan, addToast]);

  function clearLog() {
    // Local display only: keep eventsSeqRef and seqRef so the poller never re-fetches old history.
    setEvents([]);
  }

  function onTabKeyDown(event, id) {
    const index = TAB_IDS.indexOf(id);
    let next = -1;
    if (event.key === 'ArrowRight') next = (index + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = TAB_IDS.length - 1;
    if (next < 0) return;
    event.preventDefault();
    const targetId = TAB_IDS[next];
    setTab(targetId);
    const node = tabRefs.current[targetId];
    if (node) node.focus();
  }

  // ------------------------------------------------------------ boot / first load
  if (!snapshot) {
    return (
      <div className="mcu-root mcu-boot" role="main" aria-label="MCU 烧录调试工作台" aria-busy={pollError ? undefined : 'true'}>
        <div className="mcu-boot-card">
          <div className="mcu-boot-mark"><StudioMark /></div>
          {pollError ? (
            <>
              <h1>无法连接 MCU Studio 服务</h1>
              <p className="mcu-boot-msg" role="alert">{pollError.message}</p>
              <p className="mcu-boot-hint">
                请确认 dsh-mcu-studio 插件后端已启用并与页面同源。将自动按退避间隔重试（最长 5 秒），不会高频快速重试。
              </p>
              <button type="button" className="mcu-btn mcu-btn-primary" onClick={() => pokeRef.current && pokeRef.current()}>
                立即重试
              </button>
            </>
          ) : (
            <>
              <div className="mcu-inline-status"><Spinner large /> 正在连接 MCU Studio 本机服务…</div>
              <h1>正在探测 OpenOCD 与调试探针…</h1>
              <p className="mcu-boot-hint">正在读取环境与工作台状态，首次探测可能需要数秒，请稍候。</p>
            </>
          )}
        </div>
      </div>
    );
  }

  const env = snapshot.environment || {};
  const connection = snapshot.connection || {};
  const status = connection.status || 'disconnected';
  const target = connection.target || null;
  const activeOperation = snapshot.activeOperation || null;
  const lastResult = snapshot.lastResult || null;
  const limits = snapshot.limits || {};
  const connectedOrDisconnecting = status === 'ready' || status === 'disconnecting';
  const showSetup = !connectedOrDisconnecting;
  const idleSeconds = Number.isFinite(limits.idleReleaseSeconds) ? limits.idleReleaseSeconds : null;
  const probeText = connection.probe?.serial
    ? connection.probe.serial
    : connection.probe?.label || '自动选择';
  const disconnectingNow = Boolean(busyKeys.disconnect) || status === 'disconnecting';
  const statusTone = connectionTone(status);
  const statusLabel = connectionLabel(status);
  const displaySpeed = connection.speedMode === 'auto'
    ? Number.isFinite(connection.speedKHz)
      ? `自动 · ${fmtInt(connection.speedKHz)} kHz`
      : '自动速度'
    : `${fmtInt(connection.speedKHz)} kHz`;

  return (
    <div className="mcu-root" role="main" aria-label="MCU 烧录调试工作台">
      <div className="mcu-sticky">
        <header className="mcu-header">
          <div className="mcu-brand">
            <span className="mcu-brand-mark"><StudioMark /></span>
            <div className="mcu-brand-text">
              <div className="mcu-title">MCU 烧录调试</div>
              <div className="mcu-subtitle">DAPLink · OpenOCD 本机工作台</div>
            </div>
          </div>
          <div className="mcu-header-right">
            <span className={`mcu-badge is-${statusTone}`} role="status" aria-label={`连接状态：${statusLabel}`}>
              <span className="mcu-dot" aria-hidden="true" />
              {statusLabel}
            </span>
            {connectedOrDisconnecting ? (
              <>
                <label className="mcu-check" title="仅手动断开时生效：是否让已暂停的内核恢复运行；空闲自动释放总会恢复运行">
                  <input
                    type="checkbox"
                    checked={resumeOnDisconnect}
                    onChange={(event) => setResumeOnDisconnect(event.target.checked)}
                    disabled={disconnectingNow}
                  />
                  <span>手动断开时恢复目标运行</span>
                </label>
                <button
                  type="button"
                  className="mcu-btn mcu-btn-sm"
                  onClick={doDisconnect}
                  disabled={disconnectingNow || Boolean(activeOperation)}
                  title={
                    activeOperation
                      ? '硬件操作进行中；请先等待完成或取消，再断开连接。'
                      : disconnectingNow
                        ? '正在断开'
                        : resumeOnDisconnect
                          ? '断开探针（若内核暂停则先恢复运行）并释放 OpenOCD'
                          : '断开探针并释放 OpenOCD（不改变目标当前运行状态）'
                  }
                >
                  {disconnectingNow ? (
                    <>
                      <Spinner /> 断开中…
                    </>
                  ) : (
                    '断开连接'
                  )}
                </button>
              </>
            ) : null}
          </div>
        </header>

        {connectedOrDisconnecting ? (
          <div className="mcu-connbar" aria-label="当前连接摘要">
            <span className="mcu-conn-item">
              <span className="k">探针</span>
              <code title={connection.probe?.label || ''}>{probeText}</code>
              {connection.probe?.serial && connection.probe?.label && connection.probe.label !== connection.probe.serial ? (
                <span className="mcu-dim mcu-conn-probe-label"> · {connection.probe.label}</span>
              ) : null}
            </span>
            <span className="mcu-conn-item">
              <span className="k">目标</span>
              <code>{connection.targetConfig || '—'}</code>
              {target?.name ? <span className="mcu-dim"> · {target.name}</span> : null}
            </span>
            <span className="mcu-conn-item">
              <span className="k">接口 / 速度</span>
              <span>{String(connection.transport || 'swd').toUpperCase()} · {displaySpeed}</span>
            </span>
            <span className="mcu-conn-item">
              <span className="k">内核</span>
              <span className={`mcu-statebadge is-${coreStateTone(target?.state)}`}>
                <span className="mcu-dot" aria-hidden="true" />
                {coreStateLabel(target?.state)}
              </span>
            </span>
            <span
              className="mcu-occupancy"
              title="本工作台通过 OpenOCD 占用探针，其他调试软件此时无法使用。空闲超时会自动断开并恢复目标运行。"
            >
              <span className="mcu-occupancy-dot" aria-hidden="true" />
              探针占用中
              {idleSeconds === null
                ? ''
                : idleSeconds > 0
                  ? ` · 空闲 ${idleSeconds} 秒自动释放`
                  : ' · 空闲不自动释放'}
            </span>
          </div>
        ) : null}

        {activeOperation ? (
          <OperationBar op={activeOperation} cancelling={Boolean(busyKeys.cancel)} onCancel={doCancel} />
        ) : null}

        {lastResult && dismissedResultId !== lastResult.id ? (
          <ResultBar result={lastResult} onDismiss={() => setDismissedResultId(lastResult.id)} />
        ) : null}
        <Toasts toasts={toasts} onDismiss={dismissToast} />
      </div>

      <div className="mcu-body">
        {pollError ? (
          <div className="mcu-pollerr" role="alert">
            <span className="mcu-pollerr-text">
              <strong>状态同步中断：</strong>{(pollError.message || '无法刷新服务状态。')} 自动重试中（间隔逐步退避，最长 5 秒）…
            </span>
            <button type="button" className="mcu-btn mcu-btn-sm" onClick={() => pokeRef.current && pokeRef.current()}>
              立即重试
            </button>
          </div>
        ) : null}

        {stalePlan ? (
          <Notice tone="warn" role="alert" title="上一次操作计划未执行或已失效">
            <div>{stalePlan.message}</div>
            <div className="mcu-stale-extra">
              不会自动重试或复用旧计划；请重新点击对应按钮生成新计划，并再次在确认框确认。
            </div>
            <div className="mcu-stale-actions">
              <button type="button" className="mcu-btn mcu-btn-sm" onClick={() => setStalePlan(null)}>
                知道了
              </button>
            </div>
          </Notice>
        ) : null}

        {showSetup ? (
          <ConnectionPanel
            env={env}
            connection={connection}
            activeOperation={activeOperation}
            online={online}
            maxSpeedKHz={limits.maxAdapterSpeedKHz || 50000}
            busyKeys={busyKeys}
            connectError={connectError}
            envError={envError}
            form={form}
            setForm={setForm}
            onConnect={doConnect}
            onRefreshEnv={doRefreshEnv}
          />
        ) : null}

        <nav className="mcu-tabs" role="tablist" aria-label="工作台页面">
          {TAB_IDS.map((id) => (
            <button
              key={id}
              ref={(node) => {
                tabRefs.current[id] = node;
              }}
              id={`mcu-tab-${id}`}
              type="button"
              role="tab"
              className="mcu-tab"
              aria-selected={tab === id ? 'true' : 'false'}
              aria-controls={`mcu-panel-${id}`}
              tabIndex={tab === id ? 0 : -1}
              onClick={() => setTab(id)}
              onKeyDown={(event) => onTabKeyDown(event, id)}
            >
              {TAB_LABELS[id]}
              {id === 'log' ? (
                <span className="mcu-tab-count" aria-label={`${events.length} 条日志`}>
                  {events.length > 999 ? '999+' : events.length}
                </span>
              ) : null}
            </button>
          ))}
        </nav>

        <div className="mcu-panels">
          <div
            id="mcu-panel-flash"
            role="tabpanel"
            aria-labelledby="mcu-tab-flash"
            hidden={tab !== 'flash'}
            className="mcu-panel"
          >
            <FlashTab snapshot={snapshot} api={api} online={online} />
          </div>
          <div
            id="mcu-panel-memory"
            role="tabpanel"
            aria-labelledby="mcu-tab-memory"
            hidden={tab !== 'memory'}
            className="mcu-panel"
          >
            <MemoryTab snapshot={snapshot} api={api} online={online} />
          </div>
          <div
            id="mcu-panel-core"
            role="tabpanel"
            aria-labelledby="mcu-tab-core"
            hidden={tab !== 'core'}
            className="mcu-panel"
          >
            <CoreTab snapshot={snapshot} api={api} online={online} />
          </div>
          <div
            id="mcu-panel-log"
            role="tabpanel"
            aria-labelledby="mcu-tab-log"
            hidden={tab !== 'log'}
            className="mcu-panel"
          >
            <LogTab events={events} onClear={clearLog} online={online} />
          </div>
        </div>
      </div>

      {confirm ? (
        <PlanDialog
          plan={confirm.plan}
          busy={dialogBusy}
          onConfirm={executeConfirm}
          onCancel={closeConfirm}
          context={{
            targetName: target?.name || connection.targetConfig || '',
            targetConfig: connection.targetConfig || '',
            probe: probeText,
            bank:
              confirm.plan.type === 'erase-sectors'
                ? (connection.flashBanks || []).find((b) => b.index === confirm.plan.details?.bank) || null
                : null,
          }}
        />
      ) : null}

    </div>
  );
}
