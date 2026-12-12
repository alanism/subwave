'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, readFile, rm } = require('node:fs/promises');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const vm = require('node:vm');
const { createInstrument } = require('../src/fm1.cjs');

async function profile(t, request) {
  const dir = await mkdtemp(join(tmpdir(), 'studio-fm1-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return createInstrument(dir, request);
}

test('only catalogued and verified FM-1 images reach the emulator', async t => {
  let downloads = 0;
  const local = await profile(t, async url => {
    downloads++;
    assert.equal(
      url,
      'https://github.com/joakimeriksson/fm1-sid/releases/download/v0.4/fm1-sid-0.4.fwsc',
    );
    return new Response('wrong firmware');
  });
  await assert.rejects(local.load('../stock'), /Unknown/);
  await assert.rejects(local.load('constructor'), /Unknown/);
  const requests = [local.load('sid'), local.load('sid')];
  for (const result of await Promise.allSettled(requests))
    assert.match(result.reason.message, /integrity/);
  assert.equal(downloads, 1);
  await assert.rejects(local.load('sid'), /integrity/);
  assert.equal(downloads, 2);
});

test('FM-1 saves are per image and contain complete, distinct, aligned sectors only', async t => {
  const local = await profile(t);
  assert.equal((await local.load('stock')).sectors, null);
  const valid = new Uint8Array(4100);
  valid[4099] = 62;
  await local.save('stock', valid);
  await local.save('sid', new Uint8Array(0));
  await assert.rejects(local.save('stock', valid.subarray(1)), /Invalid/);
  await assert.rejects(local.save('stock', new Uint8Array(8200)), /sector/);
  for (const address of [1, 1048576]) {
    const bad = valid.slice();
    new DataView(bad.buffer).setUint32(0, address, true);
    await assert.rejects(local.save('stock', bad), /sector/);
  }
  assert.deepEqual((await local.load('stock')).sectors, valid);
});

test('bundled stock firmware plays and records an actual note without network access', async t => {
  const local = await profile(t, () => {
    throw new Error('unexpected network request');
  });
  const { wasm, bank } = await local.engine();
  const { image } = await local.load('stock');
  assert.equal(bank.length, 128 * 128);
  const sectors = Buffer.alloc(4 * 4100);
  for (let i = 0; i < 4; i++) {
    sectors.writeUInt32LE(0xee000 + 4096 * i, 4100 * i);
    sectors.set(bank.subarray(4096 * i, 4096 * (i + 1)), 4100 * i + 4);
  }
  // Run the shipped worklet with a minimal in-memory AudioWorklet message port.
  const source = await Promise.all(
    ['worklet.js', 'recorder.js'].map(f => readFile(join(__dirname, '../assets/fm1', f), 'utf8')),
  );
  let Instrument,
    listener,
    peak = 0,
    done = false,
    frames = 0,
    screen = false;
  const port = {
    addEventListener(_, fn) {
      listener = fn;
    },
    postMessage(m) {
      if (m.type === 'error') assert.fail(m.message);
      if (m.type === 'frame' && m.lcd?.some(x => x)) screen = true;
      if (m.type !== 'pcm') return;
      for (const sample of m.samples) peak = Math.max(peak, Math.abs(sample));
      frames += m.samples.length / 2;
      done = m.done;
    },
  };
  vm.runInNewContext(source.join('\n'), {
    AudioWorkletProcessor: class {
      port = port;
    },
    sampleRate: 44100,
    registerProcessor(name, ctor) {
      if (name === 'subwave-fm1') Instrument = ctor;
    },
  });
  const device = new Instrument();
  await port.onmessage({
    data: { type: 'boot', seq: 1, wasm, package: image.buffer, sectors, mhz: 100 },
  });
  const channels = [new Float32Array(128), new Float32Array(128)];
  for (let i = 0; i < 640; i++) {
    if (i === 415) {
      listener({ data: { type: 'record' } });
      await port.onmessage({ data: { type: 'midi', bytes: [0x91, 60, 112] } });
    }
    if (i === 590) await port.onmessage({ data: { type: 'midi', bytes: [0x81, 60, 0] } });
    device.process([], [channels]);
  }
  listener({ data: { type: 'finish' } });
  assert.ok(screen);
  assert.ok(done);
  assert.equal(frames, (640 - 415) * 128);
  assert.ok(peak > 100, 'expected FM-1 piano audio');
});
