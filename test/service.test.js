import assert from 'node:assert/strict';
import test from 'node:test';
import { StudioError } from '../lib/errors.js';
import { API_PATHS, handleApiRequest } from '../lib/routes.js';
import { McuStudioService } from '../lib/service.js';
import { FAKE_BASE, FAKE_RAM, FakeAdapter, fakeEnvironment, wait } from './helpers.js';

async function setup(t, { config = {}, factory = null, detectTarget = null } = {}) {
  let adapter;
  const service = new McuStudioService({
    config: { idleReleaseSeconds: 0, startupTimeoutMs: 5000, ...config },
    discoverEnvironmentImpl: async () => fakeEnvironment(),
    detectTargetImpl:
      detectTarget ??
      (async () => {
        throw new Error('The unit test did not provide a fake target detector.');
      }),
    adapterFactory: (options) => {
      adapter = factory ? factory(options) : new FakeAdapter(options);
      return adapter;
    },
  });
  await service.init();
  t.after(async () => {
    await service.dispose();
  });
  return { service, getAdapter: () => adapter };
}

async function connect(service) {
  const state = await service.connect({ targetConfig: 'fake', transport: 'swd', speedKHz: 1000 });
  assert.equal(state.connection.status, 'ready');
  assert.equal(state.connection.target.state, 'halted');
  return state;
}

function uploadBin(service, bytes, name = 'app.bin') {
  return service.uploadImage({ name, base64: Buffer.from(bytes).toString('base64') });
}

test('environment -> connect -> snapshot -> disconnect releases and resumes', async (t) => {
  const { service, getAdapter } = await setup(t);
  const state = await connect(service);
  assert.equal(state.connection.target.name, 'fake.cpu');
  assert.equal(state.connection.target.registers.length, 5);
  assert.equal(state.connection.flashBanks[0].sectors.length, 8);
  assert.equal(getAdapter().calls.includes('halt'), false);
  const after = await service.disconnect({ resume: true });
  assert.equal(after.connection.status, 'disconnected');
  assert.equal(after.connection.target, null);
  assert.ok(getAdapter().calls.includes('resume'));
  assert.ok(getAdapter().calls.includes('shutdown'));
});

test('BIN upload asks for a base address, then prepares and executes a verified program', async (t) => {
  const { service, getAdapter } = await setup(t);
  await connect(service);
  const uploaded = uploadBin(service, [1, 2, 3, 4]);
  assert.equal(uploaded.requiresBaseAddress, true);
  assert.equal(uploaded.segments.length, 0);
  const withBase = service.inspectImage(uploaded.id, { baseAddress: '0x08000000' });
  assert.equal(withBase.segments[0].address, FAKE_BASE);
  const plan = service.createPlan({ type: 'program', imageId: uploaded.id, eraseMode: 'auto', resetAfter: 'run' });
  assert.equal(plan.details.format, 'bin');
  assert.equal(plan.details.affectedSectors.length, 1);
  assert.match(plan.summary, /写入/);
  const accepted = service.executePlan(plan.id);
  assert.equal(accepted.accepted, true);
  await service.waitForIdle();
  const state = service.getState().state;
  assert.equal(state.activeOperation, null);
  assert.equal(state.lastResult.ok, true);
  assert.equal(state.lastResult.details.verified, true);
  assert.equal(state.lastResult.details.evidence.verifiedOk, true);
  assert.equal(state.connection.status, 'ready');
  assert.equal(state.connection.target.state, 'running');
  assert.ok(getAdapter().calls.includes('program:bin:134217728'));
  assert.ok(getAdapter().calls.includes('reset-run'));
  await assert.rejects(() => Promise.resolve().then(() => service.executePlan(plan.id)), (e) => e.code === 'PLAN_INVALID');
});

test('missing Verified OK evidence is not reported as success', async (t) => {
  const { service, getAdapter } = await setup(t);
  await connect(service);
  getAdapter().programMode = 'unconfirmed';
  const uploaded = uploadBin(service, [9, 8, 7]);
  service.inspectImage(uploaded.id, { baseAddress: '0x08000000' });
  const plan = service.createPlan({ type: 'program', imageId: uploaded.id });
  const generation = service.generation;
  service.executePlan(plan.id);
  await service.waitForIdle();
  const state = service.getState().state;
  assert.equal(state.lastResult.ok, false);
  assert.equal(state.lastResult.error.code, 'VERIFICATION_UNCONFIRMED');
  assert.equal(state.connection.status, 'error');
  assert.equal(state.connection.target.state, 'unknown');
  assert.ok(service.generation > generation);
  assert.ok(getAdapter().forceCloseCalls >= 1);
});

test('program plan rejects out-of-range segments and stale generations', async (t) => {
  const { service } = await setup(t);
  await connect(service);
  const uploaded = uploadBin(service, [1, 2, 3, 4]);
  assert.throws(() => service.createPlan({ type: 'program', imageId: uploaded.id }), (e) => e.code === 'BASE_ADDRESS_REQUIRED');
  service.inspectImage(uploaded.id, { baseAddress: '0x20000000' });
  assert.throws(() => service.createPlan({ type: 'program', imageId: uploaded.id }), (e) => e.code === 'OUT_OF_FLASH');
  service.inspectImage(uploaded.id, { baseAddress: '0x0800fffe' });
  assert.throws(() => service.createPlan({ type: 'program', imageId: uploaded.id }), (e) => e.code === 'OUT_OF_FLASH');
  service.inspectImage(uploaded.id, { baseAddress: '0x08000000' });
  const plan = service.createPlan({ type: 'program', imageId: uploaded.id });
  await service.disconnect({ resume: false });
  await connect(service);
  assert.throws(() => service.executePlan(plan.id), (e) => e.code === 'PLAN_INVALID');
});

test('sector erase and chip erase plans execute with target-state restoration', async (t) => {
  const { service, getAdapter } = await setup(t);
  await connect(service);
  await service.coreAction({ action: 'resume' });
  const sectorPlan = service.createPlan({ type: 'erase-sectors', bank: 0, sectors: [3, 1, 2, 2] });
  assert.deepEqual(sectorPlan.details.sectors, [1, 2, 3]);
  service.executePlan(sectorPlan.id);
  await service.waitForIdle();
  let state = service.getState().state;
  assert.equal(state.lastResult.ok, true);
  assert.equal(state.connection.target.state, 'running');
  assert.ok(getAdapter().calls.includes('erase-sectors:0:1,2,3'));
  const chipPlan = service.createPlan({ type: 'erase-chip', bank: 0 });
  assert.deepEqual(chipPlan.details.bankIndices, [0]);
  service.executePlan(chipPlan.id);
  await service.waitForIdle();
  state = service.getState().state;
  assert.equal(state.lastResult.ok, true);
  assert.ok(getAdapter().calls.includes('erase-bank:0'));
  assert.throws(() => service.createPlan({ type: 'erase-sectors', bank: 0, sectors: [99] }), (e) => e.code === 'INVALID_REQUEST');
});

test('memory write checks halt state, blocks flash, and verifies read-back', async (t) => {
  const { service, getAdapter } = await setup(t);
  await connect(service);
  assert.throws(
    () => service.createPlan({ type: 'memory-write', address: '0x08000000', hex: '00 01' }),
    (e) => e.code === 'MEMORY_WRITE_FLASH',
  );
  assert.throws(
    () => service.createPlan({ type: 'memory-write', address: '0x20000000', hex: 'ABC' }),
    (e) => e.code === 'INVALID_REQUEST',
  );
  const plan = service.createPlan({ type: 'memory-write', address: '0x20000000', hex: 'DE AD BE EF' });
  assert.equal(plan.details.address, FAKE_RAM);
  service.executePlan(plan.id);
  await service.waitForIdle();
  const state = service.getState().state;
  assert.equal(state.lastResult.ok, true);
  assert.equal(state.lastResult.details.readbackVerified, true);
  assert.deepEqual([...getAdapter().ram.subarray(0, 4)], [0xde, 0xad, 0xbe, 0xef]);
  await service.coreAction({ action: 'resume' });
  assert.throws(
    () => service.createPlan({ type: 'memory-write', address: '0x20000000', hex: '00' }),
    (e) => e.code === 'NOT_HALTED',
  );
});

test('core actions refresh registers and step only while halted', async (t) => {
  const { service } = await setup(t);
  await connect(service);
  const before = service.getState().state.connection.target.registers.find((r) => r.name === 'pc').hex;
  const state = await service.coreAction({ action: 'step' });
  const after = state.connection.target.registers.find((r) => r.name === 'pc').hex;
  assert.notEqual(after, before);
  const running = await service.coreAction({ action: 'reset-run' });
  assert.equal(running.connection.target.state, 'running');
  await assert.rejects(() => service.coreAction({ action: 'step' }), (e) => e.code === 'NOT_HALTED');
  const refreshed = await service.coreAction({ action: 'refresh' });
  assert.equal(refreshed.connection.target.state, 'running');
});

test('readMemory returns base64 bytes and validates bounds', async (t) => {
  const { service, getAdapter } = await setup(t);
  await connect(service);
  getAdapter().flash.set([0x68, 0x45, 0x00, 0x20], 0);
  const data = await service.readMemory({ address: '0x08000000', length: 4 });
  assert.equal(Buffer.from(data.base64, 'base64').toString('hex'), '68450020');
  await assert.rejects(() => service.readMemory({ address: '0x08000000', length: 0 }), (e) => e.code === 'INVALID_REQUEST');
  await assert.rejects(() => service.readMemory({ address: '0xffffffff', length: 4 }), (e) => e.code === 'INVALID_REQUEST');
});

test('cancel while programming terminates OpenOCD and reports a possibly incomplete target', async (t) => {
  const { service, getAdapter } = await setup(t);
  await connect(service);
  getAdapter().programMode = 'hang';
  const uploaded = uploadBin(service, [1, 2, 3]);
  service.inspectImage(uploaded.id, { baseAddress: '0x08000000' });
  const plan = service.createPlan({ type: 'program', imageId: uploaded.id });
  const { opId } = service.executePlan(plan.id);
  await wait(20);
  assert.equal(service.getState().state.activeOperation.id, opId);
  assert.throws(() => service.createPlan({ type: 'erase-chip' }), (e) => e.code === 'BUSY');
  assert.equal(service.cancel({ opId }).accepted, true);
  await service.waitForIdle();
  const state = service.getState().state;
  assert.equal(state.activeOperation, null);
  assert.equal(state.lastResult.ok, false);
  assert.equal(state.lastResult.error.code, 'OPERATION_CANCELLED');
  assert.equal(state.connection.status, 'error');
  assert.equal(state.connection.target.state, 'unknown');
});

test('failed programming logs failure and invalidates the connection', async (t) => {
  const { service, getAdapter } = await setup(t);
  await connect(service);
  getAdapter().programMode = 'fail';
  const uploaded = uploadBin(service, [1, 2, 3]);
  service.inspectImage(uploaded.id, { baseAddress: '0x08000000' });
  const plan = service.createPlan({ type: 'program', imageId: uploaded.id });
  service.executePlan(plan.id);
  await service.waitForIdle();
  const state = service.getState().state;
  assert.equal(state.lastResult.ok, false);
  assert.equal(state.lastResult.error.code, 'OPENOCD_COMMAND_FAILED');
  assert.equal(state.connection.status, 'error');
  assert.match(state.lastResult.error.message, /verify/i);
});

test('unexpected OpenOCD exit marks the connection as error and invalidates plans', async (t) => {
  const { service, getAdapter } = await setup(t);
  await connect(service);
  const uploaded = uploadBin(service, [1]);
  service.inspectImage(uploaded.id, { baseAddress: '0x08000000' });
  const plan = service.createPlan({ type: 'program', imageId: uploaded.id });
  const adapter = getAdapter();
  adapter.ready = false;
  adapter.exited = true;
  adapter.onExit({ expected: false, code: 23, signal: null });
  const state = service.getState().state;
  assert.equal(state.connection.status, 'error');
  assert.equal(state.connection.lastError.code, 'OPENOCD_LOST');
  assert.equal(state.connection.target.state, 'unknown');
  assert.throws(() => service.executePlan(plan.id), (e) => e.code === 'PLAN_INVALID' || e.code === 'CONNECTION_ERROR');
});

test('HTTP dispatcher shares the same service and returns structured errors', async (t) => {
  const { service } = await setup(t);
  const initial = await handleApiRequest({ service, method: 'GET', path: API_PATHS[0], query: {}, body: undefined });
  assert.equal(initial.ok, undefined);
  assert.equal(initial.state.environment.ready, true);
  await assert.rejects(
    () => handleApiRequest({ service, method: 'GET', path: API_PATHS[2], query: {}, body: undefined }),
    (e) => e.code === 'METHOD_NOT_ALLOWED',
  );
  await assert.rejects(
    () => handleApiRequest({ service, method: 'POST', path: API_PATHS[2], query: {}, body: { targetConfig: 'missing' } }),
    (e) => e.code === 'TARGET_NOT_FOUND',
  );
  const connected = await handleApiRequest({
    service,
    method: 'POST',
    path: API_PATHS[2],
    query: {},
    body: { targetConfig: 'fake', transport: 'swd', speedKHz: 1000 },
  });
  assert.equal(connected.state.connection.status, 'ready');
});

test('image expiry and busy operations are reflected in state', async (t) => {
  const { service, getAdapter } = await setup(t, { config: { imageTtlSeconds: 30 } });
  await connect(service);
  const uploaded = uploadBin(service, [1, 2, 3]);
  assert.throws(() => service.createPlan({ type: 'program', imageId: 'missing' }), (e) => e.code === 'IMAGE_NOT_FOUND');
  service.removeImage(uploaded.id);
  assert.throws(() => service.inspectImage(uploaded.id, { baseAddress: 0x08000000 }), (e) => e.code === 'IMAGE_NOT_FOUND');
  const empty = await service.disconnect({ resume: false });
  assert.equal(empty.connection.target, null);
  await assert.rejects(() => service.coreAction({ action: 'halt' }), (e) => e.code === 'NOT_CONNECTED');
  getAdapter();
});

test('idle timeout releases the probe and resumes a halted target', async (t) => {
  const { service, getAdapter } = await setup(t, { config: { idleReleaseSeconds: 1 } });
  await connect(service);
  await wait(1250);
  const state = service.getState().state;
  assert.equal(state.connection.status, 'disconnected');
  assert.ok(getAdapter().calls.includes('resume'));
  assert.ok(getAdapter().calls.includes('shutdown'));
});

test('disposing a connected service resumes the target and stops OpenOCD', async (t) => {
  const { service, getAdapter } = await setup(t);
  await connect(service);
  await service.dispose();
  const adapter = getAdapter();
  assert.ok(adapter.calls.includes('resume'));
  assert.ok(adapter.calls.includes('shutdown'));
});

test('auto target detection matches STM32F10x DEV_ID and connects with stm32f1x', async (t) => {
  let seenOptions = null;
  const { service, getAdapter } = await setup(t, {
    detectTarget: async (options) => {
      seenOptions = options;
      return { cpuid: 0x411fc231, idcode: 0x10016418 };
    },
  });
  const state = await service.connect({ targetConfig: 'auto', transport: 'swd' });
  assert.equal(state.connection.status, 'ready');
  assert.equal(state.connection.targetConfig, 'stm32f1x');
  assert.equal(state.connection.target.name, 'fake.cpu');
  assert.equal(state.connection.speedMode, 'auto');
  assert.equal(state.connection.speedKHz, 50000);
  assert.equal(seenOptions.executable, 'fake-openocd');
  assert.equal(seenOptions.scriptsDir, 'fake-scripts');
  assert.equal(seenOptions.transport, 'swd');
  assert.equal(seenOptions.speedKHz, 1000);
  assert.equal(seenOptions.targetFile, undefined);
  assert.equal(getAdapter().options.targetFile, 'target/stm32f1x.cfg');
  assert.equal(getAdapter().options.speedKHz, 50000);
  assert.ok(service.getState().events.some((event) => event.text.includes('自动识别成功：STM32F1')));
  assert.ok(service.getState().events.some((event) => event.text.includes('自动选择 50000 kHz')));
});

test('adapter speed auto uses the target-reported clock; explicit speeds stay manual and validated', async (t) => {
  const { service, getAdapter } = await setup(t);
  const state = await service.connect({ targetConfig: 'fake', transport: 'swd', speedKHz: 'auto' });
  assert.equal(state.connection.speedMode, 'auto');
  assert.equal(state.connection.speedKHz, 50000);
  assert.equal(getAdapter().options.speedKHz, 50000);
  await service.disconnect({ resume: true });
  const manual = await service.connect({ targetConfig: 'fake', transport: 'swd', speedKHz: 2000 });
  assert.equal(manual.connection.speedMode, 'manual');
  assert.equal(manual.connection.speedKHz, 2000);
  assert.equal(getAdapter().options.speedKHz, 2000);
  await service.disconnect({ resume: true });
  await assert.rejects(
    () => service.connect({ targetConfig: 'fake', transport: 'swd', speedKHz: 99 }),
    (error) => error.code === 'INVALID_REQUEST',
  );
  await assert.rejects(
    () => service.connect({ targetConfig: 'fake', transport: 'swd', speedKHz: 'fast' }),
    (error) => error.code === 'INVALID_REQUEST',
  );
});

test('auto speed starts at the configured 50 MHz ceiling and falls back stepwise when higher candidates fail', async (t) => {
  const attempts = [];
  const { service, getAdapter } = await setup(t, {
    detectTarget: async () => ({ cpuid: 0x411fc231, idcode: 0x10016418 }),
    factory: (options) => {
      attempts.push(options.speedKHz);
      const fake = new FakeAdapter(options);
      if (options.speedKHz > 4000) {
        fake.start = async () => {
          fake.ready = false;
          fake.exited = true;
          throw new StudioError('OPENOCD_TARGET_FAILED', '目标在该时钟下没有响应', { status: 422 });
        };
      }
      return fake;
    },
  });
  const state = await service.connect({ targetConfig: 'auto', transport: 'swd', speedKHz: 'auto' });
  assert.deepEqual(attempts, [50000, 40000, 30000, 25000, 20000, 16000, 12000, 10000, 8000, 6000, 5000, 4000]);
  assert.equal(state.connection.status, 'ready');
  assert.equal(state.connection.speedKHz, 4000);
  assert.equal(state.connection.speedMode, 'auto');
  assert.equal(getAdapter().options.speedKHz, 4000);
  const lines = service.getState(0).events.map((event) => event.text);
  assert.ok(lines.some((text) => text.includes('自动速度：6000 kHz 不可用')));
  assert.ok(lines.some((text) => text.includes('自动速度：4000 kHz 通过连接与只读完整性校验')));
});

test('auto speed rejects a candidate whose target readback no longer matches the 1 MHz baseline', async (t) => {
  const attempts = [];
  const { service } = await setup(t, {
    detectTarget: async () => ({ cpuid: 0x411fc231, idcode: 0x10016418 }),
    factory: (options) => {
      attempts.push(options.speedKHz);
      const fake = new FakeAdapter(options);
      if (options.speedKHz === 50000) {
        const original = fake.readMemory.bind(fake);
        fake.readMemory = async (address, length) => {
          if (address === 0xe000ed00 && length === 4) return Buffer.from([0x30, 0xc2, 0x1f, 0x41]); // corrupted CPUID
          return original(address, length);
        };
      }
      return fake;
    },
  });
  const state = await service.connect({ targetConfig: 'auto', transport: 'swd', speedKHz: 'auto' });
  assert.deepEqual(attempts.slice(0, 2), [50000, 40000]);
  assert.equal(state.connection.speedKHz, 40000);
  const lines = service.getState(0).events.map((event) => event.text);
  assert.ok(lines.some((text) => text.includes('50000 kHz 不可用（CPUID 回读不一致')));
});

test('maxAdapterSpeedKHz configurable ceiling supports faster probes and restricts manual speeds', async (t) => {
  const attempts = [];
  const { service } = await setup(t, {
    config: { maxAdapterSpeedKHz: 12000 },
    factory: (options) => {
      attempts.push(options.speedKHz);
      return new FakeAdapter(options);
    },
  });
  assert.equal(service.getState().state.limits.maxAdapterSpeedKHz, 12000);
  await assert.rejects(
    () => service.connect({ targetConfig: 'fake', transport: 'swd', speedKHz: 15000 }),
    (error) => error.code === 'INVALID_REQUEST' && /100–12000 kHz/.test(error.message),
  );
  const state = await service.connect({ targetConfig: 'fake', transport: 'swd', speedKHz: 'auto' });
  assert.deepEqual(attempts, [12000]);
  assert.equal(state.connection.speedKHz, 12000);
  assert.equal(state.connection.speedMode, 'auto');
});

test('auto target detection refuses JTAG, unknown DEV_ID, and non-STM32 targets without guessing', async (t) => {
  let detects = 0;
  let reading = { cpuid: 0x411fc231, idcode: 0x00000474 };
  const { service, getAdapter } = await setup(t, {
    detectTarget: async () => {
      detects += 1;
      return reading;
    },
  });
  await assert.rejects(
    () => service.connect({ targetConfig: 'auto', transport: 'jtag', speedKHz: 1000 }),
    (error) => error.code === 'AUTO_TARGET_REQUIRES_SWD',
  );
  assert.equal(detects, 0);
  await assert.rejects(
    () => service.connect({ targetConfig: 'auto', transport: 'swd', speedKHz: 1000 }),
    (error) => error.code === 'TARGET_AUTODETECT_UNSUPPORTED' && /STM32H5/.test(error.message),
  );
  assert.equal(service.getState().state.connection.status, 'error');
  assert.equal(getAdapter(), undefined);
  reading = { cpuid: 0x12345678, idcode: 0x10016418 };
  await assert.rejects(
    () => service.connect({ targetConfig: 'auto', transport: 'swd', speedKHz: 1000 }),
    (error) => error.code === 'TARGET_AUTODETECT_UNSUPPORTED' && /ARM Cortex-M/.test(error.message),
  );
  reading = { cpuid: 0x411fc231, idcode: 0x10016fff };
  await assert.rejects(
    () => service.connect({ targetConfig: 'auto', transport: 'swd', speedKHz: 1000 }),
    (error) => error.code === 'TARGET_AUTODETECT_UNSUPPORTED' && /未匹配到 STM32/.test(error.message),
  );
});

test('auto detection reports probe failures with their original classified error', async (t) => {
  const { service } = await setup(t, {
    detectTarget: async () => {
      throw new StudioError('OPENOCD_PROBE_NOT_FOUND', '没有找到可用的 DAPLink / CMSIS-DAP 探针。', { status: 422 });
    },
  });
  await assert.rejects(
    () => service.connect({ targetConfig: 'auto', transport: 'swd', speedKHz: 1000 }),
    (error) => error.code === 'OPENOCD_PROBE_NOT_FOUND',
  );
  assert.equal(service.getState().state.connection.lastError.code, 'OPENOCD_PROBE_NOT_FOUND');
});
