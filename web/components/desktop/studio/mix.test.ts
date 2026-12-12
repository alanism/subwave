import { strict as assert } from 'node:assert';
import test from 'node:test';
import { applyProposal, loadMix, planMix, revise, parseRequest } from './mix';

const set = loadMix({ name: 'House', trackIds: ['a', 'b', 'c', 'd', 'e', 'f'] });
const songs = set.ids.map(id => ({ id, title: id === 'f' ? 'Together Again' : id, duration: 400 }));
const data = [114, 118, 123, 124, 125, 123].map(bpm => ({
  grid: { bpm, offset: 0.14 },
  gain: 1,
  later: false,
}));
test('five joins have beat-aligned overlaps, rate bounds and continuous cue positions', () => {
  const plan = planMix(songs, data, set.joins);
  assert.equal(plan.transitions.length, 5);
  for (const t of plan.transitions) assert.ok(Math.abs((t.seconds * plan.bpm) / 60 - 16) < 0.001);
  assert.ok(
    Math.abs(plan.seconds - plan.tracks.reduce((v, t) => v + t.seconds - t.overlap, 0)) < 1 / 44100,
  );
  const edited = applyProposal(set, parseRequest('Shorten transition 3', songs), data);
  const after = planMix(songs, data, edited.joins);
  assert.deepEqual(
    after.transitions.map(t => t.bars),
    [4, 4, 2, 4, 4],
  );
  const locked = revise(set, { transition: 3, locked: true });
  assert.throws(() => applyProposal(locked, { transition: 3, style: 'short' }, data));
  assert.equal(applyProposal(locked, { style: 'long' }, data).joins[2]?.style, 'smooth');
  assert.throws(() => applyProposal(set, { last: 19 }, data));
  assert.equal(
    applyProposal(
      set,
      parseRequest('Rising tempo, finish with Together Again', songs),
      data,
    ).ids.at(-1),
    'f',
  );
});
test('unknown grids and large stretches fall back to fades', () => {
  const plan = planMix(songs, [{ grid: null, gain: 1, later: false }, ...data.slice(1)], set.joins);
  assert.equal(plan.transitions[0]?.matched, false);
  assert.equal(plan.tracks[0]?.rate, 1);
  assert.throws(() => loadMix({ name: 'one', trackIds: ['a'] }));
});
