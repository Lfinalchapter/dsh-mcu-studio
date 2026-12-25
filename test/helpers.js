import { StudioError } from '../lib/errors.js';

export const FAKE_BASE = 0x08000000;
export const FAKE_RAM = 0x20000000;

export function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function emptyEvidence() {
  return {
    programmingStarted: false,
    programmingFinished: false,
    verifyStarted: false,
    verifiedOk: false,
    verificationFailed: false,
  };
}

export function fakeBank() {
  const sectors = Array.from({ length: 8 }, (_, index) => ({
    index,
    start: FAKE_BASE + index * 0x2000,
    size: 0x2000,
  }));
  return {
    index: 0,
    number: 0,
    name: 'fake.flash',
    driver: 'fake',
    base: FAKE_BASE,
    size: 0x10000,
    busWidth: 0,
    chipWidth: 0,
    target: 'fake.cpu',
    sectors,
    sectorsKnown: true,
  };
}

export function fakeEnvironment() {
  return {
    ready: true,
    openocd: { path: 'fake-openocd', version: 'test', scriptsDir: 'fake-scripts', source: 'test' },
    targets: [
      { id: 'fake', path: 'target/fake.cfg', group: 'STM32' },
      { id: 'stm32f1x', path: 'target/stm32f1x.cfg', group: 'STM32' },
    ],
    probes: [{ id: 'probe-serial', serial: 'probe-serial', label: 'Fake DAPLink', vidPid: 'VID_0D28&PID_0204', source: 'test' }],
    problems: [],
    warnings: [],
  };
}

export class FakeAdapter {
  constructor(options) {
    this.options = options;
    this.onLog = options.onLog;
    this.onExit = options.onExit;
    this.ready = false;
    this.exited = false;
    this.closing = false;
    this.targetName = 'fake.cpu';
    this.state = 'unknown';
    this.calls = [];
    this.evidence = emptyEvidence();
    this.registers = [
      { name: 'r0', bits: 32, hex: '0x00000000' },
      { name: 'r1', bits: 32, hex: '0x00000001' },
      { name: 'sp', bits: 32, hex: '0x20001000' },
      { name: 'pc', bits: 32, hex: '0x08000100' },
      { name: 'xpsr', bits: 32, hex: '0x01000000' },
    ];
    this.banks = [fakeBank()];
    this.flash = Buffer.alloc(0x10000, 0xff);
    this.ram = Buffer.alloc(0x1000, 0);
    this.programMode = 'ok';
    this.deferred = null;
    this.forceCloseCalls = 0;
  }

  log(line) {
    this.onLog?.(line);
  }

  resetEvidence() {
    this.evidence = emptyEvidence();
  }

  async start() {
    this.ready = true;
    this.exited = false;
    this.state = 'halted';
    this.effectiveSpeedKHz = Number.isInteger(this.options.speedKHz) ? this.options.speedKHz : 500;
    this.log('Info : CMSIS-DAP: Interface ready');
    this.log('Info : SWD DPIDR 0x1ba01477');
  }

  async readTargetSnapshot() {
    if (!this.ready || this.exited) throw new StudioError('OPENOCD_LOST', 'fake closed');
    return { state: this.state, registers: this.state === 'halted' ? this.registers.map((r) => ({ ...r })) : [] };
  }

  async targetState() {
    if (!this.ready || this.exited) throw new StudioError('OPENOCD_LOST', 'fake closed');
    return this.state;
  }

  async readFlashBanks() {
    return JSON.parse(JSON.stringify(this.banks));
  }

  async halt() {
    this.calls.push('halt');
    this.state = 'halted';
    this.log('[fake.cpu] halted due to debug-request');
  }

  async resume() {
    this.calls.push('resume');
    this.state = 'running';
    this.log('[fake.cpu] running');
  }

  async step() {
    this.calls.push('step');
    if (this.state !== 'halted') throw new StudioError('OPENOCD_COMMAND_FAILED', 'Target not halted');
    this.state = 'halted';
    const pc = this.registers.find((r) => r.name === 'pc');
    const next = (BigInt(pc.hex) + 2n) & 0xffffffffn;
    pc.hex = `0x${next.toString(16).padStart(8, '0').toUpperCase()}`;
    this.log('[fake.cpu] halted due to step');
  }

  async resetRun() {
    this.calls.push('reset-run');
    this.state = 'running';
  }

  async resetHalt() {
    this.calls.push('reset-halt');
    this.state = 'halted';
  }

  async eraseBank(bank) {
    this.calls.push(`erase-bank:${bank}`);
    this.flash.fill(0xff);
  }

  async eraseSectors(bank, sectors) {
    this.calls.push(`erase-sectors:${bank}:${[...sectors].join(',')}`);
    for (const index of sectors) {
      const sector = this.banks.find((b) => b.index === bank).sectors[index];
      this.flash.fill(0xff, sector.start - FAKE_BASE, sector.start - FAKE_BASE + sector.size);
    }
  }

  async programFile(filePath, options) {
    this.calls.push(`program:${options.format}:${options.baseAddress ?? ''}`);
    this.log('** Programming Started **');
    this.evidence.programmingStarted = true;
    if (this.programMode === 'hang') {
      this.log('** Erase Started **');
      return new Promise((resolve, reject) => {
        this.deferred = { resolve, reject };
      });
    }
    if (this.programMode === 'fail') {
      this.log('Error: verification failed at 0x08000100');
      this.evidence.verificationFailed = true;
      throw new StudioError('OPENOCD_COMMAND_FAILED', 'verify failed at 0x08000100', { status: 422 });
    }
    this.log('** Programming Finished **');
    this.evidence.programmingFinished = true;
    if (this.programMode === 'unconfirmed') {
      return 'program returned without evidence of verification';
    }
    this.log('** Verify Started **');
    this.evidence.verifyStarted = true;
    this.log('** Verified OK **');
    this.evidence.verifiedOk = true;
    return '';
  }

  async readMemory(address, length) {
    this.calls.push(`read:${address}:${length}`);
    if (address === 0xe000ed00 && length === 4) {
      return Buffer.from([0x31, 0xc2, 0x1f, 0x41]); // 0x411fc231: Cortex-M3 r1p1
    }
    if (address === 0xe0042000 && length === 4) {
      return Buffer.from([0x18, 0x64, 0x01, 0x10]); // 0x10016418: STM32F10x connectivity line
    }
    if (address >= FAKE_BASE && address + length <= FAKE_BASE + this.flash.length) {
      return Buffer.from(this.flash.subarray(address - FAKE_BASE, address - FAKE_BASE + length));
    }
    if (address >= FAKE_RAM && address + length <= FAKE_RAM + this.ram.length) {
      return Buffer.from(this.ram.subarray(address - FAKE_RAM, address - FAKE_RAM + length));
    }
    throw new StudioError('OPENOCD_COMMAND_FAILED', 'fake memory access error', { status: 422 });
  }

  async writeMemory(address, bytes) {
    this.calls.push(`write:${address}:${bytes.length}`);
    if (address < FAKE_RAM || address + bytes.length > FAKE_RAM + this.ram.length) {
      throw new StudioError('OPENOCD_COMMAND_FAILED', 'fake memory write error', { status: 422 });
    }
    bytes.copy(this.ram, address - FAKE_RAM);
  }

  async shutdown() {
    this.closing = true;
    this.ready = false;
    this.exited = true;
    this.calls.push('shutdown');
    this.onExit?.({ expected: true, code: 0, signal: null });
  }

  async forceClose() {
    this.forceCloseCalls += 1;
    this.closing = true;
    this.ready = false;
    this.exited = true;
    this.calls.push('forceClose');
    const deferred = this.deferred;
    this.deferred = null;
    deferred?.reject(new StudioError('OPENOCD_RPC_CLOSED', 'OpenOCD closed during operation', { status: 502 }));
    this.onExit?.({ expected: true });
  }
}
