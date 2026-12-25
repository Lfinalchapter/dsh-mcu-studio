import assert from 'node:assert/strict';
import test from 'node:test';
import { buildGenericProbeArgs, buildOpenOcdArgs } from '../lib/openocd.js';
import {
  OPENOCD_TARGET_BY_SERIES,
  describeCpuid,
  identifyStm32Target,
  targetForDeviceId,
} from '../lib/stm32-device-map.js';

test('identifies the connected STM32F10x connectivity-line board from CPUID and DBGMCU IDCODE', () => {
  const result = identifyStm32Target({ cpuid: 0x411fc231, idcode: 0x10016418 });
  assert.equal(result.recognized, true);
  assert.equal(result.supported, true);
  assert.equal(result.series, 'STM32F1');
  assert.equal(result.targetId, 'stm32f1x');
  assert.equal(result.devId, 0x418);
  assert.equal(result.cpu.name, 'Cortex-M3');
  assert.equal(result.reason, 'OK');
});

test('maps all supported STM32 series and never invents a script for ambiguous/unsupported families', () => {
  const ids = ['0x410', '0x414', '0x418', '0x411', '0x413', '0x449', '0x468', '0x460', '0x472', '0x482'];
  for (const hex of ids) {
    const hit = targetForDeviceId(Number.parseInt(hex, 16) | 0x10000000);
    assert.equal(hit.recognized, true, hex);
    assert.ok(OPENOCD_TARGET_BY_SERIES[hit.series], `${hex} → ${hit.series}`);
    assert.equal(hit.targetId, OPENOCD_TARGET_BY_SERIES[hit.series]);
  }
  assert.equal(identifyStm32Target({ cpuid: 0x411fc231, idcode: 0x00000474 }).reason, 'NO_UNAMBIGUOUS_OPENOCD_TARGET');
  assert.equal(identifyStm32Target({ cpuid: 0x411fc231, idcode: 0x00000000 }).reason, 'UNKNOWN_STM32_DEVICE');
  assert.equal(identifyStm32Target({ cpuid: 0x411fc231, idcode: 0x10016418 }, ['fake']).reason, 'SCRIPT_NOT_INSTALLED');
  assert.equal(identifyStm32Target({ cpuid: 0x12345678, idcode: 0x10016418 }).reason, 'NOT_ARM_CORTEX_M');
  assert.equal(identifyStm32Target({ cpuid: 0x411fc231, idcode: null }).reason, 'NO_DEBUG_ID');
});

test('CPUID decoder is defensive and only ARM implementer 0x41 is treated as Cortex-M', () => {
  assert.equal(describeCpuid(0x410fc241).name, 'Cortex-M4');
  assert.equal(describeCpuid(0x410fc241).arm, true);
  assert.equal(describeCpuid(0x1234).arm, false);
  assert.equal(describeCpuid(undefined), null);
});

test('generic probe argv has no family target cfg and is SWD-only', () => {
  const args = buildGenericProbeArgs(
    { scriptsDir: 'C:/ocd/scripts', speedKHz: 1000, serial: 'DAP 0001', transport: 'swd' },
    4444,
  );
  assert.ok(args.includes('interface/cmsis-dap.cfg'));
  assert.ok(args.includes('transport select swd'));
  assert.ok(args.includes('target create mcuprobe.cpu cortex_m -endian little -dap mcuprobe.dap'));
  assert.ok(args.includes('adapter serial {DAP 0001}'));
  assert.ok(!args.some((arg) => /^target\/|^-f target/.test(arg)));
  assert.ok(!args.includes('-f') || args[args.indexOf('-f') + 1] === 'interface/cmsis-dap.cfg');
  const autoProbe = buildGenericProbeArgs({ scriptsDir: 'x', speedKHz: null, transport: 'swd' }, 4444);
  assert.ok(autoProbe.includes('adapter speed 1000'), 'generic identification always uses a safe 1 MHz probe clock');
  assert.throws(
    () => buildGenericProbeArgs({ scriptsDir: 'x', speedKHz: 1000, transport: 'jtag' }, 4444),
    (error) => error.code === 'AUTO_TARGET_REQUIRES_SWD',
  );
  // The explicit family path keeps its previous exact target argument.
  const explicit = buildOpenOcdArgs(
    { scriptsDir: 'x', targetFile: 'target/stm32f1x.cfg', transport: 'swd', speedKHz: 1000 },
    4444,
  );
  assert.equal(explicit.at(-4), '-f');
  assert.equal(explicit.at(-3), 'target/stm32f1x.cfg');
  assert.equal(explicit.at(-2), '-c');
  assert.equal(explicit.at(-1), 'adapter speed 1000');
  assert.equal(explicit.filter((arg) => arg === 'adapter speed 1000').length, 2, 'a manual speed is re-asserted after the target script');
  const automatic = buildOpenOcdArgs(
    { scriptsDir: 'x', targetFile: 'target/stm32f1x.cfg', transport: 'swd', speedKHz: null },
    4444,
  );
  assert.ok(!automatic.some((arg) => arg.startsWith('adapter speed')), 'auto mode leaves the speed to the target script');
  assert.equal(automatic.at(-2), '-f');
  assert.equal(automatic.at(-1), 'target/stm32f1x.cfg');
});
