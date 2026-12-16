'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { LiveEngine, rate, block } = require('../src/live-engine.cjs');
const { callTool } = require('../src/agent-tools.cjs');

function fixture() {
  const pcm = new Float32Array(rate * 20);
  for (let i = 0; i < pcm.length; i++)
    pcm[i] = Math.sin((Math.floor(i / 2) * 440 * Math.PI * 2) / rate) * 0.2;
  const tracks = [0, 1, 4].map((at, i) => ({
    pcm,
    trackId: String(i).repeat(32),
    gain: 0.7,
    at,
    bpm: 120,
    bars: 1,
  }));
  return new LiveEngine(tracks, { duration: 8, tracks, drums: true, fadeOut: 1, moves: [] });
}
test('recorded frame n and audio sample n * 1764 share the same clock', () => {
  const e = fixture(),
    events = [];
  e.schedule({ op: 'echo', deck: 2, value: 0.2, at: 1.003 });
  for (let i = 0; i < 200; i++) {
    const out = e.render(block, a => events.push(a));
    assert.equal(out.length, block * 2);
    assert.equal(e.head, (i + 1) * block);
    assert.ok(out.every(x => Number.isFinite(x) && Math.abs(x) <= 0.911));
    if (i === 49) assert.ok(Math.abs(e.cross - 0.5) < 0.04);
    if (i === 79) {
      assert.equal(e.cross, 1);
      assert.equal(e.decks[0].playing, false);
      assert.equal(e.decks[0].track.trackId, '2'.repeat(32));
    }
  }
  assert.deepEqual(
    events.map(a => a.frame),
    [0, rate, Math.round(1.003 * rate), 4 * rate],
  );
  assert.equal(e.cross, 0);
  assert.equal(e.decks[1].playing, false);
});
test('manual controls and clock survive arbitrarily sized blocks', () => {
  const e = fixture(),
    b = fixture();
  for (const x of [e, b]) {
    for (const a of [
      { op: 'seek', deck: 1, seconds: 0.3 },
      { op: 'cue', deck: 1, seconds: 0.6 },
      { op: 'jump', deck: 1 },
      { op: 'loop', deck: 1, beats: 1 },
      { op: 'eq', deck: 1, band: 'low', value: -12 },
      { op: 'pad', sound: 'hat', at: 0.2 },
      { op: 'filter', deck: 1, value: 0.7 },
      { op: 'cross', value: 0.25 },
    ])
      x.schedule(a);
  }
  const left = e.render(rate * 0.8);
  const right = Float32Array.from([...b.render(938), ...b.render(rate * 0.8 - 938)]);
  assert.deepEqual(left, right);
  assert.ok(Math.abs(e.state().decks[0].position - 0.9) < 1e-4);
  assert.throws(() => e.schedule({ op: 'pause', at: 0.2, deck: 1 }), /future/);
  assert.throws(() => e.schedule({ op: 'load', trackId: 'bad', deck: 1 }), /track/);
});
test('live commands reject arbitrary paths, invalid times and invalid EQ fields', async () => {
  const player = (name, args) => ({ name, args });
  const call = (op, args) => callTool({ player }, 'subwave_live_' + op, args);
  const set = {
    name: 'Test',
    duration: 10,
    tracks: [{ trackId: 'a'.repeat(32), at: 0, bpm: 120 }],
  };
  const response = await call('start', set);
  assert.equal(response.name, 'live-start');
  assert.equal(response.args.tracks[0].bars, 8);
  await assert.rejects(call('start', { ...set, dir: '/tmp/unsafe' }));
  await assert.rejects(call('start', { ...set, duration: -1 }));
  await assert.rejects(call('move', { action: { deck: 3, op: 'pause' } }));
  await assert.rejects(call('move', { action: { deck: 1, op: 'eq', band: 'track', value: 1 } }));
  await assert.rejects(call('clip', { start: -1 }));
  assert.equal((await call('mark', { label: 'First drop' })).args.action.op, 'mark');
});
test('FM, sampler and ambience mix on the sample clock with bounded tails', () => {
  const e = fixture();
  e.schedule({ op: 'reverb', deck: 1, value: 0.6 });
  e.schedule({ op: 'note', midi: 69, velocity: 0.7, voice: 'fm', at: 0.1, duration: 0.2 });
  e.schedule({
    op: 'sample',
    trackId: e.tracks[1].trackId,
    seconds: 0.2,
    at: 0.12,
    duration: 0.1,
    value: 0.5,
  });
  assert.throws(
    () => e.schedule({ op: 'sample', trackId: e.tracks[0].trackId, seconds: 9, duration: 3 }),
    /beyond/,
  );
  const x = e.render(Math.floor(rate * 0.15));
  assert.equal(e.voices.length, 2);
  assert.ok(x.every(Number.isFinite));
  assert.equal(e.state().decks[0].reverb, 0.6);
  e.render(rate);
  assert.equal(e.voices.length, 0);
});
test('quantization uses the playing deck and reports the exact future sample', () => {
  const e = fixture();
  e.render(1000);
  assert.equal(e.schedule({ op: 'pad', sound: 'kick', quantize: 'beat' }), rate / 2);
  assert.equal(e.schedule({ op: 'pad', sound: 'hat', quantize: 'bar' }), rate * 2);
  assert.throws(() => e.schedule({ op: 'pause', deck: 1, at: 1, quantize: 'bar' }), /either/);
});
test('stereo rack audio enters the recorded master before the limiter', () => {
  const e = fixture(),
    ref = fixture();
  for (const x of [e, ref]) x.render(rate * 0.6);
  const rack = new Float32Array(block * 2 + 4);
  rack[0] = 2;
  rack[1] = -2;
  const out = e.render(block, undefined, rack);
  const base = ref.render(block);
  assert.ok(out[0] > base[0] && out[1] < base[1]);
  assert.ok(out.every(x => Math.abs(x) < 0.911));
  assert.deepEqual(out.slice(2), base.slice(2));
  assert.throws(() => e.schedule({ op: 'instrument', instrument: 'pads', midi: 52 }));
});
