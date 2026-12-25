import { execFile } from 'node:child_process';
import { constants as fsConstants } from 'node:fs';
import { access, readdir, realpath, stat } from 'node:fs/promises';
import path from 'node:path';

const TARGET_ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/;
const USEFUL_OPENOCD = '0.11 or newer';

async function isFile(candidate) {
  try {
    return (await stat(candidate)).isFile();
  } catch {
    return false;
  }
}

async function isDirectory(candidate) {
  try {
    return (await stat(candidate)).isDirectory();
  } catch {
    return false;
  }
}

function run(exe, args, timeout = 5000) {
  return new Promise((resolve) => {
    execFile(
      exe,
      args,
      { timeout, windowsHide: true, maxBuffer: 128 * 1024, encoding: 'utf8' },
      (error, stdout, stderr) => {
        resolve({
          ok: !error,
          code: error?.code ?? 0,
          stdout: String(stdout ?? ''),
          stderr: String(stderr ?? ''),
          error: error ? String(error.message ?? error) : '',
        });
      },
    );
  });
}

export function parseOpenOcdVersion(output) {
  const match = String(output ?? '').match(/Open On-Chip Debugger\s+([^\r\n]+)/i);
  return match ? match[1].trim() : '';
}

function pathCandidates(configured) {
  const out = [];
  const add = (candidate, source) => {
    if (typeof candidate !== 'string') return;
    const trimmed = candidate.trim().replace(/^"(.*)"$/, '$1');
    if (trimmed) out.push({ path: trimmed, source });
  };
  add(configured, 'config');
  add(process.env.OPENOCD_PATH, 'environment');
  const exeName = process.platform === 'win32' ? 'openocd.exe' : 'openocd';
  for (const dir of String(process.env.PATH ?? '').split(path.delimiter)) {
    if (dir) add(path.join(dir, exeName), 'PATH');
  }
  return out;
}

async function findOpenOcd(configured) {
  const tried = [];
  let explicitProblem = null;
  for (const candidate of pathCandidates(configured)) {
    const resolved = path.resolve(candidate.path);
    tried.push(resolved);
    if (!(await isFile(resolved))) {
      if (candidate.source === 'config') {
        explicitProblem = `配置中的 OpenOCD 路径不存在：${resolved}`;
      }
      continue;
    }
    try {
      await access(resolved, fsConstants.X_OK);
    } catch {
      // On Windows X_OK is effectively F_OK. A definite EACCES should not be hidden.
      try {
        await access(resolved, fsConstants.R_OK);
      } catch {
        continue;
      }
    }
    return {
      path: resolved,
      source: candidate.source,
      explicitProblem,
      tried,
    };
  }
  return { path: null, source: null, explicitProblem, tried };
}

async function findScriptsDir(executablePath) {
  const candidates = [];
  if (process.env.OPENOCD_SCRIPTS) candidates.push(process.env.OPENOCD_SCRIPTS);
  if (executablePath) {
    let real = executablePath;
    try {
      real = await realpath(executablePath);
    } catch {
      // Keep the unresolved path as a candidate anchor.
    }
    const binDir = path.dirname(real);
    const root = path.dirname(binDir);
    candidates.push(
      path.join(root, 'openocd', 'scripts'),
      path.join(root, 'share', 'openocd', 'scripts'),
      path.join(root, 'scripts'),
      path.join(binDir, 'scripts'),
    );
  }
  const seen = new Set();
  for (const candidate of candidates) {
    const resolved = path.resolve(candidate);
    if (seen.has(resolved.toLowerCase())) continue;
    seen.add(resolved.toLowerCase());
    if (await isFile(path.join(resolved, 'interface', 'cmsis-dap.cfg'))) {
      return resolved;
    }
  }
  return null;
}

function friendlyTargetGroup(id) {
  if (/^stm32/i.test(id)) return 'STM32';
  if (/^(nrf|rp2040|rp2350|lpc|sam|mimx|kinetis|k64|k66|stm8|esp32|ti_|cc26|cc32)/i.test(id)) {
    return '其他常见 MCU';
  }
  return '其他 OpenOCD target';
}

export async function listTargetConfigs(scriptsDir) {
  const targetDir = path.join(scriptsDir, 'target');
  let names = [];
  try {
    const entries = await readdir(targetDir, { withFileTypes: true });
    names = entries
      .filter((entry) => entry.isFile() && /^[A-Za-z0-9][A-Za-z0-9_.-]*\.cfg$/.test(entry.name))
      .map((entry) => entry.name.slice(0, -4))
      .filter((name) => TARGET_ID.test(name));
  } catch {
    return [];
  }
  const priority = (id) => {
    if (/^stm32/i.test(id)) return 0;
    if (friendlyTargetGroup(id) === '其他常见 MCU') return 1;
    return 2;
  };
  return names
    .map((id) => ({ id, path: `target/${id}.cfg`, group: friendlyTargetGroup(id) }))
    .sort((a, b) => priority(a.id) - priority(b.id) || a.id.localeCompare(b.id));
}

function validTargetId(id) {
  return typeof id === 'string' && TARGET_ID.test(id) && !id.includes('..');
}

export function makeTargetPath(targetId) {
  if (!validTargetId(targetId)) return null;
  return `target/${targetId}.cfg`;
}

export function validSerial(serial) {
  return typeof serial === 'string' && /^[A-Za-z0-9._: -]{1,128}$/.test(serial);
}

export function looksLikeProbe(text) {
  return /cmsis[-_ ]?dap|daplink|arm mbed|debug probe/i.test(String(text ?? ''));
}

/**
 * Windows PnP is used only as a hint for the selector. An empty list never means
 * "no probe": OpenOCD is still allowed to auto-select the interface.
 */
async function discoverProbes() {
  if (process.platform !== 'win32') return { probes: [], note: null };
  const script = [
    "[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)",
    "$d=@(Get-CimInstance Win32_PnPEntity -ErrorAction SilentlyContinue | Where-Object { (($_.PNPDeviceID -match '^USB\\\\VID_(0D28|04D8)&PID_(0204|00DF)\\\\[^&]+$') -and ($_.PNPClass -eq 'USB')) -or (($_.Name -match 'DAPLink|CMSIS-DAP|ARM mbed|Debug Probe') -and ($_.PNPClass -ne 'Ports')) } | Select-Object -First 16 Name,PNPClass,PNPDeviceID,Status)",
    "if($d.Count -eq 0){ '[]' } else { $d | ConvertTo-Json -Compress }",
  ].join('; ');
  const result = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], 12_000);
  if (!result.ok) {
    return { probes: [], note: '系统 USB 设备枚举不可用；仍可让 OpenOCD 自动选择或手动输入序列号。' };
  }
  let raw;
  try {
    raw = JSON.parse(result.stdout.trim() || '[]');
  } catch {
    return { probes: [], note: '无法解析系统 USB 设备枚举结果；仍可让 OpenOCD 自动选择。' };
  }
  const entries = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const probes = [];
  const seen = new Set();
  entries.forEach((entry, index) => {
    const instanceId = String(entry.PNPDeviceID ?? entry.InstanceId ?? '');
    const tail = instanceId.split('\\').filter(Boolean).at(-1) ?? '';
    // Windows PnP instance IDs substitute '_' for spaces in the USB serial
    // descriptor (e.g. "DAP 0001" appears as "DAP_0001"). OpenOCD
    // matches the real descriptor, so present the un-mangled candidate while
    // keeping the raw PnP tail as `pnpId` for diagnostics.
    const serial = /^[A-Za-z0-9._: -]{3,128}$/.test(tail) ? tail.replaceAll('_', ' ') : null;
    const vidPid = (instanceId.match(/VID_[0-9A-F]{4}&PID_[0-9A-F]{4}/i) ?? [''])[0].toUpperCase();
    const label = String(entry.Name ?? entry.FriendlyName ?? '').trim() || 'DAPLink / CMSIS-DAP';
    const key = `${serial ?? label}|${vidPid}`.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    probes.push({
      id: serial ?? `detected-${index + 1}`,
      serial,
      pnpId: tail || null,
      label,
      vidPid,
      status: String(entry.Status ?? ''),
      source: 'windows-pnp',
    });
  });
  return { probes, note: null };
}

/**
 * Discover local tool paths and target scripts. This function performs only
 * read-only queries (version, directory listing and PnP enumeration).
 */
export async function discoverEnvironment(config = {}, options = {}) {
  const problems = [];
  const warnings = [];
  const probePromise = options.probes
    ? Promise.resolve({ probes: options.probes, note: null })
    : discoverProbes().catch(() => ({ probes: [], note: '系统 USB 设备枚举失败；仍可让 OpenOCD 自动选择。' }));
  const found = await findOpenOcd(config.openocdPath);
  if (found.explicitProblem) problems.push({ code: 'OPENOCD_CONFIG_PATH', message: found.explicitProblem });
  if (!found.path) {
    problems.push({
      code: 'OPENOCD_NOT_FOUND',
      message: `没有找到 OpenOCD（需要 ${USEFUL_OPENOCD}）。请安装 xPack OpenOCD 并加入 PATH，或在插件配置中设置 openocdPath。`,
    });
    const earlyProbes = await probePromise;
    return {
      ready: false,
      openocd: null,
      targets: [],
      probes: earlyProbes.probes,
      problems,
      warnings,
    };
  }
  const versionResult = options.versionProbe
    ? await options.versionProbe(found.path)
    : await run(found.path, ['--version']);
  const versionText = `${versionResult.stdout ?? ''}\n${versionResult.stderr ?? ''}`;
  const version = parseOpenOcdVersion(versionText);
  if (!versionResult.ok && !version) {
    problems.push({
      code: 'OPENOCD_UNUSABLE',
      message: `OpenOCD 无法运行：${versionResult.error || versionResult.stderr || '未知错误'}`,
    });
  }
  const scriptsDir = options.scriptsDir ?? (await findScriptsDir(found.path));
  if (!scriptsDir) {
    problems.push({
      code: 'OPENOCD_SCRIPTS_NOT_FOUND',
      message: '找到 OpenOCD 可执行文件，但找不到包含 interface/cmsis-dap.cfg 的脚本目录。',
    });
  }
  const targets = scriptsDir ? await listTargetConfigs(scriptsDir) : [];
  if (scriptsDir && targets.length === 0) {
    problems.push({ code: 'OPENOCD_TARGETS_EMPTY', message: 'OpenOCD target 脚本目录为空。' });
  }
  let probes = [];
  let probeNote = null;
  const discovered = await probePromise;
  probes = discovered.probes;
  probeNote = discovered.note;
  if (probeNote) warnings.push({ code: 'PROBE_ENUMERATION', message: probeNote });
  const ready = Boolean(found.path && scriptsDir && targets.length > 0 && version);
  return {
    ready,
    openocd: found.path
      ? { path: found.path, version: version || 'unknown', scriptsDir, source: found.source }
      : null,
    targets,
    probes,
    problems,
    warnings,
  };
}

export { USEFUL_OPENOCD, validTargetId };
