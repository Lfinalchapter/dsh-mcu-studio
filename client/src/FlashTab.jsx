import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  bytesToBase64,
  fmtBytes,
  fmtHex,
  fmtInt,
  fmtSectorSize,
  formatIndexRanges,
  parseAddressInput,
} from './format.js';
import { Notice, Spinner } from './ui.jsx';

const DEFAULT_MAX_IMAGE = 32 * 1024 * 1024;

function metadataText(image) {
  const meta = image && image.metadata ? image.metadata : {};
  if (image.format === 'elf') {
    const parts = [];
    if (meta.elfClass) parts.push(`ELF${meta.elfClass}`);
    if (Number.isFinite(meta.machine)) parts.push(`machine ${meta.machine}`);
    if (Number.isFinite(meta.entry)) parts.push(`entry ${fmtHex(meta.entry)}`);
    return parts.length ? parts.join(' · ') : '—';
  }
  if (image.format === 'hex') return 'Intel HEX（按记录展开）';
  if (image.format === 'bin') {
    return Number.isFinite(meta.baseAddress) ? `加载基地址 ${fmtHex(meta.baseAddress)}` : '—';
  }
  return '—';
}

function flagsText(flags) {
  if (!Number.isFinite(flags)) return '—';
  const r = flags & 4 ? 'R' : '-';
  const w = flags & 2 ? 'W' : '-';
  const x = flags & 1 ? 'X' : '-';
  return `${r}${w}${x}`;
}

/** Firmware upload / inspect / summary. Owns the local (not server-persisted) image selection. */
export function FlashTab({ snapshot, api, online }) {
  const connection = snapshot.connection || {};
  const status = connection.status || 'disconnected';
  const connected = status === 'ready';
  const activeOperation = snapshot.activeOperation || null;
  const limits = snapshot.limits || {};
  const maxImageBytes = Number.isFinite(limits.maxImageBytes) ? limits.maxImageBytes : DEFAULT_MAX_IMAGE;
  const target = connection.target || null;
  const flashBanks = Array.isArray(connection.flashBanks) ? connection.flashBanks : [];
  const firstBase = flashBanks.length > 0 && Number.isFinite(flashBanks[0].base) ? flashBanks[0].base : null;

  const [image, setImage] = useState(null);
  const imageRef = useRef(null);
  const [imageError, setImageError] = useState(null);
  const [planError, setPlanError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const uploadingRef = useRef(false);
  const [dragOver, setDragOver] = useState(false);
  const dragDepth = useRef(0);
  const fileInputRef = useRef(null);
  const [removing, setRemoving] = useState(false);
  const removingRef = useRef(false);
  const [inspecting, setInspecting] = useState(false);
  const inspectingRef = useRef(false);
  const [baseInput, setBaseInput] = useState('0x08000000');
  const baseTouchedRef = useRef(false);
  const [eraseMode, setEraseMode] = useState('auto');
  const [resetAfter, setResetAfter] = useState('run');
  const [selected, setSelected] = useState({});
  const [creatingKind, setCreatingKind] = useState(null);
  const creatingPlan = creatingKind !== null;
  const creatingRef = useRef(false);

  useEffect(() => {
    if (!baseTouchedRef.current && typeof firstBase === 'number') setBaseInput(fmtHex(firstBase));
  }, [firstBase]);

  // Once an erase operation starts (from here or another client), the plan consumed the selection.
  const seenActiveRef = useRef(null);
  useEffect(() => {
    if (activeOperation && activeOperation.id !== seenActiveRef.current) {
      seenActiveRef.current = activeOperation.id;
      if (activeOperation.kind === 'erase-sectors' || activeOperation.kind === 'erase-chip') setSelected({});
    }
  }, [activeOperation]);

  const imageLocked = Boolean(activeOperation);
  const controlsReady = connected && online && !activeOperation;

  async function handleFile(file) {
    if (!file || uploadingRef.current) return;
    if (imageLocked) {
      setImageError('硬件操作进行中，请等待完成或取消后再更换固件。');
      return;
    }
    uploadingRef.current = true;
    setUploading(true);
    setImageError(null);
    setPlanError(null);
    try {
      if (file.size === 0) {
        setImageError('文件为空，无法上传。');
        return;
      }
      if (file.size > maxImageBytes) {
        setImageError(`文件 ${file.name} 为 ${fmtBytes(file.size)}，超过允许的上限 ${fmtBytes(maxImageBytes)}（${fmtInt(maxImageBytes)} 字节），未上传。`);
        return;
      }
      let buffer;
      try {
        buffer = await file.arrayBuffer();
      } catch {
        setImageError(`无法读取本地文件：${file.name}`);
        return;
      }
      const base64 = bytesToBase64(new Uint8Array(buffer));
      const res = await api.post('/images', { name: file.name, base64 });
      if (!res.ok) {
        setImageError(res.error.message);
        return;
      }
      const next = res.data && res.data.image;
      if (!next || !next.id) {
        setImageError('服务端响应缺少固件信息。');
        return;
      }
      const prev = imageRef.current;
      imageRef.current = next;
      setImage(next);
      if (next.requiresBaseAddress && (!baseTouchedRef.current || !parseAddressInput(baseInput).ok)) {
        setBaseInput(typeof firstBase === 'number' ? fmtHex(firstBase) : '0x08000000');
      }
      if (next.requiresBaseAddress) {
        api.addToast('info', 'BIN 固件已上传', '请填写加载基地址并点击“设置基地址并解析”。');
      } else {
        api.addToast('success', '固件已解析', `${next.name} · ${String(next.format).toUpperCase()} · ${next.segments?.length || 0} 个加载段`);
      }
      if (prev && prev.id !== next.id) {
        // Best-effort cleanup of the replaced staging record; never block the new image on it.
        void api.post('/images/remove', { id: prev.id });
      }
    } catch (error) {
      setImageError((error && error.message) || '上传固件失败。');
    } finally {
      uploadingRef.current = false;
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleRemove() {
    if (removingRef.current || !image) return;
    if (imageLocked) {
      setImageError('硬件操作进行中，请等待完成或取消后再移除固件。');
      return;
    }
    removingRef.current = true;
    setRemoving(true);
    setImageError(null);
    setPlanError(null);
    try {
      const res = await api.post('/images/remove', { id: image.id });
      if (res.ok || res.error?.code === 'IMAGE_NOT_FOUND') {
        imageRef.current = null;
        setImage(null);
        if (!res.ok) api.addToast('info', '固件已不在服务器暂存区', '已从界面清除该固件。');
      } else {
        setImageError(res.error.message);
      }
    } finally {
      removingRef.current = false;
      setRemoving(false);
    }
  }

  async function handleInspect(event) {
    event.preventDefault();
    if (!image || inspectingRef.current || imageLocked) return;
    const parsed = parseAddressInput(baseInput);
    if (!parsed.ok) {
      setImageError(parsed.error);
      return;
    }
    inspectingRef.current = true;
    setInspecting(true);
    setImageError(null);
    setPlanError(null);
    try {
      const res = await api.post('/images/inspect', { id: image.id, baseAddress: parsed.value });
      if (!res.ok) {
        setImageError(res.error.message);
        return;
      }
      const next = res.data && res.data.image;
      if (!next || !next.id) {
        setImageError('服务端响应缺少固件信息。');
        return;
      }
      imageRef.current = next;
      setImage(next);
      api.addToast('success', 'BIN 加载地址已设置', `${fmtHex(next.segments?.[0]?.address ?? parsed.value)} · ${fmtBytes(next.totalBytes)}`);
    } finally {
      inspectingRef.current = false;
      setInspecting(false);
    }
  }

  function openPicker() {
    if (uploading || imageLocked) return;
    if (fileInputRef.current) fileInputRef.current.click();
  }

  function onDragEnter(event) {
    event.preventDefault();
    dragDepth.current += 1;
    if (!imageLocked) setDragOver(true);
  }
  function onDragOver(event) {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = imageLocked ? 'none' : 'copy';
  }
  function onDragLeave(event) {
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragOver(false);
  }
  function onDrop(event) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragOver(false);
    const file = event.dataTransfer && event.dataTransfer.files ? event.dataTransfer.files[0] : null;
    if (file) handleFile(file);
  }

  // ---- sector coverage / selection ----
  const coveredSet = useMemo(() => {
    const set = new Set();
    const segments = image && !image.requiresBaseAddress && Array.isArray(image.segments) ? image.segments : [];
    if (segments.length === 0) return set;
    for (const bank of flashBanks) {
      if (!bank.sectorsKnown) continue;
      for (const sector of bank.sectors || []) {
        const sEnd = sector.start + sector.size - 1;
        if (segments.some((seg) => seg.size > 0 && seg.address <= sEnd && seg.address + seg.size - 1 >= sector.start)) {
          set.add(`${bank.index}:${sector.index}`);
        }
      }
    }
    return set;
  }, [image, flashBanks]);

  const selectionSummary = useMemo(() => {
    const bankKeys = Object.keys(selected).filter((k) => (selected[k] || []).length > 0);
    let count = 0;
    let bytes = 0;
    for (const key of bankKeys) {
      const bank = flashBanks.find((b) => String(b.index) === String(key));
      if (!bank) continue;
      for (const idx of selected[key]) {
        const sector = (bank.sectors || [])[idx];
        if (sector) {
          count += 1;
          bytes += sector.size;
        }
      }
    }
    return { bankKeys, count, bytes };
  }, [selected, flashBanks]);

  // Drop selections that no longer match the current Flash geometry (disconnect, reconnect, refresh).
  useEffect(() => {
    setSelected((prev) => {
      const next = {};
      for (const key of Object.keys(prev)) {
        const bank = flashBanks.find((b) => String(b.index) === String(key) && b.sectorsKnown);
        if (!bank) continue;
        const valid = (prev[key] || []).filter((idx) => (bank.sectors || []).some((s) => s.index === idx));
        if (valid.length > 0) next[key] = valid;
      }
      return JSON.stringify(next) === JSON.stringify(prev) ? prev : next;
    });
  }, [flashBanks]);

  const selectionEnabled = connected && !activeOperation;
  const canCreatePlanBase = controlsReady && !creatingPlan;
  const canEraseSelected = canCreatePlanBase && selectionSummary.count > 0 && selectionSummary.bankKeys.length === 1;
  const canEraseChip = canCreatePlanBase && flashBanks.length > 0;

  function toggleSector(bankIndex, sectorIndex) {
    if (!selectionEnabled) return;
    setSelected((prev) => {
      const list = Array.isArray(prev[bankIndex]) ? prev[bankIndex] : [];
      const nextList = list.includes(sectorIndex)
        ? list.filter((x) => x !== sectorIndex)
        : [...list, sectorIndex].sort((a, b) => a - b);
      const next = { ...prev };
      if (nextList.length > 0) next[bankIndex] = nextList;
      else delete next[bankIndex];
      return next;
    });
  }

  function selectAllBank(bank) {
    if (!selectionEnabled || !bank.sectorsKnown) return;
    const all = (bank.sectors || []).map((s) => s.index);
    if (all.length === 0) return;
    setSelected({ [bank.index]: all });
  }

  function clearBank(bankIndex) {
    if (!selectionEnabled) return;
    setSelected((prev) => {
      if (!prev[bankIndex]) return prev;
      const next = { ...prev };
      delete next[bankIndex];
      return next;
    });
  }

  async function createPlan(request) {
    if (creatingRef.current) return;
    creatingRef.current = true;
    setCreatingKind(request.type);
    setPlanError(null);
    try {
      const res = await api.requestPlan(request);
      if (!res.ok) setPlanError(res.error.message);
    } finally {
      creatingRef.current = false;
      setCreatingKind(null);
    }
  }

  function handleProgram() {
    if (!image || image.requiresBaseAddress || creatingRef.current) return;
    void createPlan({ type: 'program', imageId: image.id, eraseMode, resetAfter });
  }

  function handleEraseSelected() {
    if (!canEraseSelected || creatingRef.current) return;
    const bankIndex = selectionSummary.bankKeys[0];
    const bank = flashBanks.find((b) => String(b.index) === String(bankIndex));
    if (!bank) return;
    const known = new Set((bank.sectors || []).map((s) => s.index));
    const sectors = (selected[bank.index] || []).filter((idx) => known.has(idx)).sort((a, b) => a - b);
    if (sectors.length === 0) return;
    void createPlan({ type: 'erase-sectors', bank: bank.index, sectors });
  }

  function handleEraseChip() {
    if (!canEraseChip || creatingRef.current) return;
    void createPlan({ type: 'erase-chip' });
  }

  let programBlockReason = '';
  if (!connected) programBlockReason = '请先连接目标。';
  else if (!online) programBlockReason = '状态同步中断，恢复后才能执行硬件操作。';
  else if (activeOperation) programBlockReason = '硬件操作进行中，请等待完成或取消。';
  else if (!image) programBlockReason = '请先选择固件文件。';
  else if (image.requiresBaseAddress) programBlockReason = 'BIN 固件需要先填写加载基地址并解析。';
  else if (!Array.isArray(image.segments) || image.segments.length === 0) programBlockReason = '固件没有可加载的段。';
  else if (flashBanks.length === 0) programBlockReason = '目标没有报告可编程的 Flash 存储体，无法从这里烧录。';
  else if (!online) programBlockReason = '状态同步中断。';
  else if (creatingPlan) programBlockReason = '正在生成操作计划…';
  const canProgram = !programBlockReason;

  const bankCount = flashBanks.length;
  const coveredSectorCount = Array.from(coveredSet).filter((key) => flashBanks.some((b) => key.startsWith(`${b.index}:`) && b.sectorsKnown)).length;

  return (
    <>
      {!connected ? (
        <Notice tone={status === 'error' ? 'error' : 'info'}>
          {status === 'error'
            ? '连接已失效、目标状态未知：请重新连接后才能查看 Flash 布局并烧录或擦除。仍可在下方选择固件文件。'
            : status === 'disconnecting'
              ? '正在断开连接；完成后才能重新连接目标。'
              : '连接目标后显示 Flash 存储体 / 扇区图，并启用烧录与擦除。现在可以先选择并解析固件文件。'}
        </Notice>
      ) : null}
      {connected && !online ? (
        <Notice tone="warn">状态同步中断，正在重试；恢复前硬件操作不可用。</Notice>
      ) : null}

      {/* ------------------------------------------------ firmware */}
      <section className="mcu-card" aria-labelledby="mcu-fw-title">
        <div className="mcu-card-head">
          <h2 id="mcu-fw-title" className="mcu-h2"><span className="mcu-kicker">FW</span> 固件文件</h2>
          <span className="mcu-hint">.elf / .hex / .bin · 上限 {fmtBytes(maxImageBytes)}</span>
        </div>

        <input
          ref={fileInputRef}
          className="mcu-file-input"
          type="file"
          accept=".elf,.hex,.bin,.srec,.s19,.mot"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            const file = event.target.files && event.target.files[0];
            if (file) handleFile(file);
          }}
        />

        <div
          className={`mcu-dropwrap${dragOver ? ' is-over' : ''}`}
          onDragEnter={onDragEnter}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          <button
            type="button"
            className="mcu-dropzone"
            onClick={openPicker}
            disabled={uploading || imageLocked}
            aria-label="选择或拖放固件文件（.elf、.hex、.bin）"
            aria-busy={uploading ? 'true' : undefined}
          >
            <span className="mcu-drop-icon" aria-hidden="true">⇩</span>
            <span className="mcu-drop-main">
              {uploading
                ? '正在读取并上传固件…'
                : image
                  ? '拖放新文件到此处，或点击选择以替换当前固件'
                  : '拖放固件到此处，或点击选择文件'}
            </span>
            <span className="mcu-drop-sub">
              {uploading
                ? '正在计算 SHA-256 并解析加载段，请稍候'
                : imageLocked
                  ? '硬件操作进行中，完成或取消后才能更换固件'
                  : '支持 ELF / Intel HEX / BIN；S-record 会被服务端明确拒绝'}
            </span>
          </button>
        </div>

        {imageError ? (
          <Notice tone="error" title="固件处理失败">
            {imageError}
          </Notice>
        ) : null}

        {uploading ? (
          <div className="mcu-inline-status" role="status"><Spinner /> 正在上传并解析固件…</div>
        ) : null}

        {image ? (
          <div className="mcu-fw">
            <div className="mcu-fw-head">
              <span className={`mcu-format-tag is-${image.format}`}>{String(image.format || '?').toUpperCase()}</span>
              <span className="mcu-fw-name" title={image.name}>{image.name}</span>
              <span className="mcu-fw-size">{fmtBytes(image.totalBytes)}</span>
              <button
                type="button"
                className="mcu-btn mcu-btn-sm"
                onClick={handleRemove}
                disabled={removing || imageLocked}
                title={imageLocked ? '硬件操作进行中，完成或取消后才能移除固件' : '从服务端暂存区移除固件'}
              >
                {removing ? '移除中…' : '移除固件'}
              </button>
            </div>

            <dl className="mcu-kv">
              <div><dt>文件名</dt><dd className="mcu-break">{image.name}</dd></div>
              <div>
                <dt>格式 / 大小</dt>
                <dd>
                  {String(image.format || '').toUpperCase()} · 文件 {fmtInt(image.size)} 字节 · 加载 {fmtInt(image.totalBytes)} 字节
                </dd>
              </div>
              <div><dt>SHA-256</dt><dd><code className="mcu-sha">{image.sha256 || '—'}</code></dd></div>
              <div><dt>元数据</dt><dd>{metadataText(image)}{image.requiresBaseAddress ? ' · 等待输入加载基地址' : ''}</dd></div>
            </dl>

            {image.requiresBaseAddress ? (
              <div className="mcu-bin-box">
                <Notice tone="warn" title="BIN 文件没有自带加载地址">
                  请填写基地址并调用“inspect”解析；不设置基地址就无法生成烧录计划。
                </Notice>
                <form className="mcu-bin-form" onSubmit={handleInspect} noValidate>
                  <label className="mcu-field">
                    <span className="mcu-field-label">加载基地址</span>
                    <input
                      className="mcu-input mcu-mono"
                      type="text"
                      value={baseInput}
                      onChange={(event) => {
                        baseTouchedRef.current = true;
                        setBaseInput(event.target.value);
                      }}
                      placeholder="0x08000000"
                      spellCheck={false}
                      autoComplete="off"
                      disabled={inspecting || imageLocked}
                      aria-label="BIN 加载基地址"
                    />
                    <span className="mcu-field-hint">0x 开头的十六进制地址或十进制整数，例如 0x08000000。</span>
                  </label>
                  <button
                    type="submit"
                    className="mcu-btn mcu-btn-primary"
                    disabled={inspecting || imageLocked}
                  >
                    {inspecting ? '正在解析…' : '设置基地址并解析'}
                  </button>
                </form>
              </div>
            ) : image.format === 'bin' ? (
              <form className="mcu-bin-form is-inline" onSubmit={handleInspect} noValidate>
                <span className="mcu-bin-current">
                  当前加载基地址：<code>{fmtHex(image.segments?.[0]?.address)}</code>
                </span>
                <label className="mcu-inline-field">
                  <span>修改为</span>
                  <input
                    className="mcu-input mcu-mono mcu-input-sm"
                    type="text"
                    value={baseInput}
                    onChange={(event) => {
                      baseTouchedRef.current = true;
                      setBaseInput(event.target.value);
                    }}
                    spellCheck={false}
                    autoComplete="off"
                    disabled={inspecting || imageLocked}
                    aria-label="修改 BIN 加载基地址"
                  />
                </label>
                <button type="submit" className="mcu-btn mcu-btn-sm" disabled={inspecting || imageLocked}>
                  {inspecting ? '正在解析…' : '更新基地址'}
                </button>
              </form>
            ) : null}

            <div className="mcu-table-block">
              <div className="mcu-table-caption">
                加载段
                <span>
                  {Array.isArray(image.segments) ? image.segments.length : 0} 个 · 合计 {fmtInt(image.totalBytes)} 字节
                </span>
              </div>
              {Array.isArray(image.segments) && image.segments.length > 0 ? (
                <div className="mcu-table-scroll" tabIndex={0} role="region" aria-label="固件加载段表">
                  <table className="mcu-table mcu-seg-table">
                    <thead>
                      <tr>
                        <th scope="col">#</th>
                        <th scope="col">类型</th>
                        <th scope="col">加载地址</th>
                        <th scope="col">结束地址</th>
                        <th scope="col">大小</th>
                        <th scope="col">文件偏移</th>
                        <th scope="col">内存大小</th>
                        <th scope="col">标志</th>
                      </tr>
                    </thead>
                    <tbody>
                      {image.segments.map((seg, i) => (
                        <tr key={`${seg.address}-${seg.index ?? i}`}>
                          <td>{seg.index ?? i}</td>
                          <td>{seg.kind || '—'}</td>
                          <td className="mcu-mono">{fmtHex(seg.address)}</td>
                          <td className="mcu-mono">{fmtHex(seg.address + seg.size - 1)}</td>
                          <td>{fmtInt(seg.size)} B</td>
                          <td className="mcu-mono">{Number.isFinite(seg.fileOffset) ? fmtHex(seg.fileOffset) : '—'}</td>
                          <td>{Number.isFinite(seg.memSize) ? `${fmtInt(seg.memSize)} B` : '—'}</td>
                          <td className="mcu-mono">{flagsText(seg.flags)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="mcu-empty mcu-empty-sm">
                  尚无加载段：{image.requiresBaseAddress ? 'BIN 文件需要先设置加载基地址。' : '该固件没有报告任何加载段。'}
                </div>
              )}
            </div>
            <p className="mcu-hint">
              固件只暂存在服务器内存中（当前页面会话有效）；刷新页面后需重新选择。SHA-256 与段表由服务端解析结果给出。
            </p>
          </div>
        ) : null}
      </section>

      {/* ------------------------------------------------ flash map */}
      <section className="mcu-card" aria-labelledby="mcu-flash-title">
        <div className="mcu-card-head">
          <h2 id="mcu-flash-title" className="mcu-h2"><span className="mcu-kicker">FLASH</span> 存储体与扇区图</h2>
          <span className="mcu-hint">
            {connected
              ? `${bankCount} 个 Flash 存储体${target?.name ? ` · ${target.name}` : ''}`
              : '连接后显示真实 Flash 布局'}
          </span>
        </div>

        {!connected ? (
          <div className="mcu-empty">
            {status === 'disconnecting'
              ? '正在断开探针…'
              : '连接目标后，这里会显示 OpenOCD 报告的真实 Flash 存储体、起始地址、大小与扇区几何。'}
          </div>
        ) : flashBanks.length === 0 ? (
          <div className="mcu-empty">
            目标没有报告 Flash 存储体。若该芯片的 Flash 由外部存储器或 OpenOCD 无法识别，则不能从本工作台烧录或擦除。
          </div>
        ) : (
          <>
            <div className="mcu-legend" aria-label="扇区图图例">
              <span className="mcu-legend-item"><i className="mcu-swatch is-plain" aria-hidden="true" />可选扇区</span>
              <span className="mcu-legend-item"><i className="mcu-swatch is-covered" aria-hidden="true" />固件覆盖</span>
              <span className="mcu-legend-item"><i className="mcu-swatch is-selected" aria-hidden="true" />已选中待擦除</span>
              <span className="mcu-legend-note">
                {image && !image.requiresBaseAddress
                  ? `当前固件覆盖 ${coveredSectorCount} 个扇区；扇区格大小不代表容量，悬停可看精确范围`
                  : '点击扇区可多选要擦除的扇区；扇区格大小不代表容量，悬停可看精确范围'}
              </span>
            </div>

            <div className="mcu-bank-list">
              {flashBanks.map((bank) => {
                const sectors = Array.isArray(bank.sectors) ? bank.sectors : [];
                const known = Boolean(bank.sectorsKnown);
                const bankSelected = Array.isArray(selected[bank.index]) ? selected[bank.index] : [];
                const bankEnd = bank.base + bank.size - 1;
                return (
                  <div key={bank.index} className="mcu-bank">
                    <div className="mcu-bank-head">
                      <div className="mcu-bank-titleline">
                        <strong className="mcu-bank-index">存储体 {bank.index}</strong>
                        <code className="mcu-bank-name">{bank.name || 'flash'}</code>
                        <span className="mcu-bank-driver">{bank.driver || '—'}</span>
                      </div>
                      <div className="mcu-bank-meta">
                        <code>{fmtHex(bank.base)}–{fmtHex(bankEnd)}</code>
                        <span> · {fmtBytes(bank.size)}</span>
                        <span> · {known ? `${sectors.length} 个扇区` : '扇区几何未知'}</span>
                        {bank.busWidth || bank.chipWidth ? (
                          <span> · 总线 {bank.busWidth || '?'} / 芯片 {bank.chipWidth || '?'}</span>
                        ) : null}
                      </div>
                      {known && sectors.length > 0 ? (
                        <div className="mcu-bank-tools">
                          <button
                            type="button"
                            className="mcu-btn mcu-btn-sm mcu-btn-ghost"
                            onClick={() => selectAllBank(bank)}
                            disabled={!selectionEnabled}
                          >
                            全选本存储体
                          </button>
                          <button
                            type="button"
                            className="mcu-btn mcu-btn-sm mcu-btn-ghost"
                            onClick={() => clearBank(bank.index)}
                            disabled={!selectionEnabled || bankSelected.length === 0}
                          >
                            清除本存储体选择
                          </button>
                        </div>
                      ) : null}
                    </div>

                    {!known ? (
                      <div className="mcu-bank-unknown">
                        该存储体未报告扇区几何：不能按扇区选择擦除，也无法计算固件覆盖；仍可使用“全片擦除”。
                      </div>
                    ) : sectors.length === 0 ? (
                      <div className="mcu-bank-unknown">该存储体没有可列出的扇区。</div>
                    ) : (
                      <div className="mcu-sector-grid" role="group" aria-label={`Flash 存储体 ${bank.index} 扇区`}>
                        {sectors.map((sector) => {
                          const isSel = bankSelected.includes(sector.index);
                          const covered = coveredSet.has(`${bank.index}:${sector.index}`);
                          const start = sector.start;
                          const end = sector.start + sector.size - 1;
                          return (
                            <button
                              key={sector.index}
                              type="button"
                              className={`mcu-sector${covered ? ' is-covered' : ''}${isSel ? ' is-selected' : ''}`}
                              aria-pressed={isSel}
                              aria-label={`扇区 #${sector.index}，${fmtHex(start)}–${fmtHex(end)}，${fmtBytes(sector.size)}${covered ? '，固件覆盖' : ''}${isSel ? '，已选中待擦除' : ''}`}
                              title={`#${sector.index} · ${fmtHex(start)}–${fmtHex(end)} · ${fmtBytes(sector.size)}（${fmtInt(sector.size)} 字节）${covered ? ' · 固件覆盖' : ''}`}
                              onClick={() => toggleSector(bank.index, sector.index)}
                              disabled={!selectionEnabled}
                            >
                              <span className="mcu-sector-top">
                                <span className="mcu-sector-id">{isSel ? '✓' : ''}#{sector.index}</span>
                                {covered ? <span className="mcu-sector-fw" aria-hidden="true" /> : null}
                              </span>
                              <span className="mcu-sector-size">{fmtSectorSize(sector.size)}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mcu-erase-panel">
              <div className="mcu-erase-info" aria-live="polite">
                {selectionSummary.count === 0 ? (
                  <span className="mcu-hint">点击上方扇区可多选要擦除的扇区（选中后才会启用“擦除所选扇区”）。</span>
                ) : selectionSummary.bankKeys.length > 1 ? (
                  <span className="mcu-field-error">
                    已跨 {selectionSummary.bankKeys.length} 个存储体选择 {selectionSummary.count} 个扇区；一次只能擦除一个存储体的扇区，请清除其他存储体的选择。
                  </span>
                ) : (
                  <span className="mcu-erase-selection">
                    已选 <strong>{selectionSummary.count}</strong> 个扇区 · 共 <strong>{fmtBytes(selectionSummary.bytes)}</strong>
                    <span className="mcu-erase-selection-scope">
                      存储体 {selectionSummary.bankKeys[0]}：{formatIndexRanges(selected[selectionSummary.bankKeys[0]] || [], '#')}
                    </span>
                  </span>
                )}
              </div>
              <div className="mcu-erase-buttons">
                <button
                  type="button"
                  className="mcu-btn mcu-btn-sm"
                  onClick={() => setSelected({})}
                  disabled={selectionSummary.count === 0 || !selectionEnabled}
                >
                  清除选择
                </button>
                <button
                  type="button"
                  className="mcu-btn mcu-btn-danger-outline"
                  onClick={handleEraseSelected}
                  disabled={!canEraseSelected || creatingPlan}
                  title={
                    selectionSummary.bankKeys.length > 1
                      ? '一次只能擦除一个存储体的扇区'
                      : !connected
                        ? '请先连接目标'
                        : activeOperation
                          ? '硬件操作进行中'
                          : ''
                  }
                >
                  擦除所选扇区
                </button>
                <span className="mcu-btn-sep" aria-hidden="true" />
                <button
                  type="button"
                  className="mcu-btn mcu-btn-danger"
                  onClick={handleEraseChip}
                  disabled={!canEraseChip}
                  title={activeOperation ? '硬件操作进行中' : '生成全片擦除计划，随后需要在确认框中再次确认'}
                >
                  {creatingKind === 'erase-chip' ? '正在生成计划…' : '全片擦除'}
                </button>
              </div>
            </div>
            <p className="mcu-hint">
              擦除不可恢复。点击按钮只会生成操作计划，必须在确认对话框中再次确认后才会执行；一次只能执行一个硬件操作。
            </p>
          </>
        )}
      </section>

      {/* ------------------------------------------------ program */}
      <section className="mcu-card" aria-labelledby="mcu-prog-title">
        <div className="mcu-card-head">
          <h2 id="mcu-prog-title" className="mcu-h2"><span className="mcu-kicker">PROGRAM</span> 烧录并校验</h2>
          <span className="mcu-hint">先生成计划，确认后再执行</span>
        </div>

        <div className="mcu-option-grid">
          <fieldset className="mcu-fieldset" disabled={!connected || Boolean(activeOperation) || creatingPlan}>
            <legend>擦除模式</legend>
            <label className={`mcu-option${eraseMode === 'auto' ? ' is-checked' : ''}`}>
              <input
                type="radio"
                name="mcu-erase-mode"
                value="auto"
                checked={eraseMode === 'auto'}
                onChange={() => setEraseMode('auto')}
              />
              <span className="mcu-option-body">
                <span className="mcu-option-title">按需擦除相关扇区 <span className="mcu-pill is-recommended">默认</span></span>
                <span className="mcu-option-desc">只擦除固件加载段覆盖的扇区，由服务端在生成计划时计算范围。</span>
              </span>
            </label>
            <label className={`mcu-option${eraseMode === 'chip' ? ' is-checked is-danger' : ''}`}>
              <input
                type="radio"
                name="mcu-erase-mode"
                value="chip"
                checked={eraseMode === 'chip'}
                onChange={() => setEraseMode('chip')}
              />
              <span className="mcu-option-body">
                <span className="mcu-option-title">先全片擦除</span>
                <span className="mcu-option-desc">写入前擦除固件涉及的整个 Flash 存储体，耗时更长，也会清除该存储体内的其他数据。</span>
              </span>
            </label>
          </fieldset>

          <fieldset className="mcu-fieldset" disabled={!connected || Boolean(activeOperation) || creatingPlan}>
            <legend>写入后的复位方式</legend>
            <label className={`mcu-option${resetAfter === 'run' ? ' is-checked' : ''}`}>
              <input
                type="radio"
                name="mcu-reset-after"
                value="run"
                checked={resetAfter === 'run'}
                onChange={() => setResetAfter('run')}
              />
              <span className="mcu-option-body">
                <span className="mcu-option-title">复位后运行 <span className="mcu-pill">默认</span></span>
                <span className="mcu-option-desc">校验通过后复位并运行新固件。</span>
              </span>
            </label>
            <label className={`mcu-option${resetAfter === 'halt' ? ' is-checked' : ''}`}>
              <input type="radio" name="mcu-reset-after" value="halt" checked={resetAfter === 'halt'} onChange={() => setResetAfter('halt')} />
              <span className="mcu-option-body">
                <span className="mcu-option-title">复位后暂停</span>
                <span className="mcu-option-desc">复位后停住内核，便于马上到“内核”页检查寄存器与内存。</span>
              </span>
            </label>
            <label className={`mcu-option${resetAfter === 'none' ? ' is-checked' : ''}`}>
              <input type="radio" name="mcu-reset-after" value="none" checked={resetAfter === 'none'} onChange={() => setResetAfter('none')} />
              <span className="mcu-option-body">
                <span className="mcu-option-title">不复位</span>
                <span className="mcu-option-desc">写入并校验后不自动复位（内核保持暂停）。</span>
              </span>
            </label>
          </fieldset>
        </div>

        {planError ? (
          <Notice tone="error" title="无法生成操作计划">
            {planError}
            <div>没有执行任何写入。请修正后重新点击按钮生成新计划并确认。</div>
          </Notice>
        ) : null}

        <div className="mcu-program-foot">
          <div className="mcu-program-target">
            {image && !image.requiresBaseAddress ? (
              <span>
                将烧录 <strong>{image.name}</strong>
                {connected && target?.name ? <> 到 <code>{target.name}</code></> : null}
                <span className="mcu-hint"> · {image.segments?.length || 0} 个加载段 · {fmtBytes(image.totalBytes)}</span>
              </span>
            ) : (
              <span className="mcu-hint">选择并解析固件后，可在这里生成烧录计划。</span>
            )}
          </div>
          <div className="mcu-program-action">
            {!canProgram && programBlockReason && !creatingPlan ? (
              <span className="mcu-hint mcu-program-block">{programBlockReason}</span>
            ) : null}
            <button
              type="button"
              className="mcu-btn mcu-btn-primary mcu-btn-lg"
              onClick={handleProgram}
              disabled={!canProgram}
              aria-busy={creatingPlan ? 'true' : undefined}
              title={programBlockReason || '生成烧录计划，随后在确认对话框再次确认'}
            >
              {creatingKind === 'program' ? (
                <>
                  <Spinner /> 正在生成计划…
                </>
              ) : (
                '烧录并校验'
              )}
            </button>
          </div>
        </div>
        {eraseMode === 'chip' ? (
          <Notice tone="warn">
            已选择“先全片擦除”：确认对话框会列出将被整片擦除的 Flash 存储体，执行后这些存储体内的所有数据都会丢失。
          </Notice>
        ) : null}
      </section>
    </>
  );
}
