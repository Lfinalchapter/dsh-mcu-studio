import assert from 'node:assert/strict';
import net from 'node:net';
import test from 'node:test';
import { buildOpenOcdArgs, stripAnsi, TclRpc } from '../lib/openocd.js';
import {
  parseFlashList,
  parseFlashSectors,
  parseRegisters,
  parseRegisterSpecs,
  parseTclList,
} from '../lib/tcl-list.js';

test('parses nested Tcl lists with braces, quotes and escapes', () => {
  assert.deepEqual(parseTclList('{{a b} {c {d e}}} f'), ['{a b} {c {d e}}', 'f']);
  assert.deepEqual(parseTclList(parseTclList('{{a b} {c {d e}}} f')[0]), ['a b', 'c {d e}']);
  assert.deepEqual(parseTclList('{name foo driver bar} {name x}'), ['name foo driver bar', 'name x']);
  assert.deepEqual(parseTclList('"two words" plain\\ thing'), ['two words', 'plain thing']);
});

test('parses OpenOCD flash list output without losing zero/hex values', () => {
  const raw = `{
    name       stm32f1x.flash
    driver     stm32f1x
    base       0x08000000
    size       0x40000
    bus_width  0
    chip_width 0
    target     stm32f1x.cpu
  }`;
  const banks = parseFlashList(raw);
  assert.equal(banks.length, 1);
  assert.equal(banks[0].base, 0x08000000);
  assert.equal(banks[0].size, 0x40000);
  assert.equal(banks[0].driver, 'stm32f1x');
  assert.equal(banks[0].sectorsKnown, false);
});

test('parses padded sector offsets from a real OpenOCD 0.12 output fixture', () => {
  const text = [
    'device id = 0x10016418',
    'flash size = 256 KiB',
    '',
    '#0 : stm32f1x at 0x08000000, size 0x00040000, buswidth 0, chipwidth 0',
    '\t#  0: 0x00000000 (0x800 2kB)',
    '\t#  1: 0x00000800 (0x800 2kB)',
    '\t# 99: 0x00031800 (0x800 2kB)',
    '\t#100: 0x00032000 (0x800 2kB)',
    '\t#127: 0x0003f800 (0x800 2kB)',
  ].join('\n');
  const sectors = parseFlashSectors(text);
  assert.equal(sectors.length, 5);
  assert.deepEqual(sectors[0], { index: 0, start: 0, size: 0x800 });
  assert.deepEqual(sectors[3], { index: 3, start: 0x32000, size: 0x800 });
  assert.deepEqual(sectors[4], { index: 4, start: 0x3f800, size: 0x800 });
});

test('parses register catalogue and register values', () => {
  const specs = parseRegisterSpecs('===== arm v7m registers\n(0) r0 (/32)\n(16) xpsr (/32)\n(21) basepri (/8)\n');
  assert.deepEqual(specs.map((s) => [s.name, s.bits]), [['r0', 32], ['xpsr', 32], ['basepri', 8]]);
  const regs = parseRegisters('r0 (/32): 0x00000001\npc (/32): 0x08000100\nbasepri (/8): 0x0a');
  assert.equal(regs.length, 3);
  assert.equal(regs[0].hex, '0x00000001');
  assert.equal(regs[2].hex, '0x0000000A');
});

test('builds a loopback-only CMSIS-DAP argv and rejects injection', () => {
  const args = buildOpenOcdArgs(
    { scriptsDir: 'C:/ocd/scripts', targetFile: 'target/stm32f1x.cfg', transport: 'swd', speedKHz: 1000, serial: 'DAP_001' },
    4444,
  );
  assert.ok(args.includes('interface/cmsis-dap.cfg'));
  assert.ok(args.includes('transport select swd'));
  assert.ok(args.includes('adapter speed 1000'));
  assert.ok(args.includes('bindto 127.0.0.1'));
  assert.ok(args.includes('tcl_port 4444'));
  assert.ok(args.includes('telnet_port disabled'));
  assert.ok(args.includes('gdb_port disabled'));
  assert.ok(args.includes('adapter serial {DAP_001}'));
  assert.ok(buildOpenOcdArgs({ scriptsDir: 'x', targetFile: 'target/stm32f1x.cfg', transport: 'swd', serial: 'DAP 001' }, 4444).includes('adapter serial {DAP 001}'));
  assert.ok(args.includes('target/stm32f1x.cfg'));
  assert.throws(() => buildOpenOcdArgs({ scriptsDir: 'x', targetFile: 'target/../interface/cmsis-dap.cfg', transport: 'swd' }, 4444));
  assert.throws(() => buildOpenOcdArgs({ scriptsDir: 'x', targetFile: 'target/stm32f1x.cfg', transport: 'swd', speedKHz: 100001 }, 4444));
  assert.throws(() => buildOpenOcdArgs({ scriptsDir: 'x', targetFile: 'target/stm32f1x.cfg', transport: 'swd', serial: 'bad;serial' }, 4444));
  assert.throws(() => buildOpenOcdArgs({ scriptsDir: 'x', targetFile: 'target/stm32f1x.cfg', transport: 'swd', serial: 'bad}serial' }, 4444));
});

test('TclRpc uses the 0x1a delimiter and maps checked errors', async () => {
  const server = net.createServer((socket) => {
    let text = '';
    socket.on('data', (chunk) => {
      text += chunk.toString('utf8');
      const at = text.indexOf('\u001a');
      if (at < 0) return;
      const command = text.slice(0, at);
      if (command === 'hello') socket.end('world\u001a');
      else if (command.includes('BAD')) socket.end('MCU_ERR:Error: target not halted\u001a');
      else if (command.includes('expr')) socket.end('MCU_OK:42\u001a');
      else socket.end('\u001a');
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const rpc = new TclRpc(port);
  try {
    assert.equal(await rpc.request('hello'), 'world');
    assert.equal(await rpc.checked('expr {6*7}'), '42');
    await assert.rejects(() => rpc.checked('BAD command'), (e) => e.code === 'OPENOCD_COMMAND_FAILED');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('strips ANSI escapes from log lines', () => {
  assert.equal(stripAnsi('\x1b[31mError: boom\x1b[0m'), 'Error: boom');
});
