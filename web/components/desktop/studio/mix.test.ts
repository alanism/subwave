import { strict as assert } from 'node:assert';
import test from 'node:test';
import { applyProposal, loadMix, planMix, revise, parseRequest, setSteady } from './mix';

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

const pair = loadMix({ name: 'Check', trackIds: ['a', 'b'] });
const source = songs.slice(0, 2).map(song => ({ ...song, duration: 176 }));
function measured(bpm = 120) {
  return {
    grid: bpm ? { bpm, offset: 0 } : null,
    gain: 1,
    later: false,
    edges: {
      head: Array<number>(480).fill(-15),
      tail: Array<number>(1440).fill(-15),
      start: 32,
      hits: Array.from({ length: 352 }, (_, i) => i),
    },
  };
}

test('an unsupported outro is flagged until the earlier grid cue is accepted', () => {
  const a = measured(),
    b = measured();
  a.edges.hits = a.edges.hits.slice(0, 210);
  const original = planMix(source, [a, b], pair.joins);
  assert.equal(original.transitions[0]?.matched, false);
  assert.equal(original.transitions[0]?.review?.weakExit, true);
  const fixed = planMix(source, [a, b], setSteady(pair, true).joins);
  assert.ok(fixed.seconds < original.seconds - 60);
  assert.equal(fixed.transitions[0]?.matched, true);
  assert.equal(fixed.transitions[0]?.review?.flagged, false);
  assert.equal(fixed.seconds, fixed.tracks[0]!.seconds + fixed.tracks[1]!.seconds - 8);
  b.edges.hits = [];
  assert.equal(planMix(source, [a, b], setSteady(pair, true).joins).transitions[0]?.matched, false);
});
test('351 beats cannot label the overlap on beat four as aligned', () => {
  const info = [measured(), measured()];
  const old = planMix(source, info, pair.joins);
  assert.equal(old.transitions[0]?.time, 335 * 0.5);
  assert.equal(old.transitions[0]?.review?.offBar, 3);
  const fixed = planMix(source, info, setSteady(pair, true).joins);
  assert.equal(fixed.transitions[0]?.time, 332 * 0.5);
  assert.equal(fixed.transitions[0]?.matched, true);
});
test('a quiet outro gets an earlier fade, bounded gain and a reversible edit', () => {
  const a = measured(0),
    b = measured(0);
  a.edges.tail.fill(-28.3, 1040);
  const original = planMix(source, [a, b], pair.joins);
  assert.ok(Math.abs(original.transitions[0]!.review!.change! - 13.3) < 0.01);
  const steady = setSteady(pair, true);
  assert.equal(revise(steady, { transition: 1, style: 'short' }).joins[0]?.steady, false);
  assert.equal(applyProposal(steady, { style: 'long' }, [a, b]).joins[0]?.steady, false);
  const fixed = planMix(source, [a, b], steady.joins);
  assert.ok(fixed.seconds < original.seconds - 30);
  assert.ok(Math.abs(fixed.tracks[1]!.introDb ?? 0) <= 3);
  assert.equal(fixed.transitions[0]?.review?.flagged, false);
  assert.deepEqual(planMix(source, [a, b], setSteady(steady, false).joins), original);
  const locked = revise(steady, { transition: 1, locked: true });
  assert.deepEqual(setSteady(locked, false).joins, locked.joins);
  assert.equal(applyProposal(steady, { last: 1 }, [a, b]).joins[0]?.steady, false);
  a.edges.tail.fill(-28.3);
  const unresolved = planMix(source, [a, b], steady.joins);
  assert.equal(unresolved.tracks[1]?.introDb, -3);
  assert.equal(unresolved.transitions[0]?.review?.flagged, true);
});
test('insufficient windows and silent passages stay unmeasured', () => {
  const a = measured(0),
    b = measured(0);
  for (const head of [[], Array(480).fill(-120)]) {
    b.edges.head = head;
    const plan = planMix(source, [a, b], setSteady(pair, true).joins);
    assert.equal(plan.transitions[0]?.review?.flagged, true);
    assert.equal(plan.transitions[0]?.review?.change, null);
    assert.equal(plan.tracks[1]?.introDb, undefined);
  }
});
test('do not silently apply part of a duration or vocal exclusion request', () => {
  assert.throws(
    () => parseRequest('Use long fades for dinner and skip songs with lyrics', songs),
    /vocals/,
  );
  assert.throws(() => parseRequest('90-minute focus mix, no vocals', songs), /vocals.*duration/);
});
