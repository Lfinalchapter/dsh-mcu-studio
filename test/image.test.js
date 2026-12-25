import assert from 'node:assert/strict';
import test from 'node:test';
import { parseAddress, parseImage, publicImage } from '../lib/image.js';

function makeElf({
  address = 0x08000000,
  payload = Buffer.from([1, 2, 3, 4, 5, 6, 7, 8]),
  machine = 40,
} = {}) {
  const buffer = Buffer.alloc(84 + payload.length);
  buffer.write('\x7fELF', 0, 'binary');
  buffer[4] = 1; // ELF32
  buffer[5] = 1; // little endian
  buffer[6] = 1;
  buffer.writeUInt16LE(2, 16); // ET_EXEC
  buffer.writeUInt16LE(machine, 18);
  buffer.writeUInt32LE(1, 20);
  buffer.writeUInt32LE(address, 24);
  buffer.writeUInt32LE(52, 28);
  buffer.writeUInt16LE(52, 40);
  buffer.writeUInt16LE(32, 42);
  buffer.writeUInt16LE(1, 44);
  buffer.writeUInt32LE(1, 52); // PT_LOAD
  buffer.writeUInt32LE(84, 56); // p_offset
  buffer.writeUInt32LE(address, 60); // p_vaddr
  buffer.writeUInt32LE(address, 64); // p_paddr
  buffer.writeUInt32LE(payload.length, 68);
  buffer.writeUInt32LE(payload.length, 72);
  buffer.writeUInt32LE(5, 76);
  payload.copy(buffer, 84);
  return buffer;
}

function hexRecord(type, address, data) {
  const bytes = [data.length, (address >> 8) & 0xff, address & 0xff, type, ...data];
  const sum = bytes.reduce((a, b) => a + b, 0);
  const checksum = (-sum) & 0xff;
  return `:${[...bytes, checksum].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

test('parses ELF32 PT_LOAD segments and publishes no internal data', () => {
  const image = parseImage('app.elf', makeElf({ payload: Buffer.from('hello world!') }));
  assert.equal(image.format, 'elf');
  assert.equal(image.segments.length, 1);
  assert.equal(image.segments[0].address, 0x08000000);
  assert.equal(image.segments[0].size, 12);
  assert.equal(image.metadata.machine, 40);
  assert.equal(image.sha256.length, 64);
  const pub = publicImage(image);
  assert.equal(pub.segments[0].address, 0x08000000);
  assert.equal(JSON.stringify(pub).includes('metadata":"'), false);
});

test('rejects truncated ELF program headers and segment payloads', () => {
  const elf = makeElf();
  assert.throws(() => parseImage('bad.elf', elf.subarray(0, 60)), (error) => error.code === 'INVALID_IMAGE');
  const missingPayload = Buffer.from(elf);
  missingPayload.writeUInt32LE(eflFixHuge(), 68);
  assert.throws(() => parseImage('bad.elf', missingPayload), (error) => error.code === 'INVALID_IMAGE');
});

function eflFixHuge() {
  return 0x7fffffff;
}

test('parses Intel HEX records, extended linear addresses, and gaps', () => {
  const text = [
    hexRecord(4, 0x0000, [0x08, 0x00]),
    hexRecord(0, 0x0000, [1, 2, 3, 4]),
    hexRecord(0, 0x0010, [0xaa, 0xbb]),
    hexRecord(1, 0, []),
  ].join('\r\n');
  const image = parseImage('app.hex', Buffer.from(text));
  assert.equal(image.format, 'hex');
  assert.equal(image.totalBytes, 6);
  assert.deepEqual(image.segments.map((s) => [s.address, s.size]), [[0x08000000, 4], [0x08000010, 2]]);
  assert.equal(publicImage(image).metadata.recordBased, true);
});

test('rejects HEX checksum errors, missing EOF, duplicate data, and trailing records', () => {
  const good = [hexRecord(0, 0, [1, 2]), hexRecord(1, 0, [])];
  const badChecksum = `${good[0].slice(0, -2)}00\n${good[1]}`;
  assert.throws(() => parseImage('bad.hex', Buffer.from(badChecksum)), (e) => e.code === 'INVALID_IMAGE');
  assert.throws(() => parseImage('bad.hex', Buffer.from(good[0])), (e) => e.code === 'INVALID_IMAGE');
  const duplicate = [hexRecord(0, 0, [1]), hexRecord(0, 0, [2]), hexRecord(1, 0, [])].join('\n');
  assert.throws(() => parseImage('dup.hex', Buffer.from(duplicate)), (e) => e.code === 'INVALID_IMAGE');
  const afterEof = [...good, hexRecord(0, 2, [3])].join('\n');
  assert.throws(() => parseImage('late.hex', Buffer.from(afterEof)), (e) => e.code === 'INVALID_IMAGE');
});

test('BIN requires an explicit base address and accepts hex or decimal input', () => {
  const bytes = Buffer.from([0xde, 0xad, 0xbe, 0xef]);
  assert.throws(() => parseImage('app.bin', bytes), (error) => error.code === 'BASE_ADDRESS_REQUIRED');
  const image = parseImage('app.bin', bytes, { baseAddress: '0x08000000' });
  assert.equal(image.segments[0].address, 0x08000000);
  assert.equal(image.segments[0].size, 4);
  assert.equal(parseAddress('0x10000000'), 0x10000000);
  assert.equal(parseAddress(4096), 4096);
  assert.throws(() => parseAddress('0x100000000'), (e) => e.code === 'INVALID_REQUEST');
  assert.throws(() => parseAddress('garbage'), (e) => e.code === 'INVALID_REQUEST');
});

test('rejects empty, oversized, and unsupported S-record inputs', () => {
  assert.throws(() => parseImage('empty.bin', Buffer.alloc(0), { baseAddress: 0 }), (e) => e.code === 'INVALID_IMAGE');
  assert.throws(() => parseImage('app.srec', Buffer.from('S0')), (e) => e.code === 'UNSUPPORTED_IMAGE_FORMAT');
  assert.throws(
    () => parseImage('huge.bin', Buffer.alloc(32 * 1024 * 1024 + 1), { baseAddress: 0 }),
    (e) => e.code === 'IMAGE_TOO_LARGE',
  );
});
