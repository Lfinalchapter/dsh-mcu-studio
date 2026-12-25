import { createHash, randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { discoverEnvironment, makeTargetPath, validSerial } from './environment.js';
import { StudioError, asError, publicError } from './errors.js';
import { MAX_IMAGE_BYTES, parseAddress, parseImage, publicImage } from './image.js';
import { MAX_ADAPTER_SPEED_KHZ, OpenOcdAdapter, detectTargetViaOpenOcd, stripAnsi } from './openocd.js';
import { identifyStm32Target } from './stm32-device-map.js';

const MAX_LOG_EVENTS = 2000;
const MAX_LOG_TEXT = 2400;
const MAX_READ_BYTES = 64 * 1024;
const MAX_WRITE_BYTES = 4096;
const MAX_PLAN_BYTES = 4096;
// Speed is a first-class goal. The ceiling is configurable (default 50 MHz);
// below it we walk down a dense ladder only as far as the probe requires.
const AUTO_SPEED_CANDIDATE_LADDER = Object.freeze([50000, 40000, 30000, 25000, 20000, 16000, 12000, 10000, 8000, 6000, 5000, 4000, 3000, 2000, 1500, 1000, 500, 250, 100]);
const AUTO_SPEED_SAMPLE_ADDRESS = 0x08000000;
const SPEED_RETRY_CODES = new Set([
  'OPENOCD_TARGET_FAILED',
  'OPENOCD_INIT_FAILED',
  'OPENOCD_TRANSPORT_FAILED',
  'OPENOCD_START_TIMEOUT',
  'OPENOCD_RPC_TIMEOUT',
  'OPENOCD_LOST',
  'OPENOCD_COMMAND_FAILED',
  'OPENOCD_BAD_RESPONSE',
  'SPEED_VALIDATION_FAILED',
]);

function autoSpeedCandidates(maxKHz) {
  const ladder = AUTO_SPEED_CANDIDATE_LADDER.filter((speed) => speed <= maxKHz);
  if (Number.isInteger(maxKHz) && maxKHz >= 100 && !ladder.includes(maxKHz)) ladder.unshift(maxKHz);
  return [...new Set(ladder)].sort((a, b) => b - a);
}

const DEFAULT_CONFIG = {
  openocdPath: '',
  adapterSpeedKHz: 0, // 0 = negotiate automatically from maxAdapterSpeedKHz downwards
  maxAdapterSpeedKHz: 50000,
  idleReleaseSeconds: 300,
  operationTimeoutSeconds: 600,
  startupTimeoutMs: 20_000,
  imageTtlSeconds: 600,
  planTtlSeconds: 120,
};

function clampInteger(value, fallback, min, max) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}

function normalizeConfig(config = {}) {
  const maxAdapterSpeedKHz = clampInteger(
    config.maxAdapterSpeedKHz,
    DEFAULT_CONFIG.maxAdapterSpeedKHz,
    100,
    MAX_ADAPTER_SPEED_KHZ,
  );
  return {
    openocdPath: typeof config.openocdPath === 'string' ? config.openocdPath.trim() : '',
    adapterSpeedKHz: clampInteger(config.adapterSpeedKHz, DEFAULT_CONFIG.adapterSpeedKHz, 0, maxAdapterSpeedKHz),
    maxAdapterSpeedKHz,
    idleReleaseSeconds: clampInteger(config.idleReleaseSeconds, DEFAULT_CONFIG.idleReleaseSeconds, 0, 86_400),
    operationTimeoutSeconds: clampInteger(config.operationTimeoutSeconds, DEFAULT_CONFIG.operationTimeoutSeconds, 5, 3600),
    startupTimeoutMs: clampInteger(config.startupTimeoutMs, DEFAULT_CONFIG.startupTimeoutMs, 1000, 120_000),
    imageTtlSeconds: clampInteger(config.imageTtlSeconds, DEFAULT_CONFIG.imageTtlSeconds, 30, 86_400),
    planTtlSeconds: clampInteger(config.planTtlSeconds, DEFAULT_CONFIG.planTtlSeconds, 5, 3600),
  };
}

function requireObject(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new StudioError('INVALID_REQUEST', '请求体必须是 JSON 对象。');
  }
  return body;
}

function validateLength(value, field, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new StudioError('INVALID_REQUEST', `${field}必须是 ${min}–${max} 之间的整数。`);
  }
  return value;
}

function normalizeId(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(value)) return null;
  return value;
}

function cleanOriginalName(name) {
  const base = path.basename(String(name ?? '').replaceAll('\\', '/'));
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 180);
  return cleaned || 'firmware';
}

function publicTarget(target) {
  if (!target) return null;
  return {
    name: target.name,
    state: target.state,
    registers: Array.isArray(target.registers) ? target.registers.map((r) => ({ ...r })) : [],
  };
}

function publicBanks(banks) {
  return (banks ?? []).map((bank) => ({
    index: bank.index,
    number: bank.number ?? bank.index,
    name: bank.name,
    driver: bank.driver,
    base: bank.base,
    size: bank.size,
    busWidth: bank.busWidth,
    chipWidth: bank.chipWidth,
    target: bank.target,
    sectors: (bank.sectors ?? []).map((sector) => ({ index: sector.index, start: sector.start, size: sector.size })),
    sectorsKnown: Boolean(bank.sectorsKnown),
  }));
}

function imageHash(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function summarizeHex(bytes, max = 48) {
  const hex = bytes.subarray(0, max).toString('hex').toUpperCase().replace(/(..)(?=.)/g, '$1 ');
  return bytes.length > max ? `${hex} …` : hex;
}

export class McuStudioService {
  constructor(options = {}) {
    this.config = normalizeConfig(options.config ?? {});
    this._discover = options.discoverEnvironmentImpl ?? discoverEnvironment;
    this._spawnAdapter = options.adapterFactory ?? ((adapterOptions) => new OpenOcdAdapter(adapterOptions));
    this._detectTarget = options.detectTargetImpl ?? detectTargetViaOpenOcd;
    this._tempRoot = options.tempRoot ?? os.tmpdir();
    this._now = options.now ?? (() => Date.now());
    this._newId = options.newId ?? (() => randomUUID());
    this._initialDiscovery = options.initialDiscovery !== false;
    this.revision = 1;
    this.nextSeq = 1;
    this.events = [];
    this.env = {
      ready: false,
      openocd: null,
      targets: [],
      probes: [],
      problems: [{ code: 'DISCOVERING', message: '正在检测 OpenOCD 与目标脚本…' }],
      warnings: [],
    };
    this.envChecked = false;
    this.envBusy = false;
    this.generation = 0;
    this.adapter = null;
    this.connection = null;
    this.info = {
      status: 'disconnected',
      probe: null,
      transport: 'swd',
      speedKHz: this.config.adapterSpeedKHz > 0 ? this.config.adapterSpeedKHz : null,
      speedMode: this.config.adapterSpeedKHz > 0 ? 'manual' : 'auto',
      targetConfig: null,
      target: null,
      flashBanks: [],
      lastError: null,
      connectedAt: null,
    };
    this.active = null;
    this.lastResult = null;
    this._activePromise = null;
    this._resolveActive = null;
    this._cancelReason = null;
    this._quickLock = false;
    this._idleTimer = null;
    this._disposed = false;
    this._images = new Map();
    this._plans = new Map();
    this._tempDirs = new Set();
    this._initPromise = null;
  }

  init() {
    if (!this._initPromise) {
      this._initPromise = this._initialDiscovery ? this.refreshEnvironment() : Promise.resolve();
    }
    return this._initPromise;
  }

  // ---------------------------------------------------------------- snapshot and events

  _bump() {
    this.revision += 1;
  }

  _emit(level, text, { source = 'host', opId = undefined } = {}) {
    const lines = String(text ?? '').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = stripAnsi(rawLine).replace(/\r$/, '').slice(0, MAX_LOG_TEXT);
      if (!line) continue;
      const event = {
        seq: this.nextSeq,
        time: this._now(),
        kind: 'log',
        level,
        source,
        text: line,
        ...(opId ? { opId } : {}),
      };
      this.nextSeq += 1;
      this.events.push(event);
    }
    while (this.events.length > MAX_LOG_EVENTS) this.events.splice(0, this.events.length - MAX_LOG_EVENTS);
    this._bump();
  }

  _eventsAfter(after) {
    const cursor = Number.isInteger(after) && after > 0 ? after : 0;
    if (cursor === 0) return this.events.map((event) => ({ ...event }));
    return this.events.filter((event) => event.seq > cursor).map((event) => ({ ...event }));
  }

  _environmentSnapshot() {
    return {
      ready: Boolean(this.env.ready),
      openocd: this.env.openocd ? { ...this.env.openocd } : null,
      targets: (this.env.targets ?? []).map((target) => ({ ...target })),
      probes: (this.env.probes ?? []).map((probe) => ({ ...probe })),
      problems: (this.env.problems ?? []).map((problem) => ({ ...problem })),
      warnings: (this.env.warnings ?? []).map((warning) => ({ ...warning })),
    };
  }

  snapshot() {
    const active = this.active
      ? {
          id: this.active.id,
          kind: this.active.kind,
          phase: this.active.phase,
          message: this.active.message,
          startedAt: this.active.startedAt,
          cancellable: this.active.cancellable,
          progress: this.active.progress ? { ...this.active.progress } : null,
        }
      : null;
    return {
      revision: this.revision,
      serverTime: this._now(),
      environment: this._environmentSnapshot(),
      connection: {
        status: this.info.status,
        generation: this.generation,
        probe: this.info.probe ? { ...this.info.probe } : null,
        transport: this.info.transport,
        speedKHz: this.info.speedKHz,
        speedMode: this.info.speedMode ?? (Number.isInteger(this.info.speedKHz) ? 'manual' : 'auto'),
        targetConfig: this.info.targetConfig,
        target: publicTarget(this.info.target),
        flashBanks: publicBanks(this.info.flashBanks),
        lastError: this.info.lastError ? { ...this.info.lastError } : null,
        connectedAt: this.info.connectedAt,
      },
      activeOperation: active,
      lastResult: this.lastResult ? JSON.parse(JSON.stringify(this.lastResult)) : null,
      limits: {
        maxImageBytes: MAX_IMAGE_BYTES,
        maxReadBytes: MAX_READ_BYTES,
        maxWriteBytes: MAX_WRITE_BYTES,
        maxAdapterSpeedKHz: this.config.maxAdapterSpeedKHz,
        idleReleaseSeconds: this.config.idleReleaseSeconds,
      },
      events: {
        lastSeq: this.nextSeq - 1,
        firstSeq: this.events[0]?.seq ?? null,
      },
    };
  }

  getState(after = 0) {
    this._touch();
    this._cleanupTransient();
    const state = this.snapshot();
    return { state, events: this._eventsAfter(after), lastSeq: state.events.lastSeq };
  }

  // ---------------------------------------------------------------- timers and cleanup

  _clearIdle() {
    if (this._idleTimer) {
      clearTimeout(this._idleTimer);
      this._idleTimer = null;
    }
  }

  _touch() {
    if (this._disposed) return;
    this._clearIdle();
    const ttl = this.config.idleReleaseSeconds;
    if (!this.connection || this._quickLock || ttl === 0) return;
    this._idleTimer = setTimeout(() => {
      this._idleTimer = null;
      if (this._disposed || !this.connection || this._quickLock) return;
      if (this.active) {
        this._touch();
        return;
      }
      this._emit('info', '工作台空闲超时，正在释放探针并恢复目标。');
      void this._idleDisconnect();
    }, ttl * 1000);
    this._idleTimer.unref?.();
  }

  async _idleDisconnect() {
    if (this.active || this._quickLock || !this.adapter) return;
    this._quickLock = true;
    try {
      await this._disconnectInternal({ resume: true, reason: 'idle' });
    } catch (error) {
      this._emit('warn', `空闲释放失败：${asError(error).message}`);
    } finally {
      this._quickLock = false;
    }
  }

  _cleanupTransient() {
    const now = this._now();
    for (const [id, image] of this._images) {
      if (now - image.createdAt > this.config.imageTtlSeconds * 1000) {
        this._images.delete(id);
        this._emit('info', `暂存的固件已过期并清理：${image.public.name}`);
      }
    }
    for (const [id, plan] of this._plans) {
      if (plan.consumed || now > plan.expiresAt) this._plans.delete(id);
    }
  }

  async dispose() {
    if (this._disposed) return;
    this._disposed = true;
    this._clearIdle();
    const adapter = this.adapter;
    this.adapter = null;
    this.connection = null;
    if (adapter) {
      try {
        if (!this.active && this.info.target?.state === 'halted') {
          try {
            await adapter.resume();
          } catch {
            // Still release the probe below.
          }
        }
        await adapter.shutdown();
      } catch {
        try {
          await adapter.forceClose();
        } catch {
          // Best effort on plugin unload.
        }
      }
    }
    for (const dir of this._tempDirs) {
      try {
        await rm(dir, { recursive: true, force: true });
      } catch {
        // Best effort on plugin unload.
      }
    }
    this._tempDirs.clear();
    this._images.clear();
    this._plans.clear();
  }

  // ---------------------------------------------------------------- errors and adapter lifecycle

  _toStudioError(error) {
    return error instanceof StudioError
      ? error
      : new StudioError('INTERNAL_ERROR', asError(error).message, { status: 500, cause: asError(error) });
  }

  _setConnectionError(error, { closeAdapter = true } = {}) {
    const err = this._toStudioError(error);
    const adapter = this.adapter;
    this.adapter = null;
    this.connection = null;
    this.generation += 1;
    this.info.status = 'error';
    this.info.lastError = publicError(err);
    if (this.info.target) this.info.target = { ...this.info.target, state: 'unknown', registers: [] };
    if (closeAdapter && adapter) {
      adapter.forceClose?.().catch?.(() => {});
    }
    this._bump();
  }

  _onOpenOcdLine(line) {
    const text = stripAnsi(line).trimEnd();
    if (!/^DEPRECATED!|^Warn\s*:\s*DEPRECATED:/i.test(text)) {
      const level = /\bError\s*:|\bERROR\b|^Error\b/.test(text)
        ? 'error'
        : /\bWarn\s*:/.test(text)
          ? 'warn'
          : 'info';
      this._emit(level, text, { source: 'openocd', opId: this.active?.id });
    }
    if (!this.active) return;
    let phase = null;
    if (/Erase Started|Erase Finished|erasing sector|erased .*sectors/i.test(text)) phase = 'erase';
    else if (/Programming Started|Writing |wrote \d+ bytes|Programming Finished/i.test(text)) phase = 'program';
    else if (/Verify Started|Verified OK|Verification failed|Verify Failed/i.test(text)) phase = 'verify';
    else if (/^(?:Info\s*:)?\s*reset\b|after reset/i.test(text) && this.active.phase === 'verify') phase = 'reset';
    if (phase && phase !== this.active.phase) {
      this.active.phase = phase;
      this.active.message =
        phase === 'erase'
          ? '擦除 Flash…'
          : phase === 'program'
            ? '写入 Flash…'
            : phase === 'verify'
              ? '回读校验…'
              : '复位目标…';
      this._bump();
    }
  }

  _onAdapterExit(adapter, { expected = false, error = null, code = null, signal = null } = {}) {
    if (expected || this._disposed || this.connection !== adapter) return;
    const detail = error?.message ?? (signal ? `signal ${signal}` : `code ${code ?? 'unknown'}`);
    this._emit('error', `OpenOCD 进程意外退出（${detail}）。目标状态未知，请重新连接。`, { source: 'openocd' });
    if (this.active) {
      // _runPlan owns the final error and cleanup while an operation is active.
      return;
    }
    const lost = new StudioError('OPENOCD_LOST', `OpenOCD 进程意外退出（${detail}）。请检查探针和工具路径后重新连接。`, {
      status: 502,
    });
    this._setConnectionError(lost, { closeAdapter: false });
  }

  _requireAdapter() {
    if (!this.adapter || !this.connection || this.info.status !== 'ready') {
      if (this.info.status === 'error' && this.info.lastError) {
        throw new StudioError('CONNECTION_ERROR', `当前连接不可用：${this.info.lastError.message}`, {
          status: 409,
          details: { lastError: this.info.lastError },
        });
      }
      throw new StudioError('NOT_CONNECTED', '尚未连接目标，请先选择探针和目标脚本并连接。', { status: 409 });
    }
    return this.adapter;
  }

  _assertNotBusy() {
    if (this.active) {
      throw new StudioError('BUSY', '已有硬件操作正在进行；请等待完成或先取消。', {
        status: 409,
        details: { opId: this.active.id, kind: this.active.kind },
      });
    }
    if (this._quickLock) {
      throw new StudioError('BUSY', '另一个硬件操作正在进行，请稍候。', { status: 409 });
    }
  }

  async _quick(fn) {
    if (this._disposed) throw new StudioError('DISPOSED', '插件正在卸载。', { status: 503 });
    this._touch();
    this._assertNotBusy();
    this._quickLock = true;
    try {
      return await fn();
    } finally {
      this._quickLock = false;
      this._touch();
    }
  }

  _quickFailure(error, { keepAdapter = true } = {}) {
    const err = this._toStudioError(error);
    const adapter = this.adapter;
    if (this.connection && adapter) {
      const dead = adapter.exited || adapter.ready === false || err.code === 'OPENOCD_LOST' || err.code === 'OPENOCD_RPC_CLOSED';
      if (!keepAdapter || dead) {
        this._setConnectionError(err);
      } else if (this.info.target) {
        this.info.target = { ...this.info.target, state: 'unknown', registers: [] };
        this._bump();
      }
    }
    this._emit('error', err.message, { source: 'host' });
    return err;
  }

  // ---------------------------------------------------------------- environment and connection

  async refreshEnvironment() {
    if (this.active || this._quickLock) throw new StudioError('BUSY', '硬件操作进行中，不能刷新环境。', { status: 409 });
    if (this.connection) throw new StudioError('ALREADY_CONNECTED', '请先断开目标，再刷新环境。', { status: 409 });
    if (this.envBusy) return this.snapshot();
    this.envBusy = true;
    this._bump();
    try {
      const env = await this._discover({ openocdPath: this.config.openocdPath });
      this.env = {
        ready: Boolean(env.ready),
        openocd: env.openocd ?? null,
        targets: env.targets ?? [],
        probes: env.probes ?? [],
        problems: env.problems ?? [],
        warnings: env.warnings ?? [],
      };
      this.envChecked = true;
      if (this.env.ready) {
        this._emit('info', `已找到 OpenOCD ${this.env.openocd.version}：${this.env.openocd.path}（${this.env.targets.length} 个 target 脚本）。`);
      } else {
        const first = this.env.problems[0];
        this._emit('error', first?.message ?? 'OpenOCD 环境未就绪。');
      }
    } catch (error) {
      this.env = {
        ready: false,
        openocd: null,
        targets: [],
        probes: [],
        problems: [{ code: 'DISCOVERY_FAILED', message: `环境探测失败：${asError(error).message}` }],
        warnings: [],
      };
      this.envChecked = true;
      this._emit('error', this.env.problems[0].message);
    } finally {
      this.envBusy = false;
      this._bump();
    }
    return this.snapshot();
  }

  _interfaceOptions({ serial, transport, speedKHz }) {
    const env = this.env;
    return {
      executable: env.openocd.path,
      scriptsDir: env.openocd.scriptsDir,
      transport,
      speedKHz,
      serial,
      startupTimeoutMs: this.config.startupTimeoutMs,
    };
  }

  _adapterOptions({ serial, transport, speedKHz, targetConfig }) {
    return {
      ...this._interfaceOptions({ serial, transport, speedKHz }),
      targetFile: makeTargetPath(targetConfig),
    };
  }

  _autoTargetError(reading, identified) {
    const cpuText = reading?.cpuid === undefined ? '未知 CPUID' : `CPUID 0x${Number(reading.cpuid).toString(16)}`;
    const idText = Number.isInteger(reading?.idcode) ? `DBGMCU IDCODE 0x${reading.idcode.toString(16)}` : '无 DBGMCU IDCODE';
    const details = { reading, identified };
    if (identified.reason === 'NOT_ARM_CORTEX_M' || identified.reason === 'NO_DEBUG_ID') {
      return new StudioError(
        'TARGET_AUTODETECT_UNSUPPORTED',
        `自动识别目前只覆盖 ARM Cortex-M 上的 STM32 目标（${cpuText}）；请手动选择 OpenOCD target 脚本。`,
        { status: 422, details },
      );
    }
    if (identified.reason === 'UNKNOWN_STM32_DEVICE') {
      return new StudioError(
        'TARGET_AUTODETECT_UNSUPPORTED',
        `已连接 ${identified.cpu?.name || 'Cortex-M'}，但未匹配到 STM32 型号（${cpuText}，${idText}）。非 STM32 或新型号请手动选择 target 脚本。`,
        { status: 422, details },
      );
    }
    if (identified.reason === 'NO_UNAMBIGUOUS_OPENOCD_TARGET') {
      return new StudioError(
        'TARGET_AUTODETECT_UNSUPPORTED',
        `检测到 ${identified.series} 系列（${cpuText}，DEV_ID 0x${Number(identified.devId).toString(16)}），但该系列在 OpenOCD 中有多个变体脚本，无法安全自动选择；请手动选择对应 target 脚本。`,
        { status: 422, details },
      );
    }
    if (identified.reason === 'SCRIPT_NOT_INSTALLED') {
      return new StudioError(
        'TARGET_AUTODETECT_UNSUPPORTED',
        `检测到 ${identified.series} 系列，但本机 OpenOCD 中找不到建议的 target/${identified.intendedTargetId}.cfg；请手动选择其它 target 脚本。`,
        { status: 422, details },
      );
    }
    return new StudioError('TARGET_AUTODETECT_UNSUPPORTED', '自动识别没有得到可用的目标映射；请手动选择 target 脚本。', {
      status: 422,
      details,
    });
  }

  async _validateSpeedCandidate(adapter, expectedReading) {
    if (!expectedReading || !Number.isInteger(expectedReading.cpuid)) return;
    const readWord = async (address) => (await adapter.readMemory(address, 4)).readUInt32LE(0);
    for (let i = 0; i < 2; i += 1) {
      const cpuid = await readWord(0xe000ed00);
      if (cpuid !== expectedReading.cpuid) {
        throw new StudioError(
          'SPEED_VALIDATION_FAILED',
          `CPUID 回读不一致（期望 0x${expectedReading.cpuid.toString(16)}，读到 0x${cpuid.toString(16)}）。`,
          { status: 422 },
        );
      }
    }
    if (!Number.isInteger(expectedReading.idcode)) return;
    const idcode = await readWord(0xe0042000);
    if (idcode !== expectedReading.idcode) {
      throw new StudioError(
        'SPEED_VALIDATION_FAILED',
        `DBGMCU IDCODE 回读不一致（期望 0x${expectedReading.idcode.toString(16)}，读到 0x${idcode.toString(16)}）。`,
        { status: 422 },
      );
    }
    if (typeof expectedReading.flashSample === 'string' && expectedReading.flashSample.length > 0) {
      const expectedSample = Buffer.from(expectedReading.flashSample, 'base64');
      for (let i = 0; i < 2; i += 1) {
        const sample = await adapter.readMemory(AUTO_SPEED_SAMPLE_ADDRESS, expectedSample.length);
        if (!sample.equals(expectedSample)) {
          throw new StudioError('SPEED_VALIDATION_FAILED', 'Flash 指纹回读与 1000 kHz 基准不一致。', { status: 422 });
        }
      }
    }
  }

  async connect(body = {}) {
    requireObject(body);
    this._touch();
    if (!this.envChecked) await this.init();
    return this._quick(async () => {
      if (this.connection || this.adapter) {
        throw new StudioError('ALREADY_CONNECTED', '已经连接了一个目标，请先断开。', { status: 409 });
      }
      if (!this.env.ready) {
        const problem = this.env.problems[0] ?? { code: 'OPENOCD_NOT_READY', message: 'OpenOCD 环境未就绪。' };
        throw new StudioError(problem.code ?? 'OPENOCD_NOT_READY', problem.message, { status: 422 });
      }
      const requestedTarget = body.targetConfig === undefined || body.targetConfig === null
        ? 'auto'
        : String(body.targetConfig).trim() || 'auto';
      const autoTarget = requestedTarget === 'auto';
      if (autoTarget) {
        if (body.transport !== undefined && String(body.transport) === 'jtag') {
          throw new StudioError('AUTO_TARGET_REQUIRES_SWD', '自动识别目标目前只支持 SWD；请改用 SWD，或手动选择目标脚本。', { status: 422 });
        }
      } else {
        const knownTarget = (this.env.targets ?? []).some((target) => target.id === requestedTarget);
        if (!knownTarget || !makeTargetPath(requestedTarget)) {
          throw new StudioError('TARGET_NOT_FOUND', '请选择本地 OpenOCD scripts/target 中存在的一个目标脚本，或使用自动识别。', { status: 422 });
        }
      }
      const transport = body.transport === undefined ? 'swd' : String(body.transport);
      if (!['swd', 'jtag'].includes(transport)) {
        throw new StudioError('INVALID_REQUEST', '传输方式只能是 swd 或 jtag。');
      }
      const rawSpeed = body.speedKHz;
      let speedKHz;
      if (rawSpeed === 'auto' || rawSpeed === null || rawSpeed === 0) {
        speedKHz = null;
      } else if (rawSpeed === undefined || rawSpeed === '') {
        speedKHz = this.config.adapterSpeedKHz > 0 ? this.config.adapterSpeedKHz : null;
      } else {
        const parsed = typeof rawSpeed === 'number' ? rawSpeed : /^\d+$/.test(String(rawSpeed).trim()) ? Number(rawSpeed) : -1;
        if (!Number.isInteger(parsed) || parsed < 100 || parsed > this.config.maxAdapterSpeedKHz) {
          throw new StudioError(
            'INVALID_REQUEST',
            `适配器速度必须是 100–${this.config.maxAdapterSpeedKHz} kHz 的整数，或使用 auto 自动选择。`,
          );
        }
        speedKHz = parsed;
      }
      let serial = body.serial === undefined || body.serial === null || body.serial === '' ? null : String(body.serial).trim();
      if (serial !== null && !validSerial(serial)) {
        throw new StudioError('INVALID_REQUEST', '探针序列号只能包含字母、数字、空格、点、下划线、冒号和连字符。');
      }
      const label = serial ?? '自动选择';
      this.info = {
        status: 'connecting',
        probe: { serial, label },
        transport,
        speedKHz,
        speedMode: speedKHz === null ? 'auto' : 'manual',
        targetConfig: requestedTarget,
        target: null,
        flashBanks: [],
        lastError: null,
        connectedAt: null,
      };
      this._bump();
      this._emit(
        'info',
        autoTarget
          ? `正在连接 ${label}，自动识别目标（SWD，${speedKHz === null ? '自动速度' : `${speedKHz} kHz`}）…`
          : `正在连接 ${label} → target/${requestedTarget}.cfg（${transport.toUpperCase()}，${speedKHz === null ? '自动速度' : `${speedKHz} kHz`}）…`,
      );

      let adapter;
      try {
        let targetConfig = requestedTarget;
        let expectedReading = null;
        if (autoTarget) {
          const reading = await this._detectTarget(this._interfaceOptions({ serial, transport, speedKHz: speedKHz ?? 1000 }));
          expectedReading = reading;
          const available = (this.env.targets ?? []).map((target) => target.id);
          const identified = identifyStm32Target(reading, available);
          if (!identified.supported || !identified.targetId) {
            throw this._autoTargetError(reading, identified);
          }
          targetConfig = identified.targetId;
          this.info.targetConfig = targetConfig;
          this._bump();
          this._emit(
            'info',
            `自动识别成功：${identified.series} · ${identified.cpu?.name || 'Cortex-M'} · DEV_ID 0x${Number(identified.devId).toString(16)} · IDCODE 0x${Number(identified.idcode).toString(16)} → target/${targetConfig}.cfg`,
          );
        }
        const interfaceOptions = this._interfaceOptions({ serial, transport, speedKHz });
        const targetFile = makeTargetPath(targetConfig);
        let effectiveSpeedKHz = speedKHz;
        if (speedKHz !== null) {
          adapter = this._spawnAdapter({
            ...interfaceOptions,
            targetFile,
            speedKHz,
            onLog: (line) => this._onOpenOcdLine(line),
            onExit: (event) => this._onAdapterExit(adapter, event),
          });
          await adapter.start();
          effectiveSpeedKHz = Number.isInteger(adapter.effectiveSpeedKHz) ? adapter.effectiveSpeedKHz : speedKHz;
        } else {
          let lastError = null;
          for (const candidateSpeed of autoSpeedCandidates(this.config.maxAdapterSpeedKHz)) {
            this._emit('info', `自动速度：尝试 ${candidateSpeed} kHz…`);
            let candidate = null;
            try {
              candidate = this._spawnAdapter({
                ...interfaceOptions,
                targetFile,
                speedKHz: candidateSpeed,
                startupTimeoutMs: Math.min(this.config.startupTimeoutMs, 5000),
                onLog: (line) => this._onOpenOcdLine(line),
                onExit: (event) => this._onAdapterExit(candidate, event),
              });
              await candidate.start();
              await this._validateSpeedCandidate(candidate, expectedReading);
              adapter = candidate;
              effectiveSpeedKHz = Number.isInteger(candidate.effectiveSpeedKHz) ? candidate.effectiveSpeedKHz : candidateSpeed;
              this._emit('info', `自动速度：${candidateSpeed} kHz 通过连接与只读完整性校验。`);
              break;
            } catch (error) {
              const err = this._toStudioError(error);
              lastError = err;
              if (candidate) {
                try {
                  await candidate.forceClose();
                } catch {
                  // Try the next lower candidate.
                }
              }
              if (!SPEED_RETRY_CODES.has(err.code)) throw err;
              this._emit('warn', `自动速度：${candidateSpeed} kHz 不可用（${err.message}），回退到更低速度…`);
            }
          }
          if (!adapter) {
            throw lastError ?? new StudioError('AUTO_SPEED_NEGOTIATION_FAILED', '没有可用的适配器速度。', { status: 422 });
          }
        }
        const targetSnapshot = await adapter.readTargetSnapshot();
        const banks = await adapter.readFlashBanks();
        this.adapter = adapter;
        this.connection = adapter;
        this.generation += 1;
        this.info = {
          status: 'ready',
          probe: { serial, label },
          transport,
          speedKHz: effectiveSpeedKHz,
          speedMode: speedKHz === null ? 'auto' : 'manual',
          targetConfig,
          target: { name: adapter.targetName, state: targetSnapshot.state, registers: targetSnapshot.registers ?? [] },
          flashBanks: banks ?? [],
          lastError: null,
          connectedAt: this._now(),
        };
        this._bump();
        this._emit(
          'info',
          `已连接 ${adapter.targetName}（${targetSnapshot.state === 'halted' ? '已暂停' : targetSnapshot.state === 'running' ? '运行中' : '状态未知'}），发现 ${this.info.flashBanks.length} 个 Flash 存储体、${this.info.target.registers.length} 个寄存器。`,
        );
        if (speedKHz === null) {
          this._emit(
            'info',
            effectiveSpeedKHz === null
              ? '适配器速度采用自动策略；OpenOCD 未在日志中报告最终时钟，使用目标脚本推荐值。'
              : `适配器速度：自动选择 ${effectiveSpeedKHz} kHz（最高通过稳定性校验的候选）。`,
          );
        }
        return this.snapshot();
      } catch (error) {
        if (adapter) {
          try {
            await adapter.forceClose();
          } catch {
            // Keep the classified connection error.
          }
        }
        this.adapter = null;
        this.connection = null;
        this.generation += 1;
        const err = this._toStudioError(error);
        this.info = {
          ...this.info,
          status: 'error',
          target: null,
          flashBanks: [],
          lastError: publicError(err),
        };
        this._bump();
        this._emit('error', `连接失败：${err.message}`, { source: 'host' });
        throw err;
      }
    });
  }

  async disconnect(body = {}) {
    requireObject(body);
    return this._quick(async () => {
      await this._disconnectInternal({ resume: body.resume !== false, reason: 'user' });
      return this.snapshot();
    });
  }

  async _disconnectInternal({ resume = true, reason = 'user' } = {}) {
    if (this.active) throw new StudioError('BUSY', '硬件操作进行中，请先取消操作。', { status: 409 });
    const adapter = this.adapter;
    if (!adapter) {
      this.info = {
        status: 'disconnected',
        probe: null,
        transport: 'swd',
        speedKHz: this.config.adapterSpeedKHz > 0 ? this.config.adapterSpeedKHz : null,
        speedMode: this.config.adapterSpeedKHz > 0 ? 'manual' : 'auto',
        targetConfig: null,
        target: null,
        flashBanks: [],
        lastError: null,
        connectedAt: null,
      };
      this._bump();
      return;
    }
    this.info.status = 'disconnecting';
    this._bump();
    if (resume && this.info.target?.state === 'halted') {
      try {
        await adapter.resume();
      } catch (error) {
        this._emit('warn', `断开前恢复运行失败：${asError(error).message}`);
      }
    }
    try {
      await adapter.shutdown();
    } catch {
      try {
        await adapter.forceClose();
      } catch {
        // Best effort; state is reset below.
      }
    }
    this.adapter = null;
    this.connection = null;
    this.generation += 1;
    this.info = {
      status: 'disconnected',
      probe: null,
      transport: 'swd',
      speedKHz: this.config.adapterSpeedKHz > 0 ? this.config.adapterSpeedKHz : null,
      speedMode: this.config.adapterSpeedKHz > 0 ? 'manual' : 'auto',
      targetConfig: null,
      target: null,
      flashBanks: [],
      lastError: null,
      connectedAt: null,
    };
    this._bump();
    this._emit('info', reason === 'idle' ? '已因空闲释放探针。' : resume ? '已断开并释放探针。' : '已断开，目标保持当前状态，探针已释放。');
  }

  // ---------------------------------------------------------------- images

  _publicRecord(record) {
    return { id: record.id, ...record.public };
  }

  _makeImageRecord(name, buffer, parsed, requiresBaseAddress) {
    const id = this._newId();
    const sha256 = parsed?.sha256 ?? imageHash(buffer);
    const pub = requiresBaseAddress
      ? {
          format: 'bin',
          name,
          size: buffer.length,
          sha256,
          totalBytes: buffer.length,
          segments: [],
          metadata: {},
          requiresBaseAddress: true,
        }
      : { ...publicImage(parsed), requiresBaseAddress: false };
    return {
      id,
      name,
      buffer,
      parsed,
      createdAt: this._now(),
      public: { ...pub, name, size: buffer.length, sha256 },
    };
  }

  uploadImage(body = {}) {
    requireObject(body);
    this._cleanupTransient();
    const name = cleanOriginalName(body.name);
    if (typeof body.base64 !== 'string' || body.base64.length === 0) {
      throw new StudioError('INVALID_REQUEST', '请提供固件内容的 base64 编码。');
    }
    let encoded = body.base64.trim();
    const comma = encoded.indexOf(',');
    if (encoded.startsWith('data:') && comma > 0) encoded = encoded.slice(comma + 1);
    encoded = encoded.replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(encoded) || encoded.length % 4 !== 0) {
      throw new StudioError('INVALID_REQUEST', '固件内容不是有效的 base64。');
    }
    const maxEncoded = Math.ceil(MAX_IMAGE_BYTES / 3) * 4;
    if (encoded.length > maxEncoded) {
      throw new StudioError('IMAGE_TOO_LARGE', `固件大于允许的 ${MAX_IMAGE_BYTES / 1024 / 1024} MiB。`, { status: 413 });
    }
    const buffer = Buffer.from(encoded, 'base64');
    if (buffer.length === 0) throw new StudioError('INVALID_IMAGE', '文件为空。', { status: 422 });
    if (buffer.length > MAX_IMAGE_BYTES) {
      throw new StudioError('IMAGE_TOO_LARGE', `固件大于允许的 ${MAX_IMAGE_BYTES / 1024 / 1024} MiB。`, { status: 413 });
    }
    let parsed = null;
    let requiresBaseAddress = false;
    try {
      parsed = parseImage(name, buffer, body.baseAddress === undefined ? {} : { baseAddress: body.baseAddress });
    } catch (error) {
      const err = this._toStudioError(error);
      if (err.code === 'BASE_ADDRESS_REQUIRED') requiresBaseAddress = true;
      else throw err;
    }
    const record = this._makeImageRecord(name, buffer, parsed, requiresBaseAddress);
    this._images.set(record.id, record);
    this._bump();
    this._emit(
      'info',
      requiresBaseAddress
        ? `已接收 ${name}（${buffer.length} 字节，BIN）；请填写加载基地址。`
        : `已解析 ${name}：${record.public.format.toUpperCase()}，${record.public.segments.length} 个加载段，共 ${record.public.totalBytes} 字节。`,
    );
    return this._publicRecord(record);
  }

  inspectImage(id, body = {}) {
    requireObject(body);
    this._cleanupTransient();
    const key = normalizeId(id);
    const record = key ? this._images.get(key) : undefined;
    if (!record) throw new StudioError('IMAGE_NOT_FOUND', '固件已过期或不存在，请重新选择。', { status: 404 });
    if (record.public.format === 'bin') {
      const parsed = parseImage(record.name, record.buffer, body.baseAddress === undefined ? {} : { baseAddress: body.baseAddress });
      record.parsed = parsed;
      record.public = {
        ...publicImage(parsed),
        name: record.name,
        size: record.buffer.length,
        sha256: record.public.sha256,
        requiresBaseAddress: false,
      };
      record.createdAt = this._now();
      this._bump();
      this._emit('info', `BIN 加载地址已设为 ${record.public.segments[0].address}，共 ${record.buffer.length} 字节。`);
    } else if (body.baseAddress !== undefined) {
      // The address is embedded in ELF/HEX. Do not silently re-target it.
      this._emit('info', `${record.name} 自带加载地址，已忽略单独的基地址参数。`);
    }
    return this._publicRecord(record);
  }

  removeImage(id) {
    const key = normalizeId(id);
    const record = key ? this._images.get(key) : undefined;
    if (!record) throw new StudioError('IMAGE_NOT_FOUND', '固件已过期或不存在。', { status: 404 });
    this._images.delete(key);
    this._bump();
    this._emit('info', `已移除暂存固件 ${record.name}。`);
    return { removed: true, id: key };
  }

  _getImage(id) {
    const key = normalizeId(id);
    const record = key ? this._images.get(key) : undefined;
    if (!record) throw new StudioError('IMAGE_NOT_FOUND', '固件已过期或不存在，请重新选择。', { status: 404 });
    return record;
  }

  // ---------------------------------------------------------------- plans

  _planBase(type, summary, details) {
    const now = this._now();
    return {
      id: this._newId(),
      type,
      summary,
      details,
      generation: this.generation,
      targetName: this.info.target?.name ?? '',
      createdAt: now,
      expiresAt: now + this.config.planTtlSeconds * 1000,
      consumed: false,
    };
  }

  _publicPlan(plan) {
    return { id: plan.id, type: plan.type, summary: plan.summary, details: plan.details, expiresAt: plan.expiresAt };
  }

  createPlan(body = {}) {
    requireObject(body);
    this._touch();
    if (this.active || this._quickLock) {
      throw new StudioError('BUSY', '另一个硬件操作正在进行；请等待完成或取消。', { status: 409 });
    }
    this._requireAdapter();
    this._cleanupTransient();
    const type = String(body.type ?? '');

    if (type === 'program') {
      const record = this._getImage(body.imageId);
      if (!record.parsed || record.public.requiresBaseAddress) {
        throw new StudioError('BASE_ADDRESS_REQUIRED', 'BIN 文件需要先填写加载基地址。', { status: 422 });
      }
      const banks = this.info.flashBanks ?? [];
      if (banks.length === 0) {
        throw new StudioError('NO_FLASH', 'OpenOCD 没有为目标报告可编程的 Flash 存储体，不能从这里烧录。', { status: 422 });
      }
      const segments = record.parsed.segments.map((segment) => ({
        address: segment.address,
        size: segment.size,
      }));
      const bankHits = new Set();
      for (const segment of segments) {
        const end = segment.address + segment.size - 1;
        const bank = banks.find((candidate) => segment.address >= candidate.base && end <= candidate.base + candidate.size - 1);
        if (!bank) {
          throw new StudioError(
            'OUT_OF_FLASH',
            `加载段 0x${segment.address.toString(16)}–0x${end.toString(16)} 不在已识别的 Flash 存储体内；可能是地址错误，或该段需要写入 RAM。`,
            { status: 422, details: { segment, banks: banks.map((b) => ({ index: b.index, base: b.base, size: b.size })) } },
          );
        }
        bankHits.add(bank.index);
      }
      const eraseMode = body.eraseMode === undefined ? 'auto' : body.eraseMode;
      if (!['auto', 'chip'].includes(eraseMode)) {
        throw new StudioError('INVALID_REQUEST', 'eraseMode 只能是 auto 或 chip。');
      }
      const resetAfter = body.resetAfter === undefined ? 'run' : body.resetAfter;
      if (!['run', 'halt', 'none'].includes(resetAfter)) {
        throw new StudioError('INVALID_REQUEST', 'resetAfter 只能是 run、halt 或 none。');
      }
      const bankIndices = [...bankHits].sort((a, b) => a - b);
      const affected = [];
      let sectorsKnown = true;
      for (const index of bankIndices) {
        const bank = banks.find((b) => b.index === index);
        if (!bank.sectorsKnown) {
          sectorsKnown = false;
          continue;
        }
        for (const sector of bank.sectors) {
          const sectorEnd = sector.start + sector.size - 1;
          if (segments.some((segment) => segment.address <= sectorEnd && segment.address + segment.size - 1 >= sector.start)) {
            affected.push({ bank: index, index: sector.index, start: sector.start, size: sector.size });
          }
        }
      }
      const resetLabel = resetAfter === 'run' ? '复位后运行' : resetAfter === 'halt' ? '复位后暂停' : '不自动复位';
      const eraseLabel = eraseMode === 'chip' ? '先全片擦除' : '按需擦除相关扇区';
      const summary = `将 ${record.name}（${record.parsed.totalBytes} 字节）写入 ${this.info.target?.name ?? '目标'}，${eraseLabel}，写入后校验，${resetLabel}`;
      const details = {
        imageId: record.id,
        imageName: record.name,
        imageSha256: record.parsed.sha256,
        format: record.parsed.format,
        segments,
        totalBytes: record.parsed.totalBytes,
        eraseMode,
        resetAfter,
        bankIndices: eraseMode === 'chip' ? banks.map((b) => b.index) : bankIndices,
        affectedSectors: affected,
        sectorsKnown,
      };
      const plan = this._planBase(type, summary, details);
      plan.imageId = record.id;
      plan.imageSha256 = record.parsed.sha256;
      plan.format = record.parsed.format;
      plan.baseAddress = record.parsed.metadata?.baseAddress ?? null;
      plan.resetAfter = resetAfter;
      plan.eraseMode = eraseMode;
      plan.bankIndices = details.bankIndices;
      this._plans.set(plan.id, plan);
      return this._publicPlan(plan);
    }

    if (type === 'erase-sectors') {
      const banks = this.info.flashBanks ?? [];
      const bank = banks.find((candidate) => candidate.index === body.bank);
      if (!bank) throw new StudioError('BANK_NOT_FOUND', '所选 Flash 存储体不存在。', { status: 422 });
      if (!bank.sectorsKnown) {
        throw new StudioError('SECTORS_UNKNOWN', '这个目标的扇区几何未能从 OpenOCD 读取，不能按扇区擦除；仍可选择全片擦除。', { status: 422 });
      }
      if (!Array.isArray(body.sectors) || body.sectors.length === 0) {
        throw new StudioError('INVALID_REQUEST', '请至少选择一个要擦除的扇区。');
      }
      const sectors = [...new Set(body.sectors)].sort((a, b) => a - b);
      if (!sectors.every((index) => Number.isInteger(index) && index >= 0 && index < bank.sectors.length)) {
        throw new StudioError('INVALID_REQUEST', '扇区编号超出该 Flash 存储体的范围。');
      }
      const ranges = sectors.map((index) => {
        const sector = bank.sectors[index];
        return { bank: bank.index, index, start: sector.start, size: sector.size };
      });
      const totalBytes = ranges.reduce((sum, range) => sum + range.size, 0);
      const summary = `擦除 Flash 存储体 ${bank.index} 的 ${sectors.length} 个扇区（共 ${totalBytes} 字节）`;
      const plan = this._planBase(type, summary, { bank: bank.index, sectors, ranges, totalBytes });
      plan.bank = bank.index;
      plan.sectors = sectors;
      this._plans.set(plan.id, plan);
      return this._publicPlan(plan);
    }

    if (type === 'erase-chip') {
      const banks = this.info.flashBanks ?? [];
      if (banks.length === 0) throw new StudioError('NO_FLASH', 'OpenOCD 没有为目标报告 Flash 存储体。', { status: 422 });
      let chosen;
      if (body.bank === undefined || body.bank === null) chosen = banks;
      else {
        const bank = banks.find((candidate) => candidate.index === body.bank);
        if (!bank) throw new StudioError('BANK_NOT_FOUND', '所选 Flash 存储体不存在。', { status: 422 });
        chosen = [bank];
      }
      const bankIndices = chosen.map((bank) => bank.index);
      const totalBytes = chosen.reduce((sum, bank) => sum + bank.size, 0);
      const summary = `全片擦除 Flash 存储体 ${bankIndices.join('、')}（共 ${totalBytes} 字节）`;
      const plan = this._planBase(type, summary, {
        bankIndices,
        banks: chosen.map((bank) => ({ index: bank.index, base: bank.base, size: bank.size, sectorsKnown: bank.sectorsKnown })),
        totalBytes,
      });
      plan.bankIndices = bankIndices;
      this._plans.set(plan.id, plan);
      return this._publicPlan(plan);
    }

    if (type === 'memory-write') {
      if (this.info.target?.state !== 'halted') {
        throw new StudioError('NOT_HALTED', '写入内存前必须先暂停内核。', { status: 422 });
      }
      const address = parseAddress(body.address, '内存地址');
      let bytes;
      if (typeof body.hex === 'string') {
        const hex = body.hex.replace(/[\s,:_-]+/g, '');
        if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length % 2 !== 0) {
          throw new StudioError('INVALID_REQUEST', '十六进制字节必须成对书写，例如 A0 00 01。');
        }
        bytes = [...Buffer.from(hex, 'hex')];
      } else {
        if (!Array.isArray(body.bytes)) throw new StudioError('INVALID_REQUEST', '请提供要写入的字节数组。');
        bytes = body.bytes;
      }
      if (bytes.length < 1 || bytes.length > MAX_WRITE_BYTES) {
        throw new StudioError('INVALID_REQUEST', `一次只能写入 1–${MAX_WRITE_BYTES} 字节。`);
      }
      if (!bytes.every((b) => Number.isInteger(b) && b >= 0 && b <= 255)) {
        throw new StudioError('INVALID_REQUEST', '写入内容必须是 0–255 的整数字节。');
      }
      if (address + bytes.length - 1 > 0xffffffff) throw new StudioError('INVALID_REQUEST', '写入范围超过 32 位地址空间。');
      const flash = (this.info.flashBanks ?? []).find(
        (bank) => address <= bank.base + bank.size - 1 && address + bytes.length - 1 >= bank.base,
      );
      if (flash) {
        throw new StudioError(
          'MEMORY_WRITE_FLASH',
          `0x${address.toString(16)} 落在 Flash 存储体 ${flash.index} 内。原始内存写入不能烧录 Flash，请使用「烧录」页。`,
          { status: 422, details: { bank: flash.index, flashBase: flash.base, flashSize: flash.size } },
        );
      }
      const buf = Buffer.from(bytes);
      const plan = this._planBase(
        type,
        `向地址 0x${address.toString(16)} 写入 ${bytes.length} 字节：${summarizeHex(buf)}${bytes.length > 48 ? '' : ''}`,
        {
          address,
          length: bytes.length,
          hex: buf.toString('hex').toUpperCase(),
          sha256: imageHash(buf),
          flashOverlap: false,
        },
      );
      plan.address = address;
      plan.bytes = [...bytes];
      this._plans.set(plan.id, plan);
      return this._publicPlan(plan);
    }

    throw new StudioError('INVALID_REQUEST', '未知的计划类型。支持 program、erase-sectors、erase-chip、memory-write。');
  }

  // ---------------------------------------------------------------- executable operations

  executePlan(planId) {
    this._touch();
    this._assertNotBusy();
    const adapter = this._requireAdapter();
    const key = normalizeId(planId);
    const plan = key ? this._plans.get(key) : undefined;
    if (!plan || plan.consumed) {
      throw new StudioError('PLAN_INVALID', '操作计划不存在、已经执行过或已过期；请重新生成并确认。', { status: 409 });
    }
    if (this._now() > plan.expiresAt) {
      this._plans.delete(plan.id);
      throw new StudioError('PLAN_EXPIRED', '操作计划已过期；请重新生成并确认。', { status: 409 });
    }
    if (plan.generation !== this.generation || plan.targetName !== this.info.target?.name) {
      this._plans.delete(plan.id);
      throw new StudioError('PLAN_INVALID', '目标或连接已经改变，旧计划作废。', { status: 409 });
    }
    if (plan.type === 'program') {
      const record = this._images.get(plan.imageId);
      if (!record || !record.parsed || record.parsed.sha256 !== plan.imageSha256) {
        throw new StudioError('PLAN_INVALID', '计划对应的固件已被移除或改变，请重新上传并生成计划。', { status: 409 });
      }
    }
    if (plan.type === 'memory-write' && this.info.target?.state !== 'halted') {
      throw new StudioError('NOT_HALTED', '目标已不在暂停状态，内存写入计划作废。', { status: 409 });
    }
    plan.consumed = true;
    this._plans.delete(plan.id);
    const opId = this._newId();
    this._activePromise = new Promise((resolve) => {
      this._resolveActive = resolve;
    });
    this.active = {
      id: opId,
      kind: plan.type,
      phase: 'preparing',
      message: '准备执行…',
      startedAt: this._now(),
      cancellable: true,
      progress: null,
    };
    this._cancelReason = null;
    this._clearIdle();
    this._bump();
    this._emit('info', `开始操作：${plan.summary}`, { source: 'operation', opId });
    queueMicrotask(() => {
      void this._runPlan(plan, opId, adapter);
    });
    return { accepted: true, opId };
  }

  waitForIdle() {
    return this._activePromise ?? Promise.resolve();
  }

  _setPhase(phase, message, progress = undefined) {
    if (!this.active) return;
    this.active.phase = phase;
    this.active.message = message;
    this.active.progress = progress === undefined ? null : progress;
    this._bump();
  }

  async _refreshTarget(adapter) {
    const snapshot = await adapter.readTargetSnapshot();
    this.info.target = {
      ...(this.info.target ?? { name: adapter.targetName }),
      name: adapter.targetName || this.info.target?.name || 'target',
      state: snapshot.state,
      registers: snapshot.registers ?? [],
    };
    this._bump();
    return snapshot;
  }

  async _tempImageFile(record, plan) {
    const extension = plan.format === 'elf' ? '.elf' : plan.format === 'hex' ? '.hex' : '.bin';
    const dir = await mkdtemp(path.join(this._tempRoot, 'dsh-mcu-'));
    this._tempDirs.add(dir);
    const safeBase = record.name.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 48) || 'firmware';
    const filePath = path.join(dir, `${safeBase}${extension}`);
    await writeFile(filePath, record.buffer, { mode: 0o600 });
    return { dir, filePath };
  }

  async _runPlan(plan, opId, adapter) {
    const startedAt = this._now();
    let tempDir = null;
    let timeoutHandle = null;
    let success = false;
    let resultDetails = {};
    try {
      timeoutHandle = setTimeout(() => {
        if (!this.active || this.active.id !== opId) return;
        this._cancelReason = 'timeout';
        this._emit('error', '硬件操作超过允许的时间，将终止 OpenOCD 并释放探针。', { source: 'operation', opId });
        void adapter.forceClose?.().catch?.(() => {});
      }, this.config.operationTimeoutSeconds * 1000);
      timeoutHandle.unref?.();

      if (plan.type === 'program') {
        const record = this.imagesForPlan(plan);
        this._setPhase('preparing', '暂停内核，准备写入…');
        const before = await adapter.targetState();
        if (before !== 'halted') await adapter.halt();
        if (this.info.target) this.info.target = { ...this.info.target, state: 'halted' };
        this._bump();

        if (plan.eraseMode === 'chip') {
          this._setPhase('erase', '全片擦除…');
          for (const bank of plan.bankIndices) {
            this._emit('info', `擦除整个 Flash 存储体 ${bank}…`, { source: 'operation', opId });
            await adapter.eraseBank(bank);
          }
        }

        const temp = await this._tempImageFile(record, plan);
        tempDir = temp.dir;
        adapter.resetEvidence?.();
        this._setPhase('program', '写入 Flash 并回读校验…');
        await adapter.programFile(temp.filePath, { format: plan.format, baseAddress: plan.baseAddress });
        const evidence = adapter.evidence ?? {};
        if (
          !evidence.programmingFinished ||
          !evidence.verifiedOk ||
          evidence.verificationFailed ||
          !evidence.programmingStarted
        ) {
          throw new StudioError(
            'VERIFICATION_UNCONFIRMED',
            'OpenOCD 命令已经返回，但没有同时出现 Programming Finished 和 Verified OK，不能判定烧录成功。请查看日志。',
            { status: 422, details: { evidence: { ...evidence } } },
          );
        }

        if (plan.resetAfter !== 'none') {
          this._setPhase('reset', plan.resetAfter === 'run' ? '复位并运行…' : '复位并暂停…');
          if (plan.resetAfter === 'run') await adapter.resetRun();
          else await adapter.resetHalt();
        }
        await this._refreshTarget(adapter);
        resultDetails = {
          image: {
            name: record.name,
            sha256: record.parsed.sha256,
            size: record.buffer.length,
            format: plan.format,
            totalBytes: record.parsed.totalBytes,
          },
          segments: plan.details.segments,
          eraseMode: plan.eraseMode,
          resetAfter: plan.resetAfter,
          verified: true,
          evidence: {
            programmingStarted: true,
            programmingFinished: true,
            verifyStarted: Boolean(evidence.verifyStarted),
            verifiedOk: true,
          },
          targetState: this.info.target?.state ?? 'unknown',
        };
      } else if (plan.type === 'erase-sectors') {
        this._setPhase('preparing', '暂停内核，准备擦除…');
        const before = await adapter.targetState();
        if (before !== 'halted') await adapter.halt();
        if (this.info.target) this.info.target = { ...this.info.target, state: 'halted' };
        this._bump();
        this._setPhase('erase', `擦除存储体 ${plan.bank} 的 ${plan.sectors.length} 个扇区…`);
        await adapter.eraseSectors(plan.bank, plan.sectors);
        if (before === 'running') {
          this._setPhase('reset', '恢复目标运行…');
          await adapter.resume();
        }
        await this._refreshTarget(adapter);
        resultDetails = {
          bank: plan.bank,
          sectors: [...plan.sectors],
          ranges: plan.details.ranges.map((range) => ({ ...range })),
          totalBytes: plan.details.totalBytes,
          targetState: this.info.target?.state ?? 'unknown',
        };
      } else if (plan.type === 'erase-chip') {
        this._setPhase('preparing', '暂停内核，准备全片擦除…');
        const before = await adapter.targetState();
        if (before !== 'halted') await adapter.halt();
        if (this.info.target) this.info.target = { ...this.info.target, state: 'halted' };
        this._bump();
        this._setPhase('erase', `全片擦除 Flash 存储体 ${plan.bankIndices.join('、')}…`);
        for (const bank of plan.bankIndices) await adapter.eraseBank(bank);
        if (before === 'running') {
          this._setPhase('reset', '恢复目标运行…');
          await adapter.resume();
        }
        await this._refreshTarget(adapter);
        resultDetails = {
          bankIndices: [...plan.bankIndices],
          totalBytes: plan.details.totalBytes,
          targetState: this.info.target?.state ?? 'unknown',
        };
      } else if (plan.type === 'memory-write') {
        if ((await adapter.targetState()) !== 'halted') {
          throw new StudioError('NOT_HALTED', '目标已不在暂停状态，已取消内存写入。', { status: 422 });
        }
        this._setPhase('write', `写入 0x${plan.address.toString(16)}…`, { done: 0, total: plan.bytes.length });
        const buffer = Buffer.from(plan.bytes);
        await adapter.writeMemory(plan.address, buffer);
        this._setPhase('verify', '回读已写入的字节…', { done: 0, total: plan.bytes.length });
        const readback = await adapter.readMemory(plan.address, plan.bytes.length);
        if (!readback.equals(buffer)) {
          throw new StudioError(
            'MEMORY_VERIFY_FAILED',
            `写入后回读不一致：0x${plan.address.toString(16)} 期望 ${summarizeHex(buffer)}，读到 ${summarizeHex(readback)}。`,
            { status: 422 },
          );
        }
        this._setPhase('verify', '写入并回读校验成功。', { done: plan.bytes.length, total: plan.bytes.length });
        await this._refreshTarget(adapter);
        resultDetails = {
          address: plan.address,
          length: plan.bytes.length,
          hex: plan.details.hex,
          sha256: plan.details.sha256,
          readbackVerified: true,
        };
      } else {
        throw new StudioError('UNSUPPORTED_ACTION', `未知操作类型：${plan.type}`);
      }

      success = true;
      if (this._cancelReason) throw new StudioError('OPERATION_CANCELLED', '操作被取消。', { status: 409 });
      const finishedAt = this._now();
      this.lastResult = {
        id: opId,
        kind: plan.type,
        ok: true,
        summary: this._successSummary(plan),
        startedAt,
        finishedAt,
        durationMs: finishedAt - startedAt,
        details: resultDetails,
      };
      this._emit('info', `${this.lastResult.summary}（${(this.lastResult.durationMs / 1000).toFixed(2)} 秒）`, {
        source: 'operation',
        opId,
      });
    } catch (error) {
      const raw = this._toStudioError(error);
      const reason = this._cancelReason;
      let finalError;
      if (reason === 'timeout') {
        finalError = new StudioError('OPERATION_TIMEOUT', `操作超过 ${this.config.operationTimeoutSeconds} 秒上限，已终止 OpenOCD；目标可能处于未完成状态，请重新连接。`, {
          status: 504,
        });
      } else if (reason === 'cancel') {
        finalError = new StudioError('OPERATION_CANCELLED', '操作已取消，OpenOCD 已终止；目标可能处于未完成状态，请重新连接并核对内容。', {
          status: 409,
        });
      } else {
        finalError = raw;
      }
      try {
        await adapter.forceClose?.();
      } catch {
        // The operation already failed; still invalidate the connection below.
      }
      if (this.adapter === adapter) {
        this.adapter = null;
        this.connection = null;
        this.generation += 1;
        this.info.status = 'error';
        this.info.lastError = publicError(finalError);
        if (this.info.target) this.info.target = { ...this.info.target, state: 'unknown', registers: [] };
      }
      const finishedAt = this._now();
      this.lastResult = {
        id: opId,
        kind: plan.type,
        ok: false,
        summary: this._failureSummary(plan),
        error: publicError(finalError),
        startedAt,
        finishedAt,
        durationMs: finishedAt - startedAt,
      };
      this._emit('error', `${this.lastResult.summary}：${finalError.message}`, { source: 'operation', opId });
      this._bump();
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
      if (tempDir) {
        this._tempDirs.delete(tempDir);
        await rm(tempDir, { recursive: true, force: true }).catch(() => {});
      }
      if (this.active?.id === opId) this.active = null;
      this._cancelReason = null;
      this._bump();
      const resolve = this._resolveActive;
      this._resolveActive = null;
      resolve?.(success);
      this._touch();
    }
  }

  imagesForPlan(plan) {
    const record = this._images.get(plan.imageId);
    if (!record || !record.parsed || record.parsed.sha256 !== plan.imageSha256) {
      throw new StudioError('PLAN_INVALID', '计划对应的固件已被移除或内容改变，请重新上传。', { status: 409 });
    }
    return record;
  }

  _successSummary(plan) {
    if (plan.type === 'program') return `烧录并校验成功：${plan.details.imageName}`;
    if (plan.type === 'erase-chip') return `全片擦除完成：存储体 ${plan.bankIndices.join('、')}`;
    if (plan.type === 'erase-sectors') return `扇区擦除完成：存储体 ${plan.bank}，${plan.sectors.length} 个扇区`;
    if (plan.type === 'memory-write') return `内存写入并回读成功：0x${plan.address.toString(16)}，${plan.bytes.length} 字节`;
    return '操作完成';
  }

  _failureSummary(plan) {
    if (plan.type === 'program') return '烧录未成功';
    if (plan.type.startsWith('erase-')) return '擦除未成功';
    if (plan.type === 'memory-write') return '内存写入未成功';
    return '操作未成功';
  }

  cancel(body = {}) {
    requireObject(body);
    this._touch();
    if (!this.active) throw new StudioError('NO_ACTIVE_OPERATION', '当前没有可以取消的操作。', { status: 409 });
    if (body.opId !== undefined && body.opId !== this.active.id) {
      throw new StudioError('OP_NOT_FOUND', '要取消的操作已经结束或被另一个操作取代。', { status: 409 });
    }
    if (!this.active.cancellable) throw new StudioError('NOT_CANCELLABLE', '当前操作不能取消。', { status: 409 });
    this._cancelReason = 'cancel';
    this.active.cancellable = false;
    this.active.message = '正在取消并释放 OpenOCD…';
    this._bump();
    this._emit('warn', '收到取消请求，将终止 OpenOCD；目标可能处于未完成状态。', { source: 'operation', opId: this.active.id });
    void this.adapter?.forceClose?.().catch?.(() => {});
    return { accepted: true, opId: this.active.id };
  }

  // ---------------------------------------------------------------- quick core and memory operations

  async coreAction(body = {}) {
    requireObject(body);
    return this._quick(async () => {
      const adapter = this._requireAdapter();
      const action = String(body.action ?? '');
      try {
        if (action === 'halt') {
          await adapter.halt();
          await this._refreshTarget(adapter);
        } else if (action === 'resume') {
          await adapter.resume();
          this.info.target = { ...(this.info.target ?? { name: adapter.targetName }), state: 'running', registers: [] };
          this._bump();
        } else if (action === 'step') {
          if (this.info.target?.state !== 'halted') {
            throw new StudioError('NOT_HALTED', '单步执行前必须暂停内核。', { status: 422 });
          }
          await adapter.step();
          await this._refreshTarget(adapter);
        } else if (action === 'reset-run') {
          await adapter.resetRun();
          this.info.target = { ...(this.info.target ?? { name: adapter.targetName }), state: 'running', registers: [] };
          this._bump();
        } else if (action === 'reset-halt') {
          await adapter.resetHalt();
          await this._refreshTarget(adapter);
        } else if (action === 'refresh') {
          await this._refreshTarget(adapter);
        } else {
          throw new StudioError('INVALID_REQUEST', '内核动作只能是 halt、resume、step、reset-run、reset-halt 或 refresh。');
        }
        this._emit('info', `内核操作：${action} → ${this.info.target?.state ?? 'unknown'}`);
        return this.snapshot();
      } catch (error) {
        if (error instanceof StudioError && ['NOT_HALTED', 'INVALID_REQUEST', 'INVALID_STEP'].includes(error.code)) throw error;
        throw this._quickFailure(error, { keepAdapter: true });
      }
    });
  }

  async readMemory(body = {}) {
    requireObject(body);
    return this._quick(async () => {
      const adapter = this._requireAdapter();
      const address = parseAddress(body.address, '内存地址');
      const length = validateLength(body.length, '读取长度', 1, MAX_READ_BYTES);
      if (address + length - 1 > 0xffffffff) throw new StudioError('INVALID_REQUEST', '读取范围超过 32 位地址空间。');
      try {
        const data = await adapter.readMemory(address, length);
        return { address, length, base64: data.toString('base64') };
      } catch (error) {
        throw this._quickFailure(error, { keepAdapter: true });
      }
    });
  }
}

export { DEFAULT_CONFIG, MAX_READ_BYTES, MAX_WRITE_BYTES, normalizeConfig };
