/**
 * A small parser for the subset of Tcl list syntax OpenOCD returns.
 * It intentionally returns only strings and nested arrays; consumers convert
 * numbers with their own validation.
 */
export function parseTclList(source) {
  const text = String(source ?? '');
  let i = 0;

  function skipSpace() {
    while (i < text.length && /\s/.test(text[i])) i += 1;
  }

  function backslash() {
    // Called with text[i] === '\\'; consume the escape and return its value.
    i += 1;
    if (i >= text.length) return '\\';
    const ch = text[i];
    i += 1;
    const map = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', a: '\x07' };
    if (ch === '\n') {
      while (i < text.length && /[ \t]/.test(text[i])) i += 1;
      return ' ';
    }
    if (ch === 'x') {
      const hex = text.slice(i).match(/^[0-9a-fA-F]{1,2}/)?.[0] ?? '';
      if (hex) {
        i += hex.length;
        return String.fromCharCode(parseInt(hex, 16));
      }
      return 'x';
    }
    if (ch === 'u') {
      const hex = text.slice(i).match(/^[0-9a-fA-F]{4}/)?.[0] ?? '';
      if (hex) {
        i += 4;
        return String.fromCharCode(parseInt(hex, 16));
      }
      return 'u';
    }
    if (/[0-7]/.test(ch)) {
      const oct = (ch + text.slice(i).match(/^[0-7]{0,2}/)?.[0]).slice(0, 3);
      i += oct.length - 1;
      return String.fromCharCode(parseInt(oct, 8));
    }
    return map[ch] ?? ch;
  }

  function readBare() {
    let out = '';
    while (i < text.length && !/\s/.test(text[i])) {
      if (text[i] === '\\') out += backslash();
      else out += text[i++];
    }
    return out;
  }

  function readQuoted() {
    i += 1;
    let out = '';
    while (i < text.length) {
      if (text[i] === '"') {
        i += 1;
        return out;
      }
      if (text[i] === '\\') out += backslash();
      else out += text[i++];
    }
    return out;
  }

  function readBraced() {
    i += 1;
    let depth = 1;
    let out = '';
    while (i < text.length) {
      const ch = text[i];
      if (ch === '\\') {
        if (text[i + 1] === '\n') {
          i += 2;
          while (i < text.length && /[ \t]/.test(text[i])) i += 1;
          out += ' ';
        } else {
          out += ch + (text[i + 1] ?? '');
          i += 2;
        }
      } else if (ch === '{') {
        depth += 1;
        out += ch;
        i += 1;
      } else if (ch === '}') {
        depth -= 1;
        i += 1;
        if (depth === 0) return out;
        out += ch;
      } else {
        out += ch;
        i += 1;
      }
    }
    return out;
  }

  const list = [];
  while (true) {
    skipSpace();
    if (i >= text.length) break;
    const ch = text[i];
    if (ch === '{') list.push(readBraced());
    else if (ch === '"') list.push(readQuoted());
    else list.push(readBare());
  }
  return list;
}

export function parseTclNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string') return NaN;
  const s = value.trim();
  if (/^[-+]?0x[0-9a-f]+$/i.test(s)) return Number.parseInt(s.replace(/^\+/, ''), 16);
  if (/^[-+]?[0-9]+$/.test(s)) return Number.parseInt(s, 10);
  return NaN;
}

/**
 * OpenOCD's `flash list` returns a Tcl list whose elements are lists of
 * alternating key/value pairs: {name ... driver ... base ... size ...}.
 */
export function parseFlashList(value) {
  let outer;
  try {
    outer = parseTclList(value);
  } catch {
    return [];
  }
  const banks = [];
  outer.forEach((element, index) => {
    const inner = parseTclList(element);
    const props = {};
    for (let i = 0; i + 1 < inner.length; i += 2) props[String(inner[i])] = inner[i + 1];
    const base = parseTclNumber(props.base);
    const size = parseTclNumber(props.size);
    if (!Number.isFinite(base) || !Number.isFinite(size)) return;
    banks.push({
      index,
      number: index,
      name: String(props.name ?? `bank${index}`),
      driver: String(props.driver ?? ''),
      base,
      size,
      busWidth: Number.isFinite(parseTclNumber(props.bus_width)) ? parseTclNumber(props.bus_width) : 0,
      chipWidth: Number.isFinite(parseTclNumber(props.chip_width)) ? parseTclNumber(props.chip_width) : 0,
      target: String(props.target ?? ''),
      sectors: [],
      sectorsKnown: false,
    });
  });
  return banks;
}

function readNumberToken(token) {
  const n = parseTclNumber(token);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * Extract the sector table from `capture {flash info <bank> sectors}`.
 * OpenOCD versions differ in exact wording, so two conservative layouts are
 * accepted. When the layout is unfamiliar we return [] rather than inventing
 * sector geometry from a total size.
 */
export function parseFlashSectors(text) {
  const source = String(text ?? '').replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '');
  const sectors = [];
  const add = (index, startToken, endToken, sizeToken) => {
    const start = readNumberToken(startToken);
    const end = readNumberToken(endToken);
    let size = readNumberToken(sizeToken);
    if (start === null) return;
    if (size === null || size === 0) {
      if (end === null || end < start) return;
      size = end - start + 1;
    }
    sectors.push({ index: index ?? sectors.length, start, size });
  };

  for (const line of source.split(/\r?\n/)) {
    let m = line.match(/Sector\s*\((\d+)\)\s*:\s*(0x[0-9a-f]+)\s*-\s*(0x[0-9a-f]+)\s*\(\s*size\s+(0x[0-9a-f]+|\d+)[^)]*\)/i);
    if (m) {
      add(Number(m[1]), m[2], m[3], m[4]);
      continue;
    }
    m = line.match(/^\s*#\s*(\d+)\s*:\s*(0x[0-9a-f]+)\s*\(\s*(0x[0-9a-f]+|\d+)\s+[^)]*\)/i);
    if (m) {
      add(Number(m[1]), m[2], null, m[3]);
    }
  }
  sectors.sort((a, b) => a.start - b.start || a.index - b.index);
  // Re-number after sorting; OpenOCD's erase_sector uses the sorted index.
  return sectors.map((sector, index) => ({ index, start: sector.start, size: sector.size }));
}

export function parseRegisters(text) {
  const source = String(text ?? '').replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '');
  const seen = new Set();
  const registers = [];
  for (const line of source.split(/\r?\n/)) {
    let m = line.match(/^\s*(?:\(\d+\)\s+)?([A-Za-z_][A-Za-z0-9_.]*)\s*\(([^)]+)\)\s*:\s*(0x[0-9a-fA-F]+|\d+)/);
    if (!m) {
      m = line.match(/^\s*(?:\(\d+\)\s+)?([A-Za-z_][A-Za-z0-9_.]*)\s*=\s*(0x[0-9a-fA-F]+|\d+)/);
    }
    if (!m || seen.has(m[1])) continue;
    seen.add(m[1]);
    let value;
    try {
      value = BigInt(m[3]).toString(16).padStart(m[2]?.includes('64') ? 16 : 8, '0').toUpperCase();
    } catch {
      continue;
    }
    registers.push({
      name: m[1],
      bits: Number(String(m[2] ?? '').match(/\d+/)?.[0] ?? 0) || null,
      hex: `0x${value}`,
    });
  }
  return registers;
}

/**
 * `capture {reg}` (with no register name) prints the register catalogue, not
 * their current values. The values must be requested register by register.
 */
export function parseRegisterSpecs(text) {
  const source = String(text ?? '').replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '');
  const specs = [];
  const seen = new Set();
  for (const line of source.split(/\r?\n/)) {
    const m = line.match(/^\s*\((\d+)\)\s+([A-Za-z_][A-Za-z0-9_.]*)\s*\(\/(\d+)\)/);
    if (!m || seen.has(m[2])) continue;
    seen.add(m[2]);
    specs.push({ index: Number(m[1]), name: m[2], bits: Number(m[3]) });
  }
  return specs;
}
