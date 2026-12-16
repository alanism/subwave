import type { BeatGrid } from './beat-sync';

export const fadeOptions = ['short', 'smooth', 'long', 'fade'] as const;
export type Style = (typeof fadeOptions)[number];
export type Join = { style: Style; locked: boolean; steady?: boolean };
type Edges = { head: number[]; tail: number[]; start: number; hits: number[] };
export type Analysis = { edges?: Edges; grid: BeatGrid | null; later: boolean; gain: number };
export type Song = { id: string; title: string; duration: number };
export type SetList = { name: string; trackIds: string[] };
export type Mix = { name: string; ids: string[]; joins: Join[]; revision: string; next: number };
export type Change = { transition: number; style?: Style; locked?: boolean };
export function loadMix(set: SetList): Mix {
  if (set.trackIds.length < 2 || set.trackIds.length > 16)
    throw new Error('Choose a playlist of 2 to 16 songs.');
  return {
    name: set.name,
    ids: set.trackIds,
    revision: crypto.randomUUID(),
    next: 2,
    joins: set.trackIds.slice(1).map(() => ({ style: 'smooth', locked: false })),
  };
}
// An approval belongs to a specific overlap. A new fade length can expose
// different material, so let the user hear the new suggestion first.
function withStyle(join: Join, style?: Style): Join {
  return style && style !== join.style ? { ...join, style, steady: false } : join;
}
export function revise(mix: Mix, edit: Change) {
  const idx = edit.transition - 1,
    join = mix.joins[idx];
  if (!join || !Number.isInteger(idx)) throw new Error('Choose a transition in this set.');
  if (join.locked && edit.style && edit.style !== join.style)
    throw new Error('Unlock transition ' + edit.transition + ' before changing it.');
  if (edit.style !== undefined && !fadeOptions.includes(edit.style))
    throw new Error('Unknown fade.');
  return {
    ...mix,
    revision: crypto.randomUUID(),
    joins: mix.joins.map((j, i) =>
      i === idx ? { ...withStyle(j, edit.style), locked: edit.locked ?? j.locked } : j,
    ),
  };
}
export function clock(value: number) {
  const s = Math.round(value);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
// FFmpeg supplies overlapping 400 ms momentary levels every 100 ms. Apply
// the absolute and relative gates within each nine-second window, in power.
// This estimates the rendered level before time stretching and limiting.
function localLevel(levels: number[], start: number, duration: number, gain: number) {
  const first = Math.round(start * 10) + 3;
  const end = Math.round((start + duration) * 10);
  if (first < 3 || end > levels.length || end <= first) return null;
  const power = levels
    .slice(first, end)
    .filter(v => v >= -70)
    .map(v => 10 ** (v / 10));
  if (!power.length) return null;
  const mean = (a: number[]) => a.reduce((sum, v) => sum + v, 0) / a.length;
  const gate = mean(power) / 10;
  return 10 * Math.log10(mean(power.filter(v => v >= gate))) + 20 * Math.log10(gain);
}

type Segment = {
  start: number;
  seconds: number;
  rate: number;
  gain: number;
  overlap: number;
  introDb?: number;
};

function reviewJoin(
  left: Segment,
  right: Segment,
  out: Edges,
  incoming: Edges,
  beats: number,
  beat: number,
  steady: boolean,
) {
  const span = right.overlap;
  const end = left.seconds;
  const after = localLevel(
    incoming.head,
    right.start + span * right.rate,
    9 * right.rate,
    right.gain,
  );
  function delta(trim: number) {
    const start = left.start + (end - trim - span - 9) * left.rate - out.start;
    const before = localLevel(out.tail, start, 9 * left.rate, left.gain);
    return before === null || after === null ? null : after - before;
  }
  const first = beats ? Math.round(end / beat) - beats : 0;
  const support = (edge: Edges, start: number) =>
    edge.hits.filter(n => n >= start && n < start + beats).length / beats;
  const weakExit = !!beats && support(out, first) < 0.7;
  const weakEntry = !!beats && support(incoming, 0) < 0.7;
  const offBar = first % 4;
  const original = delta(0);
  // Reserve space for the preceding overlap and its gain release, even
  // when another join is edited later. Never trim more than half a song.
  const maxTrim = Math.min(90, end / 2, end - Math.max(span / 0.45, span + 32 + 9 + 15 + 9));
  let trim = offBar * beat <= maxTrim ? offBar * beat : 0;
  const atBar = trim ? delta(trim) : original;
  const weakAtBar = !!beats && support(out, first - Math.round(trim / beat)) < 0.7;
  if (weakAtBar || (atBar !== null && Math.abs(atBar) > 4)) {
    // Search backwards by whole bars on a grid or half seconds on a fade.
    // Reject isolated hits in a spoken outro and dips during the overlap.
    const step = beats ? 4 * beat : 0.5;
    for (let candidate = trim + step; candidate <= maxTrim; candidate += step) {
      if (beats && support(out, first - Math.round(candidate / beat)) < 0.9) continue;
      const difference = delta(candidate);
      if (difference === null || Math.abs(difference) > 3 || after === null) continue;
      const start = left.start + (end - candidate - span) * left.rate - out.start;
      const during = localLevel(out.tail, start, span * left.rate, left.gain);
      if (during === null || during < after - 4) continue;
      trim = candidate;
      break;
    }
  }
  const proposed = trim ? delta(trim) : original;
  // Only change the entry, never the gain of the whole next song.
  const introDb =
    proposed !== null && Math.abs(proposed) > 1.7 && right.seconds >= 2 * (span + 24)
      ? Math.max(-3, Math.min(3, -Math.round(proposed * 10) / 10))
      : 0;
  const applied = steady && !!(trim || introDb);
  if (applied) {
    left.seconds -= trim;
    if (introDb) right.introDb = introDb;
  }
  const startBeat = first - (beats && applied ? Math.round(trim / beat) : 0);
  const reliable = !beats || (!weakEntry && support(out, startBeat) >= 0.7 && startBeat % 4 === 0);
  const change = applied && proposed !== null ? proposed + introDb : original;
  // Leave a margin below 2 LU for the encoder, atempo and limiter.
  const flagged = !reliable || change === null || Math.abs(change) > 1.7;
  return {
    original,
    change,
    trim,
    introDb,
    applied,
    flagged,
    reliable,
    weakExit,
    weakEntry,
    offBar,
  };
}

export function setSteady(mix: Mix, steady: boolean, index?: number): Mix {
  return {
    ...mix,
    revision: crypto.randomUUID(),
    joins: mix.joins.map((j, i) =>
      j.locked || (index !== undefined && index !== i) ? j : { ...j, steady },
    ),
  };
}

// Anchor all compatible tracks to a common tempo, avoiding large stretches.
// Round segment lengths to beats before subtracting overlaps so an edit only
// changes the requested join. Uncertain or distant tempos get a simple fade.
export function planMix(songs: Song[], analysis: Analysis[], joins: Join[]) {
  if (songs.length < 2 || songs.length !== analysis.length || joins.length !== songs.length - 1)
    throw new Error('Analyze every track first.');
  const tempos = analysis.flatMap(a => (a.grid ? [a.grid.bpm] : [])).sort((a, b) => a - b);
  const bpm = tempos[Math.floor(tempos.length / 2)] || 0;
  let total = 0;
  const tracks: (Segment & { id: string; match: boolean })[] = songs.map((song, i) => {
    const { grid, gain } = analysis[i]!;
    if (!Number.isFinite(song.duration) || song.duration < 5)
      throw new Error('Choose tracks at least five seconds long.');
    const match = !!grid && Math.abs(bpm / grid.bpm - 1) <= 0.08;
    const rate = match ? bpm / grid!.bpm : 1;
    const start = match ? grid!.offset % (60 / grid!.bpm) : 0;
    const beat = match ? 60 / bpm : 0;
    const duration = (song.duration - start - 0.06) / rate;
    const seconds = match ? Math.floor(duration / beat) * beat : duration;
    return { id: song.id, start, seconds, gain, rate, match, overlap: 0 };
  });
  const transitions = joins.map(({ style, steady }, idx) => {
    const left = tracks[idx]!,
      right = tracks[idx + 1]!;
    const max = Math.min(32, left.seconds * 0.45, right.seconds * 0.45);
    const beat = bpm ? 60 / bpm : 0;
    const bars = style === 'short' ? 2 : style === 'long' ? 8 : 4;
    const beats = beat ? Math.min(bars * 4, 4 * Math.floor(max / beat / 4)) : 0;
    const matched = left.match && right.match && style !== 'fade' && beats >= 4;
    right.overlap = matched
      ? beats * beat
      : Math.min(max, style === 'short' ? 3 : style === 'long' ? 10 : 6);
    const out = analysis[idx]!.edges,
      incoming = analysis[idx + 1]!.edges;
    const review =
      out && incoming
        ? reviewJoin(left, right, out, incoming, matched ? beats : 0, beat, !!steady)
        : undefined;
    const synced = matched && (review?.reliable ?? true);
    total += left.seconds - right.overlap;
    return {
      matched: synced,
      time: total,
      seconds: right.overlap,
      bars: synced ? beats / 4 : 0,
      review,
    };
  });
  total += tracks[tracks.length - 1]!.seconds;
  if (tracks.reduce((sum, t) => sum + t.seconds, 0) > 7200)
    throw new Error('Choose a shorter set. The limit is two hours before fades.');
  return {
    bpm,
    seconds: total,
    transitions,
    tracks: tracks.map(({ id, start, seconds, rate, gain, overlap, introDb }) => ({
      ...(introDb ? { introDb } : {}),
      id,
      start,
      seconds,
      rate,
      gain,
      overlap,
    })),
  };
}

// Local commands remain useful without a configured model. Never treat a
// model response as code, track metadata or permission to play/export.
export type Proposal = { transition?: number; style?: Style; last?: number; ascending?: boolean };
export function checkRequest(prompt: string) {
  const vocals = /\b(vocals?|lyrics?|instrumentals?|singing|singers?|vocalless|lyricless)\b/i.test(
    prompt,
  );
  const timing = /\b(hours?|hrs?|minutes?|mins?)\b|\d\s*(?:h|m|hrs?|mins?|minutes?|hours?)\b/i.test(
    prompt,
  );
  if (vocals || timing)
    throw new Error(
      'No changes made. ' +
        [
          vocals && 'Choose instrumentals manually. Auto Mix cannot verify vocals.',
          timing && 'Check the total after overlaps. Auto Mix cannot set a target duration.',
        ]
          .filter(Boolean)
          .join(' '),
    );
}
export function parseRequest(prompt: string, songs: Song[]): Proposal {
  checkRequest(prompt);
  const text = prompt.toLowerCase();
  const ordinal = text.match(
    /\b(first|second|third|fourth|fifth)\b\s+(?:blend|transition|join)/,
  )?.[1];
  const transition = ordinal
    ? ['first', 'second', 'third', 'fourth', 'fifth'].indexOf(ordinal) + 1
    : Number(text.match(/(?:blend|transition|join)\s*#?\s*(\d+)/)?.[1] || 0);
  const requestedFade = /short|quick|tight/.test(text)
    ? 'short'
    : /long|extended/.test(text)
      ? 'long'
      : /simple fade|no sync/.test(text)
        ? 'fade'
        : /smooth|default/.test(text)
          ? 'smooth'
          : undefined;
  const end =
    text.match(/(?:end|close|finish) (?:on|with) (.+?)\s*[.!?]*$/)?.[1] ||
    text.match(/(?:keep |put |, |^)([^,]+?) last\b/)?.[1];
  let last: number | undefined;
  if (end) {
    const matches = songs.flatMap((s, i) =>
      s.title.toLowerCase().includes(end.trim()) ? [i + 1] : [],
    );
    if (matches.length !== 1) throw new Error('Name one closing song from the set.');
    last = matches[0];
  }
  return {
    transition: transition || undefined,
    style: requestedFade,
    last,
    ascending: /ris(e|ing)|ascending|build.*energy|slow to fast/.test(text),
  };
}
export function applyProposal(mix: Mix, p: Proposal, info: Analysis[]): Mix {
  if (
    !p ||
    typeof p !== 'object' ||
    (p.ascending !== undefined && typeof p.ascending !== 'boolean') ||
    (p.style !== undefined && !fadeOptions.includes(p.style)) ||
    (!p.last && !p.style && !p.ascending)
  )
    throw new Error('Try “shorten transition 3” or “rising tempo”.');
  let ids = mix.ids.slice();
  if (p.last !== undefined || p.ascending) {
    if (mix.joins.some(j => j.locked)) throw new Error('Unlock transitions before reordering.');
    if (p.ascending)
      ids.sort(
        (a, b) =>
          (info[mix.ids.indexOf(a)]?.grid?.bpm ?? 0) - (info[mix.ids.indexOf(b)]?.grid?.bpm ?? 0),
      );
    if (p.last !== undefined) {
      const last = mix.ids[p.last - 1];
      if (!Number.isInteger(p.last) || !last) throw new Error('Choose a valid closing track.');
      ids = [...ids.filter(v => v !== last), last];
    }
  }
  const next = {
    ...mix,
    ids,
    // A cue approved for one pair must not cut a different pair after reordering.
    joins: mix.joins.map((j, i) =>
      ids[i] === mix.ids[i] && ids[i + 1] === mix.ids[i + 1] ? j : { ...j, steady: false },
    ),
    revision: crypto.randomUUID(),
    next: ids.some((id, i) => id !== mix.ids[i]) ? 2 : mix.next,
  };
  if (p.transition !== undefined) return revise(next, { transition: p.transition, style: p.style });
  return {
    ...next,
    joins: next.joins.map(j => (j.locked ? j : withStyle(j, p.style))),
  };
}
