import React, { useEffect, useMemo, useRef, useState } from 'react';
import { fmtClock } from './format.js';

const LOCAL_LOG_LIMIT = 1500;
const RENDER_WINDOW = 200;

function levelLabel(level) {
  if (level === 'error') return '错误';
  if (level === 'warn') return '警告';
  return '信息';
}

function sourceLabel(source) {
  if (source === 'openocd') return 'OPENOCD';
  if (source === 'operation') return 'OPERATION';
  return 'HOST';
}

/** Event log fed incrementally by the single /state poller in App. */
export function LogTab({ events, onClear, online }) {
  const [autoScroll, setAutoScroll] = useState(true);
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const listRef = useRef(null);
  const filtered = useMemo(
    () => (onlyIssues ? events.filter((e) => e.level === 'warn' || e.level === 'error') : events),
    [events, onlyIssues],
  );
  // Keep the DOM (and the accessibility tree) small even after an hour of
  // OpenOCD output. The full bounded buffer stays in memory and is one click away.
  const hiddenCount = showAll ? 0 : Math.max(0, filtered.length - RENDER_WINDOW);
  const shown = useMemo(
    () => (hiddenCount > 0 ? filtered.slice(filtered.length - RENDER_WINDOW) : filtered),
    [filtered, hiddenCount],
  );
  const lastSeq = shown.length > 0 ? shown[shown.length - 1].seq : null;
  const issueCount = useMemo(
    () => events.reduce((n, e) => n + (e.level === 'warn' || e.level === 'error' ? 1 : 0), 0),
    [events],
  );
  const openocdCount = useMemo(() => events.reduce((n, e) => n + (e.source === 'openocd' ? 1 : 0), 0), [events]);

  useEffect(() => {
    if (!autoScroll) return;
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [autoScroll, lastSeq, shown.length, onlyIssues]);

  function jumpToLatest() {
    setAutoScroll(true);
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }

  return (
    <section className="mcu-card mcu-log-card" aria-labelledby="mcu-log-title">
      <div className="mcu-card-head">
        <h2 id="mcu-log-title" className="mcu-h2"><span className="mcu-kicker">LOG</span> 日志</h2>
        <span className="mcu-hint">
          共 {events.length} 条 · 警告/错误 {issueCount} · OpenOCD {openocdCount}
          {events.length >= LOCAL_LOG_LIMIT ? ` · 已达本地上限 ${LOCAL_LOG_LIMIT} 条（仅保留最新）` : ''}
        </span>
      </div>

      <div className="mcu-log-tools">
        <div className="mcu-log-tools-left">
          <label className="mcu-check">
            <input type="checkbox" checked={autoScroll} onChange={(event) => setAutoScroll(event.target.checked)} />
            <span>自动滚动</span>
          </label>
          <label className="mcu-check">
            <input type="checkbox" checked={onlyIssues} onChange={(event) => setOnlyIssues(event.target.checked)} />
            <span>仅警告与错误</span>
          </label>
          {!autoScroll ? (
            <button type="button" className="mcu-btn mcu-btn-sm mcu-btn-ghost" onClick={jumpToLatest}>
              跳到最新
            </button>
          ) : null}
          {hiddenCount > 0 ? (
            <button type="button" className="mcu-btn mcu-btn-sm mcu-btn-ghost" onClick={() => setShowAll(true)}>
              显示更早的 {hiddenCount} 条
            </button>
          ) : null}
          {showAll && filtered.length > RENDER_WINDOW ? (
            <button type="button" className="mcu-btn mcu-btn-sm mcu-btn-ghost" onClick={() => setShowAll(false)}>
              仅显示最近 {RENDER_WINDOW} 条
            </button>
          ) : null}
        </div>
        <div className="mcu-log-tools-right">
          <span className="mcu-log-live">
            <span className={`mcu-dot ${online ? 'is-live' : 'is-offline'}`} aria-hidden="true" />
            {online ? '轮询中' : '状态同步中断'}
          </span>
          <button type="button" className="mcu-btn mcu-btn-sm" onClick={onClear} disabled={events.length === 0}>
            清空显示
          </button>
        </div>
      </div>
      <p className="mcu-hint mcu-log-note">
        日志由 <code>/state?after=lastSeq</code> 增量轮询获得，按 seq 去重追加（本地上限 {LOCAL_LOG_LIMIT} 条）；“清空显示”只清除本页视图，不影响服务端保留的日志（最近 2000 条），也不会回退读取游标。
        为保持界面流畅，默认只渲染最近 {RENDER_WINDOW} 条；更早的日志仍保留在本页内存中，可用“显示更早”查看。
      </p>

      {events.length === 0 ? (
        <div className="mcu-empty">暂无日志事件。连接、烧录、内核操作和 OpenOCD 输出都会显示在这里。</div>
      ) : shown.length === 0 ? (
        <div className="mcu-empty">当前没有警告或错误；取消勾选“仅警告与错误”可查看全部 {events.length} 条日志。</div>
      ) : (
        <div
          className="mcu-log-scroll"
          ref={listRef}
          tabIndex={0}
          role="region"
          aria-label="操作与 OpenOCD 日志列表"
        >
          {shown.map((event, i) => {
            const level = event.level === 'error' || event.level === 'warn' ? event.level : 'info';
            const source = event.source === 'openocd' ? 'openocd' : event.source === 'operation' ? 'operation' : 'host';
            return (
              <div
                key={`${event.seq}-${i}`}
                className={`mcu-log-row is-level-${level} is-source-${source}`}
                data-seq={event.seq}
              >
                <span className="mcu-log-time" title={`本地时间 ${fmtClock(event.time, true)}`}>{fmtClock(event.time, true)}</span>
                <span className="mcu-log-seq">#{event.seq}</span>
                <span className={`mcu-log-level is-${level}`}>{levelLabel(level)}</span>
                <span className={`mcu-log-source is-${source}`}>{sourceLabel(source)}</span>
                <span className="mcu-log-text">{event.text}</span>
                {event.opId ? <span className="mcu-log-op" title={`操作 ${event.opId}`}>op:{String(event.opId).slice(0, 8)}</span> : null}
              </div>
            );
          })}
        </div>
      )}

      <div className="mcu-log-legend">
        <span><i className="mcu-log-swatch is-info" aria-hidden="true" />信息</span>
        <span><i className="mcu-log-swatch is-warn" aria-hidden="true" />警告</span>
        <span><i className="mcu-log-swatch is-error" aria-hidden="true" />错误</span>
        <span><i className="mcu-log-swatch is-openocd" aria-hidden="true" />来自 OpenOCD 的原始输出</span>
        {onlyIssues ? <span className="mcu-hint">筛选：仅警告与错误（{shown.length} / {events.length}）</span> : null}
      </div>
    </section>
  );
}
