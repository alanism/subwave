'use strict';
// 8 kHz stereo, 10 ms transient envelope and a 128 ms spectral hop.
const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const sum = a => a.reduce((s, v) => s + v, 0),
  avg = a => sum(a) / Math.max(1, a.length),
  round = x => Math.round(x * 1000) / 1000;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const db = p => 10 * Math.log10(p + 1e-10);
function dot(x, y) {
  return x.reduce((s, v, i) => s + v * y[i], 0);
}
function norm(a) {
  const m = Math.sqrt(dot(a, a)) || 1;
  return a.map(v => v / m);
}
function fft(a, b) {
  const n = a.length;
  for (let i = 1, j = 0; i < n; i++) {
    let k = n >> 1;
    for (; j & k; k >>= 1) j ^= k;
    j ^= k;
    if (i < j) {
      const v = a[i];
      a[i] = a[j];
      a[j] = v;
    }
  }
  for (let k = 1; k < n; k *= 2) {
    const c = Math.cos(Math.PI / k),
      s = -Math.sin(Math.PI / k);
    for (let i = 0; i < n; i += 2 * k) {
      let u = 1,
        v = 0;
      for (let j = i; j < i + k; j++) {
        const x = u * a[j + k] - v * b[j + k],
          y = v * a[j + k] + u * b[j + k];
        a[j + k] = a[j] - x;
        b[j + k] = b[j] - y;
        a[j] += x;
        b[j] += y;
        const p = u * c - v * s;
        v = v * c + u * s;
        u = p;
      }
    }
  }
}
function key(chroma) {
  const profiles = [
    [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
    [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17],
  ];
  const center = x => norm(x.map(v => v - avg(x)));
  const c = center(chroma),
    scores = [];
  for (let i = 0; i < 12; i++)
    for (let m = 0; m < 2; m++) {
      const p = center(profiles[m]);
      scores.push({
        root: i,
        minor: !!m,
        name: names[i] + (m ? ' minor' : ' major'),
        score: dot(
          c,
          p.map((_, j) => p[(j - i + 12) % 12]),
        ),
      });
    }
  scores.sort((a, b) => b.score - a.score);
  const best = scores[0];
  return { ...best, score: round(best.score), margin: round(best.score - scores[1].score) };
}
function grid(flux, override = {}) {
  const peaks = [];
  let power = 0;
  for (let i = 2; i < flux.length - 2; i++)
    if (flux[i] > 0 && flux[i] >= flux[i - 1] && flux[i] > flux[i + 1]) {
      peaks.push([i, flux[i]]);
      power += flux[i];
    }
  if (!power && !override.bpm) throw Error('No clear beat. Provide a BPM and first downbeat.');
  function fit(bpm) {
    const step = 6000 / bpm;
    const bins = new Float64Array(64);
    for (const [i, v] of peaks) bins[Math.round(((i / step) % 1) * 64) % 64] += v;
    let score = -1,
      phase = 0;
    for (let i = 0; i < 64; i++) {
      let w = 0;
      for (let j = -5; j <= 5; j++) w += (bins[(i + j + 64) % 64] * (6 - Math.abs(j))) / 6;
      if (w > score) {
        score = w;
        phase = (i / 64) * step;
      }
    }
    return { bpm, phase, score: (score / Math.max(power, 1e-8)) * Math.sqrt(110 / bpm) };
  }
  let best = fit(override.bpm || 80);
  if (!override.bpm) {
    for (let i = 700; i <= 1750; i++) {
      const f = fit(i / 10);
      if (f.score > best.score) best = f;
    }
    const base = best.bpm;
    for (let j = -12; j <= 12; j++) {
      const f = fit(base + j / 100);
      if (f.score > best.score) best = f;
    }
  }
  const bpm =
    override.bpm ?? (Math.abs(best.bpm - Math.round(best.bpm)) < 0.035 ? Math.round(best.bpm) : best.bpm);
  const step = 6000 / bpm,
    phase = fit(bpm).phase;
  let bars = [0, 0, 0, 0];
  const hits = new Set();
  for (const [i, v] of peaks) {
    const n = Math.round((i - phase) / step);
    if (n >= 0 && Math.abs(i - phase - n * step) < 4) {
      bars[n % 4] += v;
      hits.add(n);
    }
  }
  const start = bars.indexOf(Math.max(...bars)) * step + phase;
  return {
    bpm: round(bpm),
    downbeat: override.downbeat ?? round(start / 100),
    confidence: round(clamp((0.55 * hits.size * step) / flux.length + 0.45 * clamp((best.score - 0.09) * 4))),
    corrected: !!override.bpm || override.downbeat != null,
  };
}
function analyze(pcm, override = {}) {
  const samples = pcm.length >> 1,
    mono = new Float32Array(samples),
    flux = [];
  let bass = 0,
    prev = 0,
    last = 0,
    total = 0;
  for (let i = 0; i < samples - 80; i += 80) {
    let p = 0,
      h = 0,
      l = 0;
    for (let j = i; j < i + 80; j++) {
      const a = pcm[j * 2] / 32768,
        b = pcm[j * 2 + 1] / 32768,
        v = (a + b) * 0.5;
      mono[j] = v;
      bass += 0.11 * (v - bass);
      l += bass * bass;
      h += (v - last) ** 2;
      last = v;
      p += v * v;
      total += (a * a + b * b) / 2;
    }
    const e = Math.log1p(p * 10) + Math.log1p(l * 12) + Math.log1p(h * 60);
    flux.push(Math.max(0, e - prev));
    prev = e;
  }
  const beat = grid(flux, override),
    bar = 240 / beat.bpm;
  if (beat.downbeat >= samples / 8000) throw Error('Downbeat exceeds song duration');
  const n = 2048,
    hann = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  const a = new Float64Array(n),
    b = new Float64Array(n),
    chroma = Array(12).fill(0),
    frames = [];
  for (let i = 0; i + n < samples; i += 1024) {
    let p = 0,
      side = 0;
    for (let j = 0; j < n; j++) {
      const v = mono[i + j];
      a[j] = v * hann[j];
      p += v * v;
      side += (pcm[2 * (i + j)] / 32768 - v) ** 2;
    }
    b.fill(0);
    fft(a, b);
    const pitch = Array(12).fill(0);
    let mid = 0,
      all = 0;
    for (let j = 12; j < 900; j++) {
      const mag = a[j] ** 2 + b[j] ** 2;
      all += mag;
      if (j >= 67 && j < 740) mid += mag;
      if (j < 330 && mag > a[j - 1] ** 2 + b[j - 1] ** 2 && mag > a[j + 1] ** 2 + b[j + 1] ** 2) {
        const pc = (Math.round(69 + 12 * Math.log2((j * 8000) / n / 440)) + 120) % 12;
        pitch[pc] += Math.sqrt(mag);
      }
    }
    const f = norm(pitch);
    f.forEach((v, k) => (chroma[k] += v));
    frames.push({
      t: i / 8000,
      p: p / n,
      pitch: f,
      v: (clamp((mid / (all + 1e-9) - 0.15) * 1.6) * p) / (p + side + 1e-8),
    });
  }
  const duration = samples / 8000,
    sections = [];
  for (let start = beat.downbeat; start < duration - 1; start += bar * 8) {
    const window = frames.filter(f => f.t >= start && f.t < start + bar * 8);
    if (!window.length) continue;
    const spectrum = norm(chroma.map((_, i) => sum(window.map(f => f.pitch[i]))));
    const lead = window.slice(0, 32);
    sections.push({
      at: round(start),
      energy: round(db(avg(window.map(f => f.p)))),
      vocal: round(avg(window.map(f => f.v))),
      entryVocal: round(avg(lead.map(f => f.v))),
      spectrum,
      key: key(spectrum).name,
    });
  }
  const median = sections.map(s => s.energy).sort((a, b) => a - b)[Math.floor(sections.length / 2)] || -18;
  for (const [i, s] of sections.entries()) {
    const recurrence = sections.some(
      (v, j) =>
        Math.abs(i - j) >= 2 && dot(s.spectrum, v.spectrum) > 0.986 && Math.abs(s.energy - v.energy) < 2,
    );
    s.section =
      i === 0
        ? 'intro'
        : i === sections.length - 1
          ? 'outro'
          : s.energy < median - 3
            ? 'breakdown'
            : recurrence && s.energy >= median - 0.5
              ? 'chorus'
              : s.energy > median + 1
                ? 'lift'
                : 'verse';
    s.energyIndex = round(clamp((s.energy + 28) / 20));
  }
  for (const s of sections) delete s.spectrum;
  const accents = [];
  for (let t = beat.downbeat; t < duration - 0.5; t += bar) {
    const fragment = frames.filter(f => f.t >= t && f.t < t + bar * 0.72);
    const pc = chroma.map((_, i) => sum(fragment.map(f => f.pitch[i])));
    const notes = pc.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v);
    const root = notes[0].i;
    const harmony =
      notes.find(n => [3, 4, 5, 7, 8, 9].includes((12 + n.i - root) % 12))?.i ?? (root + 7) % 12;
    accents.push([root, harmony]);
  }
  const short = frames.filter(f => f.t < 8);
  return {
    accents,
    duration: round(duration),
    ...beat,
    key: key(chroma),
    rmsDb: round(db(total / samples)),
    energy: round(median),
    vocal: round(avg(frames.map(f => f.v))),
    introVocal: round(avg(short.map(f => f.v))),
    sections,
  };
}
function harmony(a, b) {
  const x = (a.root + (a.minor ? 3 : 0)) * 7,
    y = (b.root + (b.minor ? 3 : 0)) * 7;
  const dist = Math.abs(x - y) % 12;
  return Math.min(dist, 12 - dist);
}
function planSet(rows, { duration, curve = 'rise', keepOrder = false, bars = 8 }) {
  const remaining = rows.slice(),
    order = [];
  const target = i =>
    curve === 'rise' ? i : curve === 'fall' ? 1 - i : curve === 'peak' ? 1 - Math.abs(2 * i - 1) : 0.5;
  const tempos = rows.map(r => r.bpm),
    lo = Math.min(...tempos),
    hi = Math.max(...tempos);
  while (remaining.length) {
    const prev = order.at(-1),
      f = target(order.length / Math.max(1, rows.length - 1));
    function cost(t) {
      const energy = clamp((t.energy + 22) / 12),
        tempo = (t.bpm - lo) / Math.max(1, hi - lo);
      return (
        Math.abs(tempo - f) * 4 +
        Math.abs(energy - f) * 0.8 +
        (prev ? Math.abs(Math.log(t.bpm / prev.bpm)) * 14 + harmony(t.key, prev.key) * 0.13 : 0)
      );
    }
    if (!keepOrder) remaining.sort((a, b) => cost(a) - cost(b));
    order.push(remaining.shift());
  }
  const tracks = [],
    joins = [],
    length = order.reduce(
      (v, t, i) => v + t.duration - t.downbeat - (order[i + 1] ? (bars * 240) / order[i + 1].bpm : 0),
      0,
    );
  if (length < duration) throw Error('Add another song or reduce the requested duration or overlap.');
  let at = 0,
    capacity = length;
  for (const [i, t] of order.entries()) {
    const next = order[i + 1],
      offset = t.downbeat;
    tracks.push({
      trackId: t.trackId,
      title: t.title,
      artist: t.artist,
      at: round(at),
      bpm: t.bpm,
      offset,
      db: round(clamp(-17 - t.energy, -10, 2)),
      bars,
    });
    if (!next) break;
    const overlap = (bars * 240) / next.bpm,
      available = t.duration - offset - overlap - 1;
    capacity -= available + 1;
    const lower = Math.max(0, duration - at - capacity + 1, i ? (bars * 240) / t.bpm : 0);
    const upper = Math.min(available, duration - at - overlap - 1);
    const ideal = ((duration - at) * available) / (capacity + available);
    const choices = t.sections.slice(1).filter(s => s.at - offset >= lower && s.at - offset <= upper);
    const score = s =>
      Math.abs(s.at - offset - ideal) +
      next.introVocal * s.entryVocal * 40 +
      (s.section === 'chorus' ? 5 : 0);
    let choice = choices.sort((a, b) => score(a) - score(b))[0];
    if (!choice) {
      const bar = 240 / t.bpm;
      const near = clamp(Math.round(ideal / bar), Math.ceil(lower / bar), Math.floor(upper / bar)) * bar;
      const section = t.sections.filter(s => s.at <= near + offset).at(-1);
      if (near >= lower && near <= upper && section) choice = { ...section, at: near + offset };
    }
    if (!choice)
      throw Error('No safe phrase boundary fits this duration. Shorten the set or change the order.');
    at = round(at + choice.at - offset);
    joins.push({
      at,
      from: t.title,
      to: next.title,
      section: choice.section,
      keyDistance: harmony(t.key, next.key),
      vocalRisk: round(choice.entryVocal * next.introVocal),
      tempoChange: round(next.bpm / t.bpm - 1),
      review:
        harmony(t.key, next.key) >= 4 ||
        choice.entryVocal * next.introVocal > 0.16 ||
        Math.abs(next.bpm / t.bpm - 1) > 0.08 ||
        Math.min(t.confidence, next.confidence) < 0.5,
    });
  }
  return { tracks, joins, duration, curve, moves: arrange(order, tracks, duration) };
}
// Voice short accents from the two strongest consonant pitch classes in
// the local bar. Leave room for vocals and keep the original drum break.
function arrange(order, tracks, duration) {
  const moves = [];
  for (const [i, t] of tracks.entries()) {
    const song = order[i],
      beat = 60 / t.bpm,
      end = tracks[i + 1]?.at ?? duration;
    const hit = (at, instrument, midi, length, velocity) => {
      if (at >= 0.4 && at + length < end - 1 && moves.length < 1840)
        moves.push({ op: 'instrument', instrument, midi, at: round(at), duration: round(length), velocity });
    };
    for (let b = 0; b < song.accents.length; b++) {
      const at = t.at + b * 4 * beat;
      if (at >= end) break;
      const [a, c] = song.accents[b];
      const intro = i > 0 && b < t.bars;
      const lift = b >= t.bars && b < t.bars + 4;
      const answer = b % 16 === 14 || b % 16 === 15;
      if (intro || lift || answer) {
        for (let j = 0; j < 4; j++) {
          hit(at + j * beat, 'pads', j % 2 ? 37 : 36, 0.11, j % 2 ? 56 : 92);
          hit(at + (j + 0.5) * beat, 'pads', 38, 0.075, j % 2 ? 85 : 58);
        }
      }
      if ((intro && b < t.bars * 0.6) || (!lift && !answer && !intro && b % 16 !== 8)) continue;
      const loud = song.sections[Math.floor(b / 8)]?.vocal > 0.5;
      const start = at + beat * 0.5;
      hit(start, 'keys', 60 + c, beat * 1.25, loud ? 48 : 68);
      hit(start, 'synth', 48 + a, beat * 1.7, loud ? 48 : 73);
      hit(start, 'fm1', 60 + a, beat * 0.68, loud ? 48 : 78);
      hit(at + beat * 2.5, 'fm1', 60 + c, beat * 0.54, 62);
    }
  }
  return moves.sort((a, b) => a.at - b.at);
}
module.exports = { analyze, planSet, grid, key, harmony, arrange };
