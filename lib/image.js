import { createHash } from 'node:crypto';
import { StudioError } from './errors.js';

const MAX_IMAGE_BYTES = 32 * 1024 * 1024;
const ADDRESS_MAX = 0xffffffff;

function fail(code, message, details) {
  throw new StudioError(code, message, { status: 422, details });
}

function checkImageSize(buffer) {
  if (!Buffer.isBuffer(buffer)) {
    throw new StudioError('INVALID_REQUEST', '图像内容必须是字节。');
  }
  if (buffer.length === 0) fail('INVALID_IMAGE', '文件为空。');
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new StudioError(
      'IMAGE_TOO_LARGE',
      `固件大于允许的 ${MAX_IMAGE_BYTES / 1024 / 1024} MiB。`,
      { status: 413 },
    );
  }
}

export function parseAddress(value, field = '地址') {
  let n;
  if (typeof value === 'number') {
    n = value;
  } else if (typeof value === 'string' && /^0x[0-9a-f]+$/i.test(value.trim())) {
    n = Number.parseInt(value.trim().slice(2), 16);
  } else if (typeof value === 'string' && /^[0-9]+$/.test(value.trim())) {
    n = Number.parseInt(value.trim(), 10);
  } else {
    throw new StudioError('INVALID_REQUEST', `${field}必须是 0x 开头的十六进制数或十进制整数。`);
  }
  if (!Number.isSafeInteger(n) || n < 0 || n > ADDRESS_MAX) {
    throw new StudioError('INVALID_REQUEST', `${field}超出 32 位地址范围。`);
  }
  return n;
}

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function formatOf(name, buffer) {
  const ext = String(name ?? '').toLowerCase().match(/\.[^.\\/]+$/)?.[0] ?? '';
  if (ext === '.elf' || ext === '.axf' || ext === '.out') return 'elf';
  if (ext === '.hex' || ext === '.ihex') return 'hex';
  if (ext === '.bin') return 'bin';
  if (ext === '.srec' || ext === '.s19' || ext === '.s28' || ext === '.s37' || ext === '.mot') {
    fail('UNSUPPORTED_IMAGE_FORMAT', '首版不支持 S-record 文件，请使用 .elf、.hex 或 .bin。');
  }
  if (buffer.length >= 4 && buffer.subarray(0, 4).equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46]))) {
    return 'elf';
  }
  if (buffer[0] === 0x3a) return 'hex';
  fail('UNSUPPORTED_IMAGE_FORMAT', '无法判断固件格式；支持 .elf、.hex 和 .bin。');
}

function describeSegments(segments) {
  return segments.map((segment, index) => ({
    index,
    address: segment.address,
    size: segment.size,
    fileOffset: segment.fileOffset,
    ...(segment.memSize === undefined ? {} : { memSize: segment.memSize }),
    ...(segment.flags === undefined ? {} : { flags: segment.flags }),
    ...(segment.kind === undefined ? {} : { kind: segment.kind }),
  }));
}

function parseElf(buffer) {
  if (buffer.length < 52 || !buffer.subarray(0, 4).equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46]))) {
    fail('INVALID_IMAGE', '不是有效的 ELF 文件（缺少 ELF 魔数）。');
  }
  const elfClass = buffer[4];
  if (elfClass !== 1 && elfClass !== 2) fail('INVALID_IMAGE', '不支持的 ELF 类型。');
  if (buffer[5] !== 1) fail('INVALID_IMAGE', '首版只支持小端 ELF。');
  const is64 = elfClass === 2;
  if (is64 && buffer.length < 64) fail('INVALID_IMAGE', 'ELF64 文件头被截断。');

  let phoff;
  let phentsize;
  let phnum;
  let machine;
  if (is64) {
    phoff = Number(buffer.readBigUInt64LE(32));
    phentsize = buffer.readUInt16LE(54);
    phnum = buffer.readUInt16LE(56);
    machine = buffer.readUInt16LE(18);
  } else {
    phoff = buffer.readUInt32LE(28);
    phentsize = buffer.readUInt16LE(42);
    phnum = buffer.readUInt16LE(44);
    machine = buffer.readUInt16LE(18);
  }
  const minEntSize = is64 ? 56 : 32;
  if (phnum === 0 || phnum > 4096) fail('INVALID_IMAGE', 'ELF 没有可加载的程序段，或程序段数量异常。');
  if (phentsize < minEntSize) fail('INVALID_IMAGE', 'ELF 程序头尺寸异常。');
  if (phoff + phentsize * phnum > buffer.length) fail('INVALID_IMAGE', 'ELF 程序头表超出文件范围。');

  const segments = [];
  let totalBytes = 0;
  for (let i = 0; i < phnum; i += 1) {
    const at = phoff + i * phentsize;
    const type = buffer.readUInt32LE(at);
    if (type !== 1) continue; // PT_LOAD
    let offset;
    let vaddr;
    let paddr;
    let filesz;
    let memsz;
    let flags;
    if (is64) {
      flags = buffer.readUInt32LE(at + 4);
      offset = Number(buffer.readBigUInt64LE(at + 8));
      vaddr = Number(buffer.readBigUInt64LE(at + 16));
      paddr = Number(buffer.readBigUInt64LE(at + 24));
      filesz = Number(buffer.readBigUInt64LE(at + 32));
      memsz = Number(buffer.readBigUInt64LE(at + 40));
    } else {
      offset = buffer.readUInt32LE(at + 4);
      vaddr = buffer.readUInt32LE(at + 8);
      paddr = buffer.readUInt32LE(at + 12);
      filesz = buffer.readUInt32LE(at + 16);
      memsz = buffer.readUInt32LE(at + 20);
      flags = buffer.readUInt32LE(at + 24);
    }
    if (filesz === 0) continue;
    if (!Number.isSafeInteger(offset) || offset + filesz > buffer.length) {
      fail('INVALID_IMAGE', `ELF 第 ${i + 1} 个加载段超出文件范围。`);
    }
    if (!Number.isSafeInteger(filesz) || filesz > MAX_IMAGE_BYTES) {
      fail('INVALID_IMAGE', `ELF 第 ${i + 1} 个加载段尺寸异常。`);
    }
    const address = paddr > 0 && paddr <= ADDRESS_MAX ? paddr : vaddr;
    if (!Number.isSafeInteger(address) || address < 0 || address > ADDRESS_MAX) {
      fail('INVALID_IMAGE', `ELF 第 ${i + 1} 个加载段地址不是 32 位地址。`);
    }
    if (address + filesz - 1 > ADDRESS_MAX) {
      fail('INVALID_IMAGE', `ELF 第 ${i + 1} 个加载段跨越 32 位地址上限。`);
    }
    segments.push({
      address,
      loadAddress: address,
      vaddr,
      paddr,
      size: filesz,
      fileOffset: offset,
      memSize: memsz,
      flags,
      kind: 'PT_LOAD',
    });
    totalBytes += filesz;
  }
  if (segments.length === 0) fail('INVALID_IMAGE', 'ELF 不包含可烧录的数据段。');
  segments.sort((a, b) => a.address - b.address);
  for (let i = 1; i < segments.length; i += 1) {
    const previous = segments[i - 1];
    if (previous.address + previous.size > segments[i].address) {
      fail(
        'INVALID_IMAGE',
        `ELF 加载段重叠：0x${previous.address.toString(16)} 开始的一段与 0x${segments[i].address.toString(16)} 开始的段相交。`,
      );
    }
  }
  return {
    format: 'elf',
    segments,
    totalBytes,
    metadata: {
      elfClass: is64 ? 64 : 32,
      machine,
      ...(is64 ? {} : { entry: buffer.readUInt32LE(24) }),
      ...(is64 ? { entry: Number(buffer.readBigUInt64LE(24)) } : {}),
    },
  };
}

function parseIntelHex(buffer) {
  let text;
  try {
    text = buffer.toString('ascii');
  } catch {
    fail('INVALID_IMAGE', 'HEX 文件不是 ASCII 文本。');
  }
  if (!text) fail('INVALID_IMAGE', 'HEX 文件为空。');
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const lines = text.split(/\r?\n/);
  let upper = 0;
  let sawEof = false;
  const bytes = new Map();
  let totalBytes = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    if (sawEof) fail('INVALID_IMAGE', `HEX 第 ${i + 1} 行出现在结束记录之后。`);
    if (line[0] !== ':') fail('INVALID_IMAGE', `HEX 第 ${i + 1} 行缺少冒号。`);
    const body = line.slice(1);
    if (!/^[0-9a-fA-F]+$/.test(body) || body.length % 2 !== 0) {
      fail('INVALID_IMAGE', `HEX 第 ${i + 1} 行含有非十六进制字符。`);
    }
    const raw = Buffer.from(body, 'hex');
    if (raw.length < 5) fail('INVALID_IMAGE', `HEX 第 ${i + 1} 行太短。`);
    const count = raw[0];
    if (raw.length !== count + 5) fail('INVALID_IMAGE', `HEX 第 ${i + 1} 行长度与字节数不符。`);
    let sum = 0;
    for (const b of raw) sum = (sum + b) & 0xff;
    if (sum !== 0) fail('INVALID_IMAGE', `HEX 第 ${i + 1} 行校验和错误。`);
    const offset = raw.readUInt16BE(1);
    const type = raw[3];
    const data = raw.subarray(4, 4 + count);
    if (type === 0) {
      const base = upper + offset;
      if (base > ADDRESS_MAX || base + count - 1 > ADDRESS_MAX) {
        fail('INVALID_IMAGE', `HEX 第 ${i + 1} 行越过 32 位地址空间。`);
      }
      for (let j = 0; j < count; j += 1) {
        const address = base + j;
        if (bytes.has(address)) fail('INVALID_IMAGE', `HEX 在地址 0x${address.toString(16)} 重复定义数据。`);
        bytes.set(address, data[j]);
      }
      totalBytes += count;
    } else if (type === 1) {
      if (count !== 0) fail('INVALID_IMAGE', `HEX 第 ${i + 1} 行的 EOF 记录带数据。`);
      sawEof = true;
    } else if (type === 2) {
      if (count !== 2) fail('INVALID_IMAGE', `HEX 第 ${i + 1} 行扩展段地址长度错误。`);
      upper = raw.readUInt16BE(4) << 4;
    } else if (type === 4) {
      if (count !== 2) fail('INVALID_IMAGE', `HEX 第 ${i + 1} 行扩展线性地址长度错误。`);
      upper = raw.readUInt16BE(4) * 0x10000;
    } else if (type === 3 || type === 5) {
      if (count !== 4) fail('INVALID_IMAGE', `HEX 第 ${i + 1} 行起始地址长度错误。`);
    } else {
      fail('INVALID_IMAGE', `HEX 第 ${i + 1} 行使用不支持的记录类型 ${type}。`);
    }
  }
  if (!sawEof) fail('INVALID_IMAGE', 'HEX 缺少 EOF 记录（:00000001FF）。');
  if (totalBytes === 0) fail('INVALID_IMAGE', 'HEX 不包含数据记录。');

  const addresses = [...bytes.keys()].sort((a, b) => a - b);
  const segments = [];
  let start = addresses[0];
  let prev = addresses[0];
  for (let i = 1; i < addresses.length; i += 1) {
    const address = addresses[i];
    if (address !== prev + 1) {
      segments.push({ address: start, loadAddress: start, size: prev - start + 1, fileOffset: 0, kind: 'HEX' });
      start = address;
    }
    prev = address;
  }
  segments.push({ address: start, loadAddress: start, size: prev - start + 1, fileOffset: 0, kind: 'HEX' });
  // Store the mapped bytes in a flat buffer alongside each logical segment. HEX cannot be
  // asked to load an arbitrary sparse file reliably across OpenOCD versions, so the service
  // emits one temporary Intel HEX record per segment when needed.
  return {
    format: 'hex',
    segments,
    totalBytes,
    metadata: { data: bytes },
  };
}

function parseBin(buffer, baseAddress) {
  if (baseAddress === undefined || baseAddress === null || baseAddress === '') {
    throw new StudioError('BASE_ADDRESS_REQUIRED', 'BIN 文件没有地址信息，请填写加载基地址。', {
      status: 422,
      details: { requiresBaseAddress: true },
    });
  }
  const address = parseAddress(baseAddress, 'BIN 加载基地址');
  if (address + buffer.length - 1 > ADDRESS_MAX) {
    fail('INVALID_IMAGE', 'BIN 文件超出 32 位地址范围。');
  }
  return {
    format: 'bin',
    segments: [{ address, loadAddress: address, size: buffer.length, fileOffset: 0, kind: 'BIN' }],
    totalBytes: buffer.length,
    metadata: { baseAddress: address },
  };
}

/**
 * Parse an uploaded firmware file without touching the filesystem.
 * Returns immutable descriptive data; `metadata.data` (HEX) is intentionally internal.
 */
export function parseImage(name, buffer, { baseAddress } = {}) {
  checkImageSize(buffer);
  const format = formatOf(name, buffer);
  let parsed;
  if (format === 'elf') parsed = parseElf(buffer);
  else if (format === 'hex') parsed = parseIntelHex(buffer);
  else parsed = parseBin(buffer, baseAddress);
  const sha256Hex = sha256(buffer);
  return {
    format,
    name: String(name ?? ''),
    size: buffer.length,
    sha256: sha256Hex,
    totalBytes: parsed.totalBytes,
    segments: parsed.segments,
    metadata: parsed.metadata,
  };
}

/** Public (JSON-safe) image shape. Never exposes the raw byte map. */
export function publicImage(image) {
  return {
    format: image.format,
    name: image.name,
    size: image.size,
    sha256: image.sha256,
    totalBytes: image.totalBytes,
    segments: describeSegments(image.segments),
    metadata: image.format === 'hex' ? { recordBased: true } : image.metadata,
  };
}

export { MAX_IMAGE_BYTES };
