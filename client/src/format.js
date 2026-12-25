// Pure formatting / parsing helpers for the MCU Studio client.
// No React, no DOM: safe to unit-check with plain Node.

export const ADDRESS_MAX = 0xffffffff;

const pad2 = (n) => String(n).padStart(2, '0');

/** 0x-prefixed, upper-case, 8-digit hex (addresses / register-width displays). */
export function fmtHex(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  const n = Math.max(0, Math.trunc(value));
  return `0x${n.toString(16).toUpperCase().padStart(8, '0')}`;
}

export function hexPlain(value, width = 8) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '';
  return Math.max(0, Math.trunc(value)).toString(16).toUpperCase().padStart(width, '0');
}

export function fmtInt(n) {
  return typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('en-US') : '—';
}

export function fmtBytes(n) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) {
    const k = n / 1024;
    return `${k >= 100 || Number.isInteger(k) ? k.toFixed(0) : k.toFixed(1)} KiB`;
  }
  const m = n / (1024 * 1024);
  return `${Number.isInteger(m) ? m.toFixed(0) : m.toFixed(2)} MiB`;
}

/** Compact sector size for the grid cells, e.g. 16K / 128K / 512 B. */
export function fmtSectorSize(n) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '—';
  if (n >= 1024 && n % 1024 === 0) return `${n / 1024}K`;
  return fmtBytes(n);
}

export function fmtDuration(ms) {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)} s`;
  return `${Math.floor(ms / 60000)} 分 ${((ms / 1000) % 60).toFixed(1)} 秒`;
}

export function fmtClock(ts, withMs = false) {
  if (typeof ts !== 'number' || !Number.isFinite(ts)) return '—';
  const d = new Date(ts);
  const hhmmss = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
  return withMs ? `${hhmmss}.${String(d.getMilliseconds()).padStart(3, '0')}` : hhmmss;
}

export function fmtDateTime(ts) {
  if (typeof ts !== 'number' || !Number.isFinite(ts)) return '—';
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${fmtClock(ts)}`;
}

/** Chunked base64 encoding: no spread / apply size limit on large firmwares. */
export function bytesToBase64(bytes) {
  if (!bytes || typeof bytes.length !== 'number') return '';
  const CHUNK = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const slice = bytes.subarray ? bytes.subarray(i, i + CHUNK) : bytes.slice(i, i + CHUNK);
    binary += String.fromCharCode.apply(null, slice);
  }
  return btoa(binary);
}

export function base64ToBytes(base64) {
  const binary = atob(String(base64 ?? ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Parse "0x08000000" or a decimal integer into a 32-bit address. */
export function parseAddressInput(input) {
  const raw = String(input ?? '').trim();
  if (!raw) return { ok: false, error: '请输入地址。' };
  let value;
  if (/^0x[0-9a-f]+$/i.test(raw)) value = parseInt(raw.slice(2), 16);
  else if (/^[0-9]+$/.test(raw)) value = Number(raw);
  else return { ok: false, error: '地址必须是 0x 开头的十六进制数或十进制整数，例如 0x08000000。' };
  if (!Number.isSafeInteger(value) || value < 0 || value > ADDRESS_MAX) {
    return { ok: false, error: '地址超出 32 位范围（0x00000000–0xFFFFFFFF）。' };
  }
  return { ok: true, value };
}

/** Parse a decimal or 0x-hex unsigned integer up to max. */
export function parseUintInput(input, max) {
  const raw = String(input ?? '').trim();
  if (!raw) return { ok: false, empty: true, error: '请输入数值。' };
  let value;
  if (/^0x[0-9a-f]+$/i.test(raw)) value = parseInt(raw.slice(2), 16);
  else if (/^[0-9]+$/.test(raw)) value = Number(raw);
  else return { ok: false, error: '请输入十进制整数或 0x 开头的十六进制数。' };
  if (!Number.isSafeInteger(value) || value < 0 || value > max) {
    return { ok: false, error: `数值超出范围（0–0x${max.toString(16).toUpperCase()}）。` };
  }
  return { ok: true, value };
}

/** Parse hex bytes: "DE AD BE EF" (whitespace / comma / colon / dash separated or contiguous). */
export function parseHexBytes(input) {
  const compact = String(input ?? '').replace(/[\s,:_-]+/g, '');
  if (!compact) return { ok: false, empty: true, error: '请输入十六进制字节。' };
  if (!/^[0-9a-fA-F]+$/.test(compact)) {
    return { ok: false, error: '只能输入十六进制数字（0–9、A–F）；字节之间可用空格分隔。' };
  }
  if (compact.length % 2 !== 0) {
    return { ok: false, error: '十六进制字节必须成对书写，例如 DE AD BE EF。' };
  }
  const bytes = [];
  for (let i = 0; i < compact.length; i += 2) bytes.push(parseInt(compact.slice(i, i + 2), 16));
  return { ok: true, bytes };
}

/** Compose little-endian bytes for 8 / 16 / 32-bit writes. */
export function leBytes(value, bits) {
  const out = [];
  let v = value;
  const count = bits / 8;
  for (let i = 0; i < count; i += 1) {
    out.push(v % 256);
    v = Math.floor(v / 256);
  }
  return out;
}

export function bytesToHexPreview(bytes, limit = 24) {
  if (!bytes || bytes.length === 0) return '';
  const list = Array.from(bytes.slice(0, limit), (b) => b.toString(16).padStart(2, '0').toUpperCase());
  return `${list.join(' ')}${bytes.length > limit ? ` …（共 ${bytes.length} 字节）` : ''}`;
}

export function hexToBytes(hex) {
  const clean = String(hex ?? '').replace(/[^0-9a-fA-F]/g, '');
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i += 1) bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

/** Collapse an index list to "0–3, 7, 10–12"; optional prefix "#". */
export function formatIndexRanges(nums, prefix = '') {
  const list = Array.from(new Set((nums || []).filter((n) => Number.isInteger(n)))).sort((a, b) => a - b);
  if (list.length === 0) return '';
  const parts = [];
  let start = list[0];
  let prev = list[0];
  const flush = () => {
    if (start === prev) parts.push(`${prefix}${start}`);
    else parts.push(`${prefix}${start}–${prefix}${prev}`);
  };
  for (let i = 1; i < list.length; i += 1) {
    if (list[i] === prev + 1) {
      prev = list[i];
    } else {
      flush();
      start = list[i];
      prev = list[i];
    }
  }
  flush();
  return parts.join(', ');
}

const REGISTER_NAMES = {
  xpsr: 'xPSR',
  apsr: 'APSR',
  ipsr: 'IPSR',
  epsr: 'EPSR',
  iepsr: 'IEPSR',
  iapsr: 'IAPSR',
  eapsr: 'EAPSR',
  msp: 'MSP',
  psp: 'PSP',
  primask: 'PRIMASK',
  basepri: 'BASEPRI',
  faultmask: 'FAULTMASK',
  control: 'CONTROL',
  fpscr: 'FPSCR',
  msp_ns: 'MSP_NS',
  psp_ns: 'PSP_NS',
  primask_ns: 'PRIMASK_NS',
  basepri_ns: 'BASEPRI_NS',
  faultmask_ns: 'FAULTMASK_NS',
  control_ns: 'CONTROL_NS',
};

/** Cosmetic register names only: the raw server name stays available in the title. */
export function registerDisplayName(raw) {
  const name = String(raw ?? '');
  const lower = name.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(REGISTER_NAMES, lower)) return REGISTER_NAMES[lower];
  if (/^(r\d+|x\d+|d\d+|s\d+|q\d+|w\d+|lr|pc|sp|fp|ip)$/.test(lower)) return lower.toUpperCase();
  return name;
}

export function formatRegisterHex(value) {
  const raw = String(value ?? '');
  if (/^0x[0-9a-f]+$/i.test(raw)) return `0x${raw.slice(2).toUpperCase()}`;
  return raw;
}

export function kindLabel(kind) {
  switch (kind) {
    case 'program': return '烧录';
    case 'erase-sectors': return '扇区擦除';
    case 'erase-chip': return '全片擦除';
    case 'memory-write': return '内存写入';
    default: return kind ? String(kind) : '操作';
  }
}

export function phaseLabel(phase) {
  switch (phase) {
    case 'preparing': return '准备';
    case 'erase': return '擦除';
    case 'program': return '写入';
    case 'verify': return '校验';
    case 'reset': return '复位';
    case 'write': return '写入';
    default: return phase ? String(phase) : '执行中';
  }
}

export function coreStateLabel(state) {
  if (state === 'halted') return '已暂停';
  if (state === 'running') return '运行中';
  if (state === 'unknown') return '状态未知';
  return '状态未知';
}

export function coreStateTone(state) {
  if (state === 'halted') return 'brand';
  if (state === 'running') return 'success';
  return 'warn';
}

export function connectionLabel(status) {
  switch (status) {
    case 'ready': return '已连接';
    case 'connecting': return '连接中';
    case 'disconnecting': return '断开中';
    case 'error': return '连接错误';
    default: return '未连接';
  }
}

export function connectionTone(status) {
  switch (status) {
    case 'ready': return 'success';
    case 'connecting':
    case 'disconnecting': return 'warn';
    case 'error': return 'error';
    default: return 'idle';
  }
}

export function resetAfterLabel(resetAfter) {
  if (resetAfter === 'run') return '复位后运行';
  if (resetAfter === 'halt') return '复位后暂停';
  if (resetAfter === 'none') return '不复位';
  return resetAfter || '—';
}

export function eraseModeLabel(eraseMode) {
  return eraseMode === 'chip' ? '先全片擦除' : '按需擦除相关扇区';
}

/** Human description of lastResult. Only ok && details.verified===true is ever called verified. */
export function describeResult(result) {
  if (!result || typeof result !== 'object') return null;
  const kind = kindLabel(result.kind);
  if (result.ok) {
    if (result.kind === 'program') {
      const verified = Boolean(result.details && result.details.verified === true);
      if (verified) {
        return {
          tone: 'success',
          title: '烧录成功 · 已校验',
          text: result.summary || '固件已写入并通过回读校验。',
          stale: false,
        };
      }
      return {
        tone: 'warn',
        title: '烧录操作已返回（未确认校验证据）',
        text: `${result.summary || '烧录操作已返回。'} 服务端结果未包含 verified=true 的校验证据，不能确认写入正确，请查看日志。`,
        stale: false,
      };
    }
    return { tone: 'success', title: `${kind}成功`, text: result.summary || `${kind}已完成。`, stale: false };
  }
  const code = result.error && result.error.code;
  const message = (result.error && result.error.message) || '未知错误';
  if (code === 'OPERATION_CANCELLED') {
    return {
      tone: 'warn',
      title: '操作已取消 · 目标可能处于中间状态',
      text: `${result.summary || '操作已取消'}：${message}`,
      stale: true,
      staleText: 'OpenOCD 已终止。目标可能处于未完成状态，请重新连接并核对 Flash / RAM 内容后再继续。',
    };
  }
  if (code === 'OPERATION_TIMEOUT') {
    return {
      tone: 'warn',
      title: '操作超时 · 目标可能处于中间状态',
      text: `${result.summary || '操作超时'}：${message}`,
      stale: true,
      staleText: 'OpenOCD 已被终止。请重新连接并核对 Flash / RAM 内容后再继续。',
    };
  }
  return {
    tone: 'error',
    title: `${kind}未成功`,
    text: `${result.summary || '操作未成功'}：${message}`,
    stale: true,
    staleText: '破坏性操作失败后连接进入错误状态、目标状态未知；请重新连接后再操作。',
  };
}
