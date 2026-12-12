import { strict as assert } from 'node:assert';
import test from 'node:test';
import { loopWindow, matchTempo, phaseError } from './beat-sync';

const lead = { bpm: 120, offset: 0.125 },
  follow = { bpm: 128, offset: 0.205 };
test('Match uses the moving master and chooses the closest beat even across phase zero', () => {
  assert.equal(matchTempo(lead, 1, follow), -6.25);
  assert.equal(matchTempo(lead, 1.1, follow), 3.125);
  assert.equal(matchTempo(lead, 1, { bpm: 72, offset: 0 }), null);
  const seek = phaseError(lead.offset + 10.49, lead, follow.offset + 0.01, follow);
  assert.ok(seek < 0 && Math.abs(seek) < 0.02);
  for (const elapsed of [0, 1, 16, 180]) {
    const error = phaseError(
      lead.offset + 10.49 + elapsed,
      lead,
      follow.offset + 0.01 + seek + (elapsed * 120) / 128,
      follow,
    );
    assert.ok(Math.abs(error) < 1e-10);
  }
});
test('Snap respects the downbeat offset, bars scale with BPM, exact seconds stay exact', () => {
  assert.deepEqual(loopWindow(0, 4, true, true, follow), { start: 0.205, duration: 7.5 });
  assert.equal(loopWindow(0, 4, false, true, { ...follow, offset: 0.44 })?.start, 0.44);
  for (const size of [4, 8, 12, 16, 32]) {
    assert.deepEqual(loopWindow(1.125, size, false, false, follow), {
      start: 1.125,
      duration: size,
    });
    assert.equal(loopWindow(1.125, size, false, true, follow)?.duration, size);
    assert.equal(loopWindow(1.125, size, false, true, null)?.duration, size);
  }
  assert.equal(loopWindow(0, 4, true, true, null), null);
});
