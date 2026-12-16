'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { grid, key, harmony, planSet } = require('../src/musical.cjs');
const { callTool } = require('../src/agent-tools.cjs');

test('grid locks to accented pulses and preserves corrections', () => {
  const flux = Array.from({ length: 6000 }, (_, i) => (i % 200 === 20 ? 3 : i % 50 === 20 ? 1 : 0));
  const detected = grid(flux);
  assert.equal(detected.bpm, 120);
  assert.ok(Math.abs(detected.downbeat - 0.2) < 0.02);
  assert.ok(detected.confidence > 0.7);
  const pinned = grid(flux, { bpm: 119.7, downbeat: 0 });
  assert.equal(pinned.downbeat, 0);
  assert.equal(pinned.bpm, 119.7);
  assert.ok(pinned.corrected);
  assert.throws(() => grid(flux.fill(0)), /No clear beat/);
});
test('key and relative minor share a position on the circle of fifths', () => {
  const c = key([7, 1, 3, 2, 5, 4, 2, 6, 2, 4, 2, 3]);
  assert.equal(c.name, 'C major');
  assert.equal(harmony(c, { root: 9, minor: true }), 0);
  assert.equal(harmony(c, { root: 7 }), 1);
});
test('a timed plan fits the library, triggers all panels and passes live start validation', async () => {
  const rows = [120, 100].map((bpm, i) => ({
    bpm,
    downbeat: 0.1,
    duration: 120,
    title: 'Song ' + i,
    trackId: String(i).repeat(32),
    confidence: 0.9,
    key: { root: 0 },
    energy: -18,
    introVocal: 0.8,
    sections: Array.from({ length: 6 }, (_, j) => ({
      at: 0.1 + (j * 1920) / bpm,
      vocal: 0.6,
      entryVocal: 0.7,
      section: 'verse',
    })),
    accents: Array(60).fill([0, 4]),
  }));
  const { tracks, moves, duration, joins } = planSet(rows, { duration: 180 });
  assert.equal(tracks[0].bpm, 100);
  assert.equal(planSet(rows, { duration, keepOrder: true }).tracks[0].bpm, 120);
  assert.equal(joins[0].review, true);
  assert.ok(tracks[1].at + 120 - tracks[1].offset >= duration);
  assert.throws(() => planSet(rows, { duration: 240 }), /another song/);
  assert.deepEqual([...new Set(moves.map(m => m.instrument))].sort(), [
    'fm1',
    'keys',
    'pads',
    'synth',
  ]);
  assert.ok(moves.every(m => m.at + m.duration < duration));
  const player = (_, args) => args;
  const plan = await callTool({ player }, 'subwave_live_start', {
    name: 'Session',
    duration,
    tracks,
    moves,
  });
  assert.equal(plan.moves.length, moves.length);
  await assert.rejects(
    callTool({ player }, 'subwave_live_move', {
      action: { op: 'level', instrument: 'pads', value: 2 },
    }),
  );
});
