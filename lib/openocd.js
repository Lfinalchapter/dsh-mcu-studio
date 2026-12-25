import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { StudioError, asError } from './errors.js';
import {
  parseFlashList,
  parseFlashSectors,
  parseRegisters,
  parseRegisterSpecs,
  parseTclList,
  parseTclNumber,
} from './tcl-list.js';

const MAX_LOG_LINES = 120;
const RPC_DELIMITER = 0x1a;
const CHECK_OK = 'MCU_OK:';
const CHECK_ERR = 'MCU_ERR:';
export const MAX_ADAPTER_SPEED_KHZ = 100000;
export const AUTO_SPEED_SAMPLE_BYTES = 16 * 1024;

export function stripAnsi(text) {
  return String(text ?? '').replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '');
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sleep(ms) {
  return delay(ms);
}

export function allocateLoopbackPort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close(() => (port ? resolve(port) : reject(new Error('无法分配回环端口'))));
    });
  });
}

function normalizePathForTcl(filePath) {
  const forward = path.resolve(filePath).replaceAll('\\', '/');
  if (forward.includes('{') || forward.includes('}') || /[\r\n\u0000]/.test(forward)) {
    throw new StudioError('INVALID_PATH', '临时文件路径包含不支持的字符，无法安全传给 OpenOCD。');
  }
  return forward;
}

function tclBraced(value) {
  const s = String(value);
  if (/[{}]/.test(s) || /[\r\n\u0000]/.test(s)) {
    throw new StudioError('INVALID_REQUEST', '参数包含不支持的 Tcl 字符。');
  }
  return `{${s}}`;
}

function buildInterfaceArgs(options, port, transport) {
  const { scriptsDir, speedKHz = 1000, serial = null } = options;
  if (!scriptsDir || typeof scriptsDir !== 'string') {
    throw new StudioError('OPENOCD_SCRIPTS_NOT_FOUND', '没有 OpenOCD 脚本目录。');
  }
  if (!['swd', 'jtag'].includes(transport)) {
    throw new StudioError('INVALID_REQUEST', '传输方式只能是 swd 或 jtag。');
  }
  const autoSpeed = speedKHz === null || speedKHz === undefined || speedKHz === 0 || speedKHz === 'auto';
  if (!autoSpeed && (!Number.isInteger(speedKHz) || speedKHz < 100 || speedKHz > MAX_ADAPTER_SPEED_KHZ)) {
    throw new StudioError('INVALID_REQUEST', `适配器速度必须在 100–${MAX_ADAPTER_SPEED_KHZ} kHz 之间。`);
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new StudioError('INTERNAL_ERROR', '无效的本地 RPC 端口。');
  }
  const args = [
    '-s', path.resolve(scriptsDir),
    '-f', 'interface/cmsis-dap.cfg',
    '-c', `transport select ${transport}`,
    ...(autoSpeed ? [] : ['-c', `adapter speed ${speedKHz}`]),
    '-c', 'bindto 127.0.0.1',
    '-c', `tcl_port ${port}`,
    '-c', 'telnet_port disabled',
    '-c', 'gdb_port disabled',
  ];
  if (serial) {
    if (!/^[A-Za-z0-9._: -]{1,128}$/.test(serial)) {
      throw new StudioError('INVALID_REQUEST', '探针序列号含有不支持的字符。');
    }
    // `adapter serial` is the modern generic form and accepts the real
    // descriptor, including spaces, as a single braced Tcl argument.
    args.push('-c', `adapter serial {${serial}}`);
  }
  return args;
}

export function buildOpenOcdArgs(options, port) {
  const { targetFile, transport = 'swd' } = options;
  if (!/^target\/[A-Za-z0-9][A-Za-z0-9_.-]{0,127}\.cfg$/.test(String(targetFile ?? ''))) {
    throw new StudioError('INVALID_REQUEST', '目标脚本不在允许的 target 目录内。');
  }
  const speedKHz = options.speedKHz === undefined ? 1000 : options.speedKHz;
  const args = buildInterfaceArgs({ ...options, speedKHz }, port, transport);
  args.push('-f', targetFile);
  if (!(speedKHz === null || speedKHz === undefined || speedKHz === 0 || speedKHz === 'auto')) {
    // Target scripts often set their own default speed; for an explicit user
    // choice re-assert it after loading the script so the chosen value wins.
    args.push('-c', `adapter speed ${speedKHz}`);
  }
  return args;
}

/**
 * A family-neutral SWD probe: create a plain Cortex-M target with no flash
 * driver or board reset events, only to read CPUID and (for STM32) DBGMCU
 * IDCODE. No target configuration script is guessed during this step.
 */
export function buildGenericProbeArgs(options, port) {
  if ((options.transport ?? 'swd') !== 'swd') {
    throw new StudioError('AUTO_TARGET_REQUIRES_SWD', '自动识别目标目前只支持 SWD。');
  }
  const speedKHz = options.speedKHz;
  const probeSpeed = speedKHz === null || speedKHz === undefined || speedKHz === 0 || speedKHz === 'auto' ? 1000 : speedKHz;
  const args = buildInterfaceArgs({ ...options, speedKHz: probeSpeed }, port, 'swd');
  args.push(
    '-c', 'source [find target/swj-dp.tcl]',
    '-c', 'swj_newdap mcuprobe cpu -irlen 4 -ircapture 0x1 -irmask 0xf',
    '-c', 'dap create mcuprobe.dap -chain-position mcuprobe.cpu',
    '-c', 'target create mcuprobe.cpu cortex_m -endian little -dap mcuprobe.dap',
  );
  return args;
}

export class TclRpc {
  constructor(port, host = '127.0.0.1') {
    this.port = port;
    this.host = host;
  }

  request(command, { timeoutMs = 5000 } = {}) {
    return new Promise((resolve, reject) => {
      let settled = false;
      let buffer = Buffer.alloc(0);
      const socket = net.createConnection({ host: this.host, port: this.port });
      const finish = (error, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        socket.destroy();
        if (error) reject(error);
        else resolve(value);
      };
      const timer = setTimeout(() => {
        finish(new StudioError('OPENOCD_RPC_TIMEOUT', 'OpenOCD 命令等待超时。', { status: 504 }));
      }, timeoutMs);
      socket.once('connect', () => {
        socket.write(`${command}\u001a`, 'utf8');
      });
      socket.on('data', (chunk) => {
        buffer = Buffer.concat([buffer, chunk]);
        const at = buffer.indexOf(RPC_DELIMITER);
        if (at >= 0) finish(null, buffer.subarray(0, at).toString('utf8'));
      });
      socket.once('error', (error) => {
        finish(new StudioError('OPENOCD_RPC_FAILED', `无法通过本地 Tcl 端口联系 OpenOCD：${error.message}`, {
          status: 502,
          details: { cause: error.code ?? error.message },
        }));
      });
      socket.once('close', () => {
        if (!settled) {
          finish(new StudioError('OPENOCD_RPC_CLOSED', 'OpenOCD 在返回结果前关闭了 Tcl 连接。', { status: 502 }));
        }
      });
    });
  }

  /** Run a Tcl script and turn OpenOCD/Jim errors into one explicit envelope. */
  async checked(script, { timeoutMs = 5000 } = {}) {
    const wrapped = [
      `set __mcu_code [catch { ${script} } __mcu_result]`,
      `if {$__mcu_code} { return "${CHECK_ERR}$__mcu_result" }`,
      `return "${CHECK_OK}$__mcu_result"`,
    ].join('; ');
    const reply = await this.request(wrapped, { timeoutMs });
    if (reply.startsWith(CHECK_OK)) return reply.slice(CHECK_OK.length);
    if (reply.startsWith(CHECK_ERR)) {
      throw new StudioError('OPENOCD_COMMAND_FAILED', `OpenOCD 拒绝了命令：${reply.slice(CHECK_ERR.length).trim()}`, {
        status: 422,
      });
    }
    throw new StudioError('OPENOCD_RPC_PROTOCOL', 'OpenOCD 返回了无法识别的 Tcl 应答。', {
      status: 502,
      details: { reply: stripAnsi(reply).slice(0, 500) },
    });
  }
}

function classifyStartupFailure(text) {
  const lower = stripAnsi(text).toLowerCase();
  const recent = stripAnsi(text).trim().split(/\r?\n/).filter(Boolean).slice(-16);
  const make = (code, message, status = 422) =>
    new StudioError(code, message, { status, details: { recentLog: recent } });
  if (/could not bind|address already in use|failed to bind/.test(lower)) {
    return make('OPENOCD_PORT_CONFLICT', 'OpenOCD 无法绑定本地调试端口，可能被其他程序占用。');
  }
  if (/unable to find a matching cmsis[-_ ]?dap|no cmsis[-_ ]?dap|no debug adapter found|unable to open.*hid|open failed.*0x/.test(lower)) {
    if (/failed to open|open failed|permission|access is denied|busy|in use|libusb.*error/.test(lower)) {
      return make('OPENOCD_PROBE_BUSY', '找到了 CMSIS-DAP，但无法打开它；它可能被其他调试器或插件占用。请先释放探针后重试。');
    }
    return make('OPENOCD_PROBE_NOT_FOUND', '没有找到可用的 DAPLink / CMSIS-DAP 探针。请检查 USB 线、供电和驱动，或填写正确的序列号。');
  }
  if (/failed to open usb device|could not initialize the libusb|libusb.*(access|denied)|permission denied|access is denied|device busy|resource busy|interface.*in use/.test(lower)) {
    return make('OPENOCD_PROBE_BUSY', 'CMSIS-DAP 探针无法打开，可能被其他调试器或插件占用。请先释放探针后重试。');
  }
  if (/transport.*not supported|transport.*not valid|selected transport.*not supported|wrong transport/.test(lower)) {
    return make('OPENOCD_TRANSPORT_FAILED', '当前探针或目标脚本不支持所选传输方式。请尝试 SWD 或核对目标脚本。');
  }
  if (/error connecting dp|init mode failed|target not examined|examination fail|jtag scan chain interrogation failed|unable to connect to target|could not find mem-ap|swd dpidr 0x00000000|dp read.*0x0/.test(lower)) {
    return make('OPENOCD_TARGET_FAILED', '探针已启动，但无法连接目标芯片。请检查供电、SWD/JTAG 接线、复位脚、目标脚本和适配器速度。');
  }
  if (/couldn't open|could not open|unable to open/.test(lower) && /target|cfg/.test(lower)) {
    return make('OPENOCD_TARGET_CONFIG_FAILED', 'OpenOCD 无法加载所选目标脚本。');
  }
  const last = recent.at(-1) ?? 'OpenOCD 未给出原因';
  return make('OPENOCD_INIT_FAILED', `OpenOCD 初始化失败：${last}`);
}

export class OpenOcdAdapter {
  constructor(options) {
    this.options = options;
    this.port = null;
    this.child = null;
    this.rpc = null;
    this.ready = false;
    this.exited = false;
    this.closing = false;
    this.spawnError = null;
    this.recentLines = [];
    this.partial = '';
    this.exitPromise = null;
    this.resolveExit = null;
    this.targetName = '';
    this.effectiveSpeedKHz = null;
    this.evidence = OpenOcdAdapter.emptyEvidence();
    this._spawn = options.spawnImpl ?? spawn;
    this._allocatePort = options.allocatePortImpl ?? allocateLoopbackPort;
  }

  static emptyEvidence() {
    return {
      programmingStarted: false,
      programmingFinished: false,
      verifyStarted: false,
      verifiedOk: false,
      verificationFailed: false,
    };
  }

  resetEvidence() {
    this.evidence = OpenOcdAdapter.emptyEvidence();
  }

  _consumeLine(raw) {
    const line = stripAnsi(raw).replace(/\r$/, '').trimEnd();
    if (!line) return;
    this.recentLines.push(line.slice(0, 2000));
    if (this.recentLines.length > MAX_LOG_LINES) this.recentLines.splice(0, this.recentLines.length - MAX_LOG_LINES);
    if (/Programming Started/i.test(line)) this.evidence.programmingStarted = true;
    if (/Programming Finished/i.test(line)) this.evidence.programmingFinished = true;
    if (/Verify Started/i.test(line)) this.evidence.verifyStarted = true;
    if (/Verified OK/i.test(line)) this.evidence.verifiedOk = true;
    if (/Verification failed|Verify Failed|checksum mismatch|verify.*fail/i.test(line) && !/Verified OK/i.test(line)) {
      this.evidence.verificationFailed = true;
    }
    const speedMatch =
      line.match(/adapter speed:\s*(\d+)\s*kHz/i) ||
      line.match(/clock speed\s+(\d+)\s*kHz/i);
    if (speedMatch) {
      const khz = Number(speedMatch[1]);
      if (Number.isInteger(khz) && khz >= 100 && khz <= 100_000) this.effectiveSpeedKHz = khz;
    }
    try {
      this.options.onLog?.(line);
    } catch {
      // A log listener must never take down the probe process.
    }
  }

  _onStdout(chunk) {
    this.partial += chunk.toString('utf8');
    let at;
    while ((at = this.partial.indexOf('\n')) >= 0) {
      this._consumeLine(this.partial.slice(0, at));
      this.partial = this.partial.slice(at + 1);
    }
    if (this.partial.length > 16_000) {
      this._consumeLine(this.partial);
      this.partial = '';
    }
  }

  async start() {
    const { executable } = this.options;
    if (!executable) throw new StudioError('OPENOCD_NOT_FOUND', '没有可用的 OpenOCD 可执行文件。');
    this.port = await this._allocatePort();
    this.effectiveSpeedKHz = null;
    const args = this.options.genericProbe
      ? buildGenericProbeArgs(this.options, this.port)
      : buildOpenOcdArgs(this.options, this.port);
    this.rpc = new TclRpc(this.port);
    try {
      this.child = this._spawn(executable, args, {
        windowsHide: true,
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (error) {
      throw new StudioError('OPENOCD_START_FAILED', `无法启动 OpenOCD：${asError(error).message}`);
    }
    this.exitPromise = new Promise((resolve) => {
      this.resolveExit = resolve;
    });
    this.child.stdout?.on('data', (chunk) => this._onStdout(chunk));
    this.child.stderr?.on('data', (chunk) => this._onStdout(chunk));
    this.child.once('error', (error) => {
      this.spawnError = asError(error);
      this.exited = true;
      this.resolveExit?.({ code: null, signal: null, error: this.spawnError });
      this.options.onExit?.({ expected: this.closing, error: this.spawnError });
    });
    this.child.once('exit', (code, signal) => {
      this.exited = true;
      if (this.partial) {
        this._consumeLine(this.partial);
        this.partial = '';
      }
      this.resolveExit?.({ code, signal, error: this.spawnError });
      this.options.onExit?.({ expected: this.closing, code, signal });
    });

    const timeoutMs = this.options.startupTimeoutMs ?? 20_000;
    const deadline = Date.now() + timeoutMs;
    let connected = false;
    while (Date.now() < deadline) {
      if (this.exited) {
        this.closing = true;
        throw classifyStartupFailure(`${this.spawnError?.message ?? ''}\n${this.recentLines.join('\n')}`);
      }
      try {
        const probe = await this.rpc.request('expr {1+1}', { timeoutMs: 500 });
        if (String(probe).trim() === '2') {
          connected = true;
          break;
        }
      } catch {
        await sleep(120);
      }
    }
    if (!connected) {
      await this.forceClose();
      throw new StudioError('OPENOCD_START_TIMEOUT', `OpenOCD 在 ${Math.round(timeoutMs / 1000)} 秒内没有开放本地 Tcl 端点。`, {
        status: 504,
      });
    }
    try {
      await this.rpc.checked('init', { timeoutMs });
    } catch (error) {
      const text = `${asError(error).message}\n${this.recentLines.join('\n')}`;
      await this.forceClose();
      const classified = classifyStartupFailure(text);
      // An init error returned through Tcl is still a target failure even when
      // OpenOCD's log wording didn't match one of the common patterns.
      if (classified.code === 'OPENOCD_INIT_FAILED') {
        throw new StudioError('OPENOCD_TARGET_FAILED', `目标初始化失败：${asError(error).message}`, {
          status: 422,
          details: { recentLog: classified.details?.recentLog ?? [] },
        });
      }
      throw classified;
    }
    try {
      this.targetName = (await this.rpc.checked('target current', { timeoutMs: 3000 })).trim();
    } catch (error) {
      await this.forceClose();
      const classified = classifyStartupFailure(`${asError(error).message}\n${this.recentLines.join('\n')}`);
      throw classified.code === 'OPENOCD_INIT_FAILED'
        ? new StudioError('OPENOCD_TARGET_FAILED', 'OpenOCD 没有发现可调试目标。请核对目标脚本与接线。', {
            status: 422,
            details: { recentLog: recentTail(this.recentLines) },
          })
        : classified;
    }
    // After init OpenOCD can report a freshly attached Cortex-M as "unknown"
    // until it is polled. Halting once gives a deterministic connected state
    // (and makes registers readable). The service resumes on normal disconnect
    // when requested; no flash or memory content is changed here.
    try {
      await this.rpc.checked('halt', { timeoutMs: 8000 });
    } catch (error) {
      const classified = classifyStartupFailure(`${asError(error).message}\n${this.recentLines.join('\n')}`);
      await this.forceClose();
      throw new StudioError('OPENOCD_TARGET_FAILED', `无法暂停目标内核以建立调试连接：${asError(error).message}`, {
        status: 422,
        details: classified.details,
      });
    }
    this.ready = true;
  }

  _ensureReady() {
    if (!this.ready || this.exited || !this.rpc) {
      throw new StudioError('NOT_CONNECTED', 'OpenOCD 连接已经断开，请重新连接。', { status: 409 });
    }
  }

  async checked(script, options) {
    this._ensureReady();
    try {
      return await this.rpc.checked(script, options);
    } catch (error) {
      if (error instanceof StudioError && ['OPENOCD_RPC_FAILED', 'OPENOCD_RPC_CLOSED', 'OPENOCD_RPC_TIMEOUT'].includes(error.code)) {
        throw new StudioError('OPENOCD_LOST', `OpenOCD 连接中断：${error.message}`, {
          status: 502,
          details: error.details,
          cause: error,
        });
      }
      throw error;
    }
  }

  async targetState() {
    const reply = await this.checked(`${this.targetName} curstate`, { timeoutMs: 3000 });
    const state = reply.trim().toLowerCase();
    return state === 'halted' || state === 'running' ? state : 'unknown';
  }

  async readRegisters() {
    const catalogue = await this.checked('capture {reg}', { timeoutMs: 5000 });
    const specs = parseRegisterSpecs(catalogue).filter(
      (spec) => !/^dwt_/i.test(spec.name) && spec.bits > 0 && spec.bits <= 64,
    );
    if (specs.length === 0) return [];
    const names = specs.map((spec) => spec.name);
    const script = `set __out ""; foreach __n {${names.join(' ')}} { if {[catch {reg $__n} __v]} { set __v "ERR:$__v" }; append __out "$__v\\n" }; set __out`;
    const text = await this.checked(script, { timeoutMs: 8000 });
    return parseRegisters(text);
  }

  async readFlashBanks() {
    let value;
    try {
      value = await this.checked('flash list', { timeoutMs: 6000 });
    } catch (error) {
      // No flash configured for this target is a capability, not a broken link.
      if (/no flash|no flash banks|invalid command name .flash./i.test(asError(error).message)) return [];
      throw error;
    }
    const banks = parseFlashList(value);
    for (const bank of banks) {
      try {
        const info = await this.checked(`capture {flash info ${bank.index} sectors}`, { timeoutMs: 10_000 });
        const parsed = parseFlashSectors(info);
        // OpenOCD's sector table uses offsets relative to the bank base. A few
        // older layouts print absolute addresses; accept those unchanged.
        bank.sectors = parsed.map((sector) => ({
          ...sector,
          start: sector.start < bank.base ? bank.base + sector.start : sector.start,
        }));
        bank.sectorsKnown = bank.sectors.length > 0;
        if (bank.sectors.length > 0) {
          const last = bank.sectors.at(-1);
          if (bank.size === 0) {
            // Some drivers fill total size only after probing sectors.
            bank.size = bank.sectors.reduce((sum, sector) => sum + sector.size, 0);
          }
          if (last.start + last.size > bank.base + bank.size) {
            // Never present geometry that contradicts the reported bank range.
            bank.sectors = [];
            bank.sectorsKnown = false;
          }
        } else if (bank.size === 0) {
          bank.sectorsKnown = false;
        }
      } catch {
        bank.sectors = [];
        bank.sectorsKnown = false;
      }
    }
    if (banks.some((bank) => bank.size === 0 && bank.sectors.length === 0)) {
      try {
        const refreshed = parseFlashList(await this.checked('flash list', { timeoutMs: 6000 }));
        for (const bank of banks) {
          const fresh = refreshed.find((candidate) => candidate.index === bank.index);
          if (fresh && fresh.size > 0) bank.size = fresh.size;
        }
      } catch {
        // Keep whatever geometry was read first.
      }
    }
    return banks;
  }

  async readTargetSnapshot() {
    const state = await this.targetState();
    let registers = [];
    if (state === 'halted') {
      try {
        registers = await this.readRegisters();
      } catch {
        registers = [];
      }
    }
    return { state, registers };
  }

  async halt() {
    await this.checked('halt', { timeoutMs: 5000 });
  }

  async resume() {
    await this.checked('resume', { timeoutMs: 5000 });
  }

  async step() {
    await this.checked('step', { timeoutMs: 8000 });
  }

  async resetRun() {
    await this.checked('reset run', { timeoutMs: 8000 });
  }

  async resetHalt() {
    await this.checked('reset halt', { timeoutMs: 8000 });
  }

  async readMemory(address, length) {
    const chunks = [];
    const chunkSize = 2048;
    for (let offset = 0; offset < length; offset += chunkSize) {
      const count = Math.min(chunkSize, length - offset);
      const reply = await this.checked(`read_memory 0x${(address + offset).toString(16)} 8 ${count}`, {
        timeoutMs: 20_000,
      });
      const values = parseTclList(reply);
      if (values.length !== count) {
        throw new StudioError('OPENOCD_BAD_RESPONSE', `OpenOCD 返回的内存数据长度不符（期望 ${count} 字节，收到 ${values.length} 个值）。`, {
          status: 502,
        });
      }
      const chunk = Buffer.alloc(count);
      for (let i = 0; i < count; i += 1) {
        let n = parseTclNumber(values[i]);
        if (!Number.isFinite(n) || n < 0 || n > 255) {
          // Some builds wrap each value in another list or use 0x.. strings.
          const inner = parseTclList(values[i]);
          n = inner.length === 1 ? parseTclNumber(inner[0]) : NaN;
        }
        if (!Number.isFinite(n) || n < 0 || n > 255) {
          throw new StudioError('OPENOCD_BAD_RESPONSE', 'OpenOCD 返回了无法解析的内存字节。', { status: 502 });
        }
        chunk[i] = n;
      }
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }

  async writeMemory(address, bytes) {
    const chunkSize = 1024;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      const chunk = bytes.subarray(offset, offset + chunkSize);
      const data = Array.from(chunk).join(' ');
      await this.checked(`write_memory 0x${(address + offset).toString(16)} 8 {${data}}`, { timeoutMs: 20_000 });
    }
  }

  async eraseSectors(bank, sectors) {
    const sorted = [...new Set(sectors)].sort((a, b) => a - b);
    let start = -1;
    let prev = -1;
    for (const index of sorted) {
      if (start < 0) {
        start = index;
        prev = index;
      } else if (index === prev + 1) {
        prev = index;
      } else {
        await this.checked(`flash erase_sector ${bank} ${start} ${prev}`, { timeoutMs: 600_000 });
        start = index;
        prev = index;
      }
    }
    if (start >= 0) {
      await this.checked(`flash erase_sector ${bank} ${start} ${prev}`, { timeoutMs: 600_000 });
    }
  }

  async eraseBank(bank) {
    await this.checked(`flash erase_sector ${bank} 0 last`, { timeoutMs: 600_000 });
  }

  async programFile(filePath, { format, baseAddress }) {
    const quotedPath = tclBraced(normalizePathForTcl(filePath));
    const isBin = format === 'bin';
    const offsetPart = isBin ? ` 0x${Number(baseAddress).toString(16)}` : '';
    return this.checked(`program ${quotedPath}${offsetPart} verify`, { timeoutMs: 600_000 });
  }

  async shutdown() {
    if (!this.child) return;
    this.closing = true;
    if (this.ready && !this.exited && this.rpc) {
      try {
        await this.rpc.request('shutdown', { timeoutMs: 1000 });
      } catch {
        // Some OpenOCD builds close the Tcl socket before writing a reply.
      }
    }
    const stopped = await this._waitForExit(1800);
    if (!stopped) await this._kill();
    await this._waitForExit(1000);
    this.ready = false;
  }

  async forceClose() {
    this.closing = true;
    this.ready = false;
    if (this.child && !this.exited) await this._kill();
    await this._waitForExit(1500);
  }

  async _waitForExit(ms) {
    if (!this.child || this.exited) return true;
    return Promise.race([this.exitPromise.then(() => true), delay(ms).then(() => false)]);
  }

  _kill() {
    const child = this.child;
    if (!child || this.exited) return Promise.resolve();
    return new Promise((resolve) => {
      try {
        child.kill();
      } catch {
        // Fall through to taskkill below on Windows.
      }
      if (process.platform === 'win32' && child.pid) {
        const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
          windowsHide: true,
          stdio: 'ignore',
        });
        killer.once('error', () => resolve());
        killer.once('exit', () => resolve());
      } else {
        resolve();
      }
    });
  }
}

/**
 * Attach with a family-neutral Cortex-M SWD target script, read the CPUID and
 * (when present) STM32 DBGMCU_IDCODE, then release the probe again. This is a
 * read-only identification step: no family target script is loaded and no
 * flash operation or reset event is involved.
 */
export async function detectTargetViaOpenOcd(options) {
  const adapter = new OpenOcdAdapter({
    ...options,
    genericProbe: true,
    transport: 'swd',
    onLog: undefined,
    onExit: undefined,
  });
  try {
    await adapter.start();
    let cpuid;
    try {
      const bytes = await adapter.readMemory(0xe000ed00, 4);
      cpuid = bytes.readUInt32LE(0);
    } catch (error) {
      throw new StudioError(
        'TARGET_AUTODETECT_FAILED',
        `已连接探针，但无法读取 Cortex-M CPUID：${asError(error).message}`,
        { status: 422 },
      );
    }
    let idcode = null;
    let flashSample = null;
    try {
      const bytes = await adapter.readMemory(0xe0042000, 4);
      const value = bytes.readUInt32LE(0);
      // An unpopulated/unmapped debug register often reads as all-ones or zero.
      if (value !== 0 && value !== 0xffffffff) idcode = value;
    } catch {
      // Non-STM32 targets or protected debug access may not expose DBGMCU here.
    }
    if (idcode !== null) {
      try {
        // A small read-only fingerprint lets later high-speed attempts prove
        // that both debug transfers and target-memory reads are still intact.
        flashSample = (await adapter.readMemory(0x08000000, AUTO_SPEED_SAMPLE_BYTES)).toString('base64');
      } catch {
        // Some parts hide flash behind a loader; CPUID/IDCODE still validate.
      }
    }
    return { cpuid, idcode, flashSample };
  } finally {
    try {
      if (adapter.ready && !adapter.exited) await adapter.resume();
    } catch {
      // Best effort: always release the probe below.
    }
    try {
      await adapter.shutdown();
    } catch {
      try {
        await adapter.forceClose();
      } catch {
        // The original detection error is more useful than cleanup noise.
      }
    }
  }
}

function recentTail(lines) {
  return lines.slice(-16);
}

export { StudioError };
