export type BeatGrid = { bpm: number; offset: number };
export const tempoLimit = 35;

export function loopWindow(
  start: number,
  size: number,
  bars: boolean,
  snap: boolean,
  grid: BeatGrid | null,
) {
  if (bars && !grid) return null;
  const step = grid ? 60 / grid.bpm : 0;
  let first = start;
  if (grid && snap) {
    const n = Math.round((start - grid.offset) / step);
    first = grid.offset + n * step;
    if (first < -0.001) first += step;
  }
  return { start: Math.max(0, first), duration: bars ? size * step * 4 : size };
}

// Both times are native source positions (pre-fader). Return the smallest
// signed seek in follower seconds, never a jump to the other track's timeline.
export function phaseError(leadTime: number, lead: BeatGrid, followTime: number, follow: BeatGrid) {
  const beats =
    ((leadTime - lead.offset) * lead.bpm) / 60 - ((followTime - follow.offset) * follow.bpm) / 60;
  return ((beats - Math.round(beats)) * 60) / follow.bpm;
}
export function matchTempo(lead: BeatGrid, speed: number, follow: BeatGrid) {
  const percent = ((lead.bpm * speed) / follow.bpm - 1) * 100;
  return Math.abs(percent) <= tempoLimit + 1e-6 ? percent : null;
}
