import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  base64ToBytes,
  bytesToHexPreview,
  coreStateLabel,
  fmtBytes,
  fmtHex,
  fmtInt,
  hexPlain,
  leBytes,
  parseAddressInput,
  parseHexBytes,
  parseUintInput,
} from './format.js';
import { Notice, Spinner } from './ui.jsx';

const PAGE_SIZE = 256;

function buildHexRows(bytes, baseAddress) {
  const rows = [];
  for (let off = 0; off < bytes.length; off += 16) {
    const chunk = bytes.subarray(off, off + 16);
    let hex = '';
    for (let i = 0; i < 16; i += 1) {
      hex += i < chunk.length ? chunk[i].toString(16).padStart(2, '0').toUpperCase() : '  ';
      if (i === 7) hex += ' ';
      if (i < 15) hex += ' ';
    }
    let ascii = '';
    for (let i = 0; i < chunk.length; i += 1) {
      const b = chunk[i];
      ascii += b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.';
    }
    rows.push({ key: baseAddress + off, addr: hexPlain(baseAddress + off), hex, ascii });
  }
  return rows;
}

/**
 * Memory page: read (paginated hex dump + raw .bin download) and the collapsed,
 * halted-only raw write sub-area. Raw writes go through /plans → confirm → execute.
 */
export function MemoryTab({ snapshot, api, online }) {
  const connection = snapshot.connection || {};
  const status = connection.status || 'disconnected';
  const connected = status === 'ready';
  const activeOperation = snapshot.activeOperation || null;
  const limits = snapshot.limits || {};
  const maxReadBytes = Number.isFinite(limits.maxReadBytes) ? limits.maxReadBytes : 65536;
  const maxWriteBytes = Number.isFinite(limits.maxWriteBytes) ? limits.maxWriteBytes : 4096;
  const target = connection.target || null;
  const flashBanks = Array.isArray(connection.flashBanks) ? connection.flashBanks : [];

  const [addressInput, setAddressInput] = useState(() => {
    const base = flashBanks.length > 0 && Number.isFinite(flashBanks[0].base) ? flashBanks[0].base : 0x08000000;
    return fmtHex(base);
  });
  const addrTouchedRef = useRef(false);
  const [lengthInput, setLengthInput] = useState('256');
  const [reading, setReading] = useState(false);
  const readingRef = useRef(false);
  const [readError, setReadError] = useState(null);
  const [dump, setDump] = useState(null);
  const [page, setPage] = useState(0);
  const downloadRef = useRef(null);

  const [writeAddress, setWriteAddress] = useState('');
  const [writeWidth, setWriteWidth] = useState('8');
  const [writeValue, setWriteValue] = useState('');
  const [writeError, setWriteError] = useState(null);
  const [creatingWrite, setCreatingWrite] = useState(false);
  const creatingWriteRef = useRef(false);

  // Prefer the connected target's Flash start until the user edits the address field.
  const flashBase = flashBanks.length > 0 && Number.isFinite(flashBanks[0].base) ? flashBanks[0].base : null;
  useEffect(() => {
    if (!addrTouchedRef.current && flashBase !== null) setAddressInput(fmtHex(flashBase));
  }, [flashBase]);

  const addrParsed = parseAddressInput(addressInput);
  const lengthRaw = String(lengthInput).trim();
  const lengthNum = /^\d+$/.test(lengthRaw) ? Number(lengthRaw) : NaN;
  const lengthOk = Number.isInteger(lengthNum) && lengthNum >= 1 && lengthNum <= maxReadBytes;
  const lengthError = !lengthOk
    ? `长度需为 1–${fmtInt(maxReadBytes)} 之间的整数（字节）。`
    : '';
  const readBlockedReason = !connected
    ? '连接目标后才能读取内存。'
    : !online
      ? '状态同步中断，恢复后才能读取。'
      : activeOperation
        ? '硬件操作进行中，请等待完成或取消。'
        : '';
  const canRead = connected && online && !activeOperation && !reading && addrParsed.ok && lengthOk;

  async function handleRead(event) {
    event.preventDefault();
    if (readingRef.current) return;
    if (!connected || !online || activeOperation) return;
    if (!addrParsed.ok || !lengthOk) return;
    readingRef.current = true;
    setReading(true);
    setReadError(null);
    try {
      const res = await api.post('/memory/read', { address: addrParsed.value, length: lengthNum });
      if (!res.ok) {
        setReadError(res.error.message);
        return;
      }
      const data = res.data && res.data.data;
      if (!data || typeof data.base64 !== 'string') {
        setReadError('服务端响应缺少读取数据。');
        return;
      }
      let bytes;
      try {
        bytes = base64ToBytes(data.base64);
      } catch {
        setReadError('服务端返回的 base64 读取数据无法解码。');
        return;
      }
      setDump({
        address: Number.isFinite(data.address) ? data.address : addrParsed.value,
        bytes,
      });
      setPage(0);
    } catch (error) {
      setReadError((error && error.message) || '读取内存失败。');
    } finally {
      readingRef.current = false;
      setReading(false);
    }
  }

  const pageCount = dump ? Math.max(1, Math.ceil(dump.bytes.length / PAGE_SIZE)) : 0;
  const safePage = pageCount > 0 ? Math.min(Math.max(0, page), pageCount - 1) : 0;
  const pageOffset = safePage * PAGE_SIZE;
  const pageBytes = useMemo(
    () => (dump ? dump.bytes.subarray(pageOffset, pageOffset + PAGE_SIZE) : new Uint8Array(0)),
    [dump, pageOffset],
  );
  const pageAddress = dump ? dump.address + pageOffset : 0;
  const rows = useMemo(() => buildHexRows(pageBytes, pageAddress), [pageBytes, pageAddress]);

  function handleDownload() {
    if (!dump || !downloadRef.current) return;
    const blob = new Blob([dump.bytes], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const anchor = downloadRef.current;
    anchor.href = url;
    anchor.download = `memory-${fmtHex(dump.address)}-${dump.bytes.length}B.bin`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  // ---- write form parsing ----
  const writeAddrParsed = parseAddressInput(writeAddress);
  const writeEmpty = !String(writeValue).trim();
  let writeBytes = null;
  let writeValueError = '';
  if (!writeEmpty) {
    if (writeWidth === 'raw') {
      const parsed = parseHexBytes(writeValue);
      if (parsed.ok) {
        if (parsed.bytes.length > maxWriteBytes) {
          writeValueError = `一次最多写入 ${fmtInt(maxWriteBytes)} 字节（当前 ${fmtInt(parsed.bytes.length)} 字节）。`;
        } else {
          writeBytes = parsed.bytes;
        }
      } else {
        writeValueError = parsed.error || '十六进制字节无效。';
      }
    } else {
      const bits = Number(writeWidth);
      const max = bits === 32 ? 0xffffffff : Math.pow(2, bits) - 1;
      const parsed = parseUintInput(writeValue, max);
      if (parsed.ok) writeBytes = leBytes(parsed.value, bits);
      else writeValueError = parsed.error || '数值无效。';
    }
  }

  let writeAddrError = '';
  if (!writeAddress.trim()) writeAddrError = '';
  else if (!writeAddrParsed.ok) writeAddrError = writeAddrParsed.error;
  else if (writeBytes && writeAddrParsed.value + writeBytes.length - 1 > 0xffffffff) {
    writeAddrError = '写入范围超过 32 位地址空间。';
  }

  let flashOverlapBank = null;
  if (writeAddrParsed.ok && writeBytes && !writeAddrError) {
    const start = writeAddrParsed.value;
    const end = start + writeBytes.length - 1;
    flashOverlapBank =
      flashBanks.find((bank) => start <= bank.base + bank.size - 1 && end >= bank.base) || null;
  }

  let writeLockReason = '';
  if (!connected) writeLockReason = '写入需要已连接目标并暂停内核。';
  else if (!online) writeLockReason = '状态同步中断，恢复后才能写入。';
  else if (activeOperation) writeLockReason = '硬件操作进行中，请等待完成或取消。';
  else if (!target || target.state !== 'halted') {
    writeLockReason = `写入需要内核处于暂停状态（当前：${target ? coreStateLabel(target.state) : '状态未知'}）。请先到“内核”页暂停内核。`;
  }
  const writeLocked = Boolean(writeLockReason);
  const writeFormOk = !writeLocked && writeAddrParsed.ok && Boolean(writeBytes) && !writeAddrError && !flashOverlapBank;
  const canCreateWritePlan = writeFormOk && !creatingWrite;

  async function handleWrite() {
    if (creatingWriteRef.current || !canCreateWritePlan) return;
    creatingWriteRef.current = true;
    setCreatingWrite(true);
    setWriteError(null);
    try {
      // Little-endian bytes were composed above; send bytes[] so the server never re-interprets width.
      const res = await api.requestPlan({ type: 'memory-write', address: writeAddrParsed.value, bytes: writeBytes });
      if (!res.ok) setWriteError(res.error.message);
    } finally {
      creatingWriteRef.current = false;
      setCreatingWrite(false);
    }
  }

  const noFlashBanks = flashBanks.length === 0;
  const widthHint =
    writeWidth === 'raw'
      ? '字节之间可用空格、逗号或冒号分隔，例如 DE AD BE EF；1–4096 字节。'
      : writeWidth === '8'
        ? '十进制或 0x 十六进制，例如 0x5A；按 1 字节写入。'
        : writeWidth === '16'
          ? '十进制或 0x 十六进制，例如 0x1234；自动按小端组成 2 字节。'
          : '十进制或 0x 十六进制，例如 0x12345678；自动按小端组成 4 字节。';

  return (
    <>
      {/* ------------------------------------------------ read */}
      <section className="mcu-card" aria-labelledby="mcu-mem-read-title">
        <div className="mcu-card-head">
          <h2 id="mcu-mem-read-title" className="mcu-h2"><span className="mcu-kicker">MEM READ</span> 读取内存</h2>
          <span className="mcu-hint">1–{fmtInt(maxReadBytes)} 字节 · 每页 {PAGE_SIZE} 字节</span>
        </div>

        <form className="mcu-mem-form" onSubmit={handleRead} noValidate>
          <label className="mcu-field">
            <span className="mcu-field-label">起始地址</span>
            <input
              className="mcu-input mcu-mono"
              type="text"
              value={addressInput}
              onChange={(event) => {
                addrTouchedRef.current = true;
                setAddressInput(event.target.value);
              }}
              placeholder="0x08000000"
              spellCheck={false}
              autoComplete="off"
              disabled={reading}
              aria-invalid={!addrParsed.ok ? 'true' : undefined}
              aria-describedby={!addrParsed.ok ? 'mcu-mem-addr-error' : undefined}
            />
            {!addrParsed.ok ? (
              <span className="mcu-field-error" id="mcu-mem-addr-error" role="alert">{addrParsed.error}</span>
            ) : (
              <span className="mcu-field-hint">默认取 Flash 起始地址或 0x08000000；可输入 0x… 或十进制。</span>
            )}
          </label>
          <label className="mcu-field mcu-field-narrow">
            <span className="mcu-field-label">长度（字节）</span>
            <input
              className="mcu-input mcu-mono"
              type="number"
              inputMode="numeric"
              min={1}
              max={maxReadBytes}
              step={1}
              value={lengthInput}
              onChange={(event) => setLengthInput(event.target.value)}
              disabled={reading}
              aria-invalid={!lengthOk ? 'true' : undefined}
              aria-describedby={!lengthOk ? 'mcu-mem-len-error' : undefined}
            />
            {lengthError ? (
              <span className="mcu-field-error" id="mcu-mem-len-error" role="alert">{lengthError}</span>
            ) : (
              <span className="mcu-field-hint">按 16 字节一行显示，可分页。</span>
            )}
          </label>
          <div className="mcu-field mcu-field-action">
            <button
              type="submit"
              className="mcu-btn mcu-btn-primary"
              disabled={!canRead}
              aria-busy={reading ? 'true' : undefined}
              title={readBlockedReason || (!addrParsed.ok ? '请修正起始地址' : !lengthOk ? '请修正读取长度' : '读取目标内存')}
            >
              {reading ? (
                <>
                  <Spinner /> 读取中…
                </>
              ) : (
                '读取内存'
              )}
            </button>
          </div>
        </form>

        {readBlockedReason && !reading ? <Notice tone="info">{readBlockedReason}</Notice> : null}
        {reading ? (
          <div className="mcu-inline-status" role="status"><Spinner /> 正在读取 {fmtHex(addrParsed.value)} 起 {fmtInt(lengthNum)} 字节…</div>
        ) : null}
        {readError ? (
          <Notice tone="error" title="读取内存失败">
            {readError}
          </Notice>
        ) : null}

        {dump ? (
          <div className="mcu-dump">
            <div className="mcu-dump-head">
              <div className="mcu-dump-range">
                已读取 <strong>{fmtInt(dump.bytes.length)}</strong> 字节
                <span className="mcu-dim"> · </span>
                <code>{fmtHex(dump.address)}</code>–<code>{fmtHex(dump.address + dump.bytes.length - 1)}</code>
              </div>
              <button type="button" className="mcu-btn mcu-btn-sm" onClick={handleDownload}>
                下载原始 .bin
              </button>
              <a ref={downloadRef} className="mcu-download-anchor" tabIndex={-1} aria-hidden="true" hidden>下载</a>
            </div>

            {pageCount > 1 ? (
              <div className="mcu-pager" role="group" aria-label="十六进制转储分页">
                <button
                  type="button"
                  className="mcu-btn mcu-btn-sm"
                  onClick={() => setPage(Math.max(0, safePage - 1))}
                  disabled={safePage <= 0}
                  aria-label="上一页"
                >
                  ← 上一页
                </button>
                <span className="mcu-pager-info" aria-live="polite">
                  第 <strong>{safePage + 1}</strong> / {pageCount} 页
                  <span className="mcu-dim"> · 当前范围 </span>
                  <code>{fmtHex(pageAddress)}</code>–<code>{fmtHex(pageAddress + pageBytes.length - 1)}</code>
                </span>
                <button
                  type="button"
                  className="mcu-btn mcu-btn-sm"
                  onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))}
                  disabled={safePage >= pageCount - 1}
                  aria-label="下一页"
                >
                  下一页 →
                </button>
                <span className="mcu-hint">每页 {PAGE_SIZE} 字节</span>
              </div>
            ) : (
              <div className="mcu-pager is-single">
                <span className="mcu-pager-info">
                  当前范围 <code>{fmtHex(pageAddress)}</code>–<code>{fmtHex(pageAddress + pageBytes.length - 1)}</code>
                  <span className="mcu-dim"> · 共 {dump.bytes.length} 字节{dump.bytes.length < PAGE_SIZE ? '（不足一页）' : ''}</span>
                </span>
              </div>
            )}

            <div className="mcu-hexdump-wrap">
              <div
                className="mcu-hexdump"
                role="region"
                aria-label={`内存十六进制转储：${fmtHex(pageAddress)} 到 ${fmtHex(pageAddress + Math.max(0, pageBytes.length - 1))}`}
                tabIndex={0}
              >
                <div className="mcu-hexdump-head" aria-hidden="true">
                  <span>地址</span>
                  <span>十六进制字节（16 / 行）</span>
                  <span>ASCII</span>
                </div>
                {rows.map((row) => (
                  <div className="mcu-hex-row" key={row.key}>
                    <span className="mcu-hex-addr">{row.addr}</span>
                    <span className="mcu-hex-bytes">{row.hex}</span>
                    <span className="mcu-hex-ascii">{`|${row.ascii}|`}</span>
                  </div>
                ))}
              </div>
            </div>
            <p className="mcu-hint">
              每行 16 字节：地址 + 十六进制字节 + ASCII（不可打印字符显示为 .）。下载得到的是本次读取的原始字节（{fmtBytes(dump.bytes.length)}）。
            </p>
          </div>
        ) : (
          <div className="mcu-empty">
            尚无读取结果。输入起始地址与长度后点击“读取内存”；成功后可以分页查看十六进制与 ASCII，并下载原始 .bin。
          </div>
        )}
      </section>

      {/* ------------------------------------------------ write (collapsed) */}
      <details className="mcu-card mcu-write">
        <summary className="mcu-write-summary">
          <span className="mcu-h2 mcu-h2-inline"><span className="mcu-kicker">MEM WRITE</span> 写入内存（高级）</span>
          <span className="mcu-hint">默认收起 · 仅已连接且内核暂停时可用</span>
        </summary>
        <div className="mcu-write-body">
          {writeLocked ? (
            <Notice tone="warn" title="当前不能写入内存">
              {writeLockReason}
            </Notice>
          ) : (
            <Notice tone="warn" title="不要用原始写入烧录 Flash">
              原始内存写入只适用于 RAM 或外设寄存器。若地址落在已知 Flash 存储体内，服务端会拒绝计划；烧录固件请使用“烧录”页。{noFlashBanks ? ' 当前目标未报告 Flash 存储体，服务端仍会自行校验。' : ''}
            </Notice>
          )}

          <fieldset className="mcu-write-fields" disabled={writeLocked || creatingWrite}>
            <legend className="sr-only">内存写入参数</legend>
            <label className="mcu-field">
              <span className="mcu-field-label">写入地址</span>
              <input
                className="mcu-input mcu-mono"
                type="text"
                value={writeAddress}
                onChange={(event) => {
                  setWriteAddress(event.target.value);
                  setWriteError(null);
                }}
                placeholder="例如 0x20000000"
                spellCheck={false}
                autoComplete="off"
                aria-invalid={Boolean(writeAddrError) || Boolean(flashOverlapBank) ? 'true' : undefined}
                aria-describedby={writeAddrError || flashOverlapBank ? 'mcu-write-addr-error' : undefined}
              />
              {writeAddrError ? (
                <span className="mcu-field-error" id="mcu-write-addr-error" role="alert">{writeAddrError}</span>
              ) : flashOverlapBank ? (
                <span className="mcu-field-error" id="mcu-write-addr-error" role="alert">
                  该地址范围落在 Flash 存储体 {flashOverlapBank.index}（{fmtHex(flashOverlapBank.base)}–{fmtHex(flashOverlapBank.base + flashOverlapBank.size - 1)}）内。
                  不要用原始写入烧 Flash，请改用“烧录”页。
                </span>
              ) : (
                <span className="mcu-field-hint">0x 开头的十六进制地址或十进制整数。</span>
              )}
            </label>

            <label className="mcu-field mcu-field-narrow">
              <span className="mcu-field-label">数据宽度</span>
              <select
                className="mcu-input"
                value={writeWidth}
                onChange={(event) => {
                  setWriteWidth(event.target.value);
                  setWriteError(null);
                }}
              >
                <option value="8">8 位（1 字节）</option>
                <option value="16">16 位（小端，2 字节）</option>
                <option value="32">32 位（小端，4 字节）</option>
                <option value="raw">原始十六进制字节</option>
              </select>
              <span className="mcu-field-hint">
                {writeWidth === 'raw' ? '直接输入要写入的字节序列。' : '数值会自动转换成小端字节序。'}
              </span>
            </label>

            <label className="mcu-field mcu-field-wide">
              <span className="mcu-field-label">
                {writeWidth === 'raw' ? '十六进制字节' : '数值'}
              </span>
              <input
                className="mcu-input mcu-mono"
                type="text"
                value={writeValue}
                onChange={(event) => {
                  setWriteValue(event.target.value);
                  setWriteError(null);
                }}
                placeholder={writeWidth === 'raw' ? 'DE AD BE EF' : writeWidth === '8' ? '例如 0x5A' : writeWidth === '16' ? '例如 0x1234' : '例如 0x12345678'}
                spellCheck={false}
                autoComplete="off"
                aria-invalid={Boolean(writeValueError) ? 'true' : undefined}
                aria-describedby={writeValueError || writeBytes ? 'mcu-write-value-msg' : undefined}
              />
              {writeValueError ? (
                <span className="mcu-field-error" id="mcu-write-value-msg" role="alert">{writeValueError}</span>
              ) : writeBytes ? (
                <span className="mcu-field-hint" id="mcu-write-value-msg">
                  将写入 <strong>{writeBytes.length}</strong> 字节
                  {writeWidth !== 'raw' ? '（小端）' : ''}：
                  <code className="mcu-inline-hex">{bytesToHexPreview(writeBytes, 24)}</code>
                </span>
              ) : (
                <span className="mcu-field-hint">{widthHint}</span>
              )}
            </label>
          </fieldset>

          {writeError ? (
            <Notice tone="error" title="无法生成内存写入计划">
              {writeError}
              <div>没有写入任何字节。请修正后重新点击按钮生成新计划并确认。</div>
            </Notice>
          ) : null}

          <div className="mcu-program-foot">
            <div className="mcu-program-target">
              {writeBytes && writeAddrParsed.ok && !writeAddrError && !flashOverlapBank ? (
                <span>
                  将向 <code>{fmtHex(writeAddrParsed.value)}</code> 写入 {writeBytes.length} 字节
                  <span className="mcu-hint"> · 生成计划 → 确认 → 写入并回读校验</span>
                </span>
              ) : (
                <span className="mcu-hint">
                  {writeLocked ? '写入控件暂不可用；请先连接目标并暂停内核。' : '填写地址与数值后，可生成写入计划并在确认对话框中查看完整字节。'}
                </span>
              )}
            </div>
            <div className="mcu-program-action">
              <button
                type="button"
                className="mcu-btn mcu-btn-primary"
                onClick={handleWrite}
                disabled={!canCreateWritePlan}
                aria-busy={creatingWrite ? 'true' : undefined}
                title={writeLocked ? writeLockReason : !writeFormOk ? '请填写有效的地址与数据' : '生成内存写入计划，随后在确认对话框再次确认'}
              >
                {creatingWrite ? (
                  <>
                    <Spinner /> 正在生成计划…
                  </>
                ) : (
                  '写入内存'
                )}
              </button>
            </div>
          </div>
        </div>
      </details>
    </>
  );
}
