import { strict as assert } from 'node:assert';
import test from 'node:test';
import { displayColors } from './instruments/fm1-panel';
import { oled } from './instruments/synth-finish';
import { changes, dx7Bank, stereoWave, stockSectors, voiceNames } from './fm1-data';

test('FM-1 accepts packed DX7 banks and verifies both framing and Yamaha checksum', () => {
  const raw = new Uint8Array(4096);
  raw.set(new TextEncoder().encode('SUB WAVE  '), 118);
  assert.equal(voiceNames(dx7Bank(raw))[0], 'SUB WAVE');
  assert.equal(voiceNames(raw)[1], 'Untitled');
  const syx = new Uint8Array([
    0xf0,
    0x43,
    0x0f,
    9,
    32,
    0,
    ...raw,
    -raw.reduce((n, b) => n + b, 0) & 127,
    0xf7,
  ]);
  assert.deepEqual(dx7Bank(syx), raw);
  for (const at of [0, 1, 3, 4, 5, 201, 4102, 4103]) {
    const bad = syx.slice();
    bad[at]! ^= 1;
    assert.throws(() => dx7Bank(bad), /32-voice/);
  }
  syx[4102]! |= 128;
  assert.throws(() => dx7Bank(syx), /32-voice/);
  assert.throws(() => dx7Bank(raw.subarray(1)), /32-voice/);
  raw[42] = 128;
  assert.throws(() => dx7Bank(raw), /32-voice/);
});

test('FM-1 stock overlays keep device settings and bank edits outside the replaced bank', () => {
  const base = new Uint8Array(1048576);
  const current = base.slice();
  current[6] = 7;
  current[0xee000] = 19;
  current[0xf1000 + 4095] = 23;
  const saved = changes(base, current);
  assert.equal(saved.length, 3 * 4100);
  assert.equal(changes(current, current).length, 0);
  assert.throws(() => changes(base, current.subarray(1)));
  const factory = new Uint8Array(4 * 4096).fill(3);
  const restored = stockSectors(factory, saved);
  assert.equal(restored[4], 19);
  const imported = stockSectors(factory, restored, new Uint8Array(4096).fill(55));
  assert.equal(imported.length, 5 * 4100);
  assert.equal(new DataView(imported.buffer).getUint32(0, true), 0xee000);
  assert.equal(imported[4], 55);
  assert.equal(imported[4100 + 4], 3);
  assert.equal(imported[4 * 4100 - 1], 23);
  assert.equal(imported[4 * 4100 + 4 + 6], 7);
  assert.equal(factory[0], 3);
});

test('FM-1 take contains interleaved 44.1 kHz signed stereo PCM including a partial last chunk', () => {
  const first = new Int16Array([99, -100, 300, 32767, -32768]);
  const wave = Buffer.from(stereoWave([first.subarray(1), new Int16Array([5, -8])]));
  assert.equal(wave.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wave.toString('ascii', 8, 16), 'WAVEfmt ');
  assert.equal(wave.readUInt32LE(4), wave.length - 8);
  assert.equal(wave.readUInt16LE(22), 2);
  assert.equal(wave.readUInt32LE(24), 44100);
  assert.equal(wave.readUInt16LE(34), 16);
  assert.equal(wave.readUInt32LE(40), 12);
  assert.equal(wave.readInt16LE(44), -100);
  assert.equal(wave.readInt16LE(54), -8);
});

test('FM-1 maps V15 ink, field and scope to the Synth palette while preserving color-coded displays', () => {
  const pixels = (stock: boolean) => {
    const bytes = new Uint8Array(displayColors(stock).buffer);
    return (pixel: number) => Array.from(bytes.subarray(pixel * 4, pixel * 4 + 3));
  };
  const v15 = pixels(true),
    raw = pixels(false);
  assert.deepEqual(v15(0), oled.ink);
  assert.deepEqual(v15(0x7bcf), oled.background);
  assert.deepEqual(v15(0xffe0), oled.trace);
  // A partially covered pixel should still have a blue hue.
  const [r, g, b] = v15(0x9ccb);
  assert.ok(r! < g! && g! < b!);
  assert.deepEqual(v15(0x05ec), raw(0x05ec));
  assert.deepEqual(raw(0xffe0), [255, 255, 0]);
  assert.deepEqual(raw(0), [0, 0, 0]);
});
