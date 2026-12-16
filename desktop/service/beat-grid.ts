// The decoder supplies mono PCM at 8 kHz. Keep only attacks so sustained
// pitched notes don't count as a pulse. A bin is 5 ms throughout.
type Attack = { t: number; weight: number };
const hop = 40;
const fps = 8000 / hop;

function attacks(pcm: Buffer): Attack[] {
  const flux: number[] = [];
  let low = 0,
    prev = 0;
  const means = [0, 0, 0];
  for (let i = 0; i + hop * 2 <= pcm.length; i += hop * 2) {
    let bass = 0,
      wide = 0,
      high = 0;
    for (let j = i; j < i + hop * 2; j += 2) {
      const value = pcm.readInt16LE(j) / 32768;
      low += 0.12 * (value - low);
      bass += low * low;
      wide += value * value;
      high += (value - prev) ** 2;
      prev = value;
    }
    let rise = 0;
    [bass, wide, high].forEach((energy, k) => {
      const level = Math.sqrt(energy / hop);
      // Compress the loudness range but avoid amplifying noise in quiet intros.
      rise += ([1.5, 1, 0.55][k] * Math.max(0, level - 1.22 * means[k])) / (0.06 + means[k]);
      means[k] += 0.28 * (level - means[k]);
    });
    flux.push(Math.sqrt(rise));
  }
  const found: Attack[] = [];
  for (let t = 0; t < flux.length; t++) {
    const weight = flux[t];
    if (weight < 0.16) continue;
    const prev = found.at(-1);
    if (prev && t - prev.t < 15) {
      if (weight > prev.weight) found[found.length - 1] = { t, weight };
    } else found.push({ t, weight });
  }
  return found;
}

// Fold onset times at candidate tempos. Reward grids supported by many
// distinct beats as well as high energy. This penalizes half/double time.
export function detectBeatGrid(pcm: Buffer) {
  const events = attacks(pcm);
  if (events.length < 8) return null;
  const total = events.reduce((sum, a) => sum + a.weight, 0);
  const span = events.at(-1)!.t - events[0].t;
  if (span < fps * 3) return null;
  let score = 0,
    period = 0,
    phase = 0;
  const bins = new Float64Array(200);
  for (let tenth = 650; tenth <= 1900; tenth++) {
    const step = (600 * fps) / tenth,
      count = Math.round(step);
    bins.fill(0);
    for (const a of events) {
      const bin = Math.round(((a.t % step) / step) * count) % count;
      bins[bin] += a.weight;
    }
    for (let b = 0; b < count; b++) {
      if (!bins[b]) continue;
      let sum = bins[b];
      for (let k = 1; k <= 8; k++)
        sum += (1 - k / 9) * (bins[(b + k) % count] + bins[(b - k + count) % count]);
      const rank = sum / Math.sqrt(step);
      if (rank > score) {
        score = rank;
        phase = (b * step) / count;
        period = step;
      }
    }
  }
  // Refine the tempo and intercept against the actual onsets.
  let w = 0,
    x = 0,
    y = 0,
    xx = 0,
    xy = 0,
    hits = 0;
  for (const a of events) {
    const beat = Math.round((a.t - phase) / period);
    if (Math.abs(a.t - (phase + beat * period)) > 6) continue;
    const v = a.weight;
    w += v;
    x += beat * v;
    y += a.t * v;
    xx += beat * beat * v;
    xy += beat * a.t * v;
    hits++;
  }
  if (hits < 8 || hits < (0.45 * span) / period || w < 0.29 * total || xx * w <= x * x) return null;
  period = (xy * w - x * y) / (xx * w - x * x);
  phase = (y - x * period) / w;
  const bpm = (60 * fps) / period;
  if (!Number.isFinite(bpm) || bpm < 64 || bpm > 191) return null;
  // Prefer the common integer tempo when the fit is within measurement noise.
  const tempo = Math.abs(bpm - Math.round(bpm)) < 0.045 ? Math.round(bpm) : +bpm.toFixed(2);
  const offset = ((phase % period) + period) % period;
  return { bpm: tempo, offset: offset > period - 1 ? 0 : +(offset / fps).toFixed(4) };
}

// Use the same onset detector as the tempo fit, but count distinct hits at
// the actual source beats. A good grid near the intro can run into speech.
export function beatHits(pcm: Buffer, start: number, grid: { bpm: number; offset: number } | null) {
  if (!grid) return [];
  const period = 60 / grid.bpm;
  const hits = new Set<number>();
  for (const { t } of attacks(pcm)) {
    const seconds = start + t / fps - grid.offset;
    const beat = Math.round(seconds / period);
    if (Math.abs(seconds - beat * period) <= 0.035) hits.add(beat);
  }
  return [...hits];
}
