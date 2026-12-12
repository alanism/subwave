import type { BeatGrid } from './beat-sync';

export const fadeOptions = ['short', 'smooth', 'long', 'fade'] as const;
export type Style = (typeof fadeOptions)[number];
export type Join = { style: Style; locked: boolean };
export type Analysis = { grid: BeatGrid | null; later: boolean; gain: number };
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
      i === idx ? { style: edit.style ?? j.style, locked: edit.locked ?? j.locked } : j,
    ),
  };
}
export function clock(value: number) {
  const s = Math.round(value);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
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
  const tracks = songs.map((song, i) => {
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
  const transitions = joins.map(({ style }, idx) => {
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
    total += left.seconds - right.overlap;
    return { matched, time: total, seconds: right.overlap, bars: matched ? beats / 4 : 0 };
  });
  total += tracks[tracks.length - 1]!.seconds;
  if (tracks.reduce((sum, t) => sum + t.seconds, 0) > 7200)
    throw new Error('Choose a shorter set. The limit is two hours before fades.');
  return {
    bpm,
    seconds: total,
    transitions,
    tracks: tracks.map(({ id, start, seconds, rate, gain, overlap }) => ({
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
export function parseRequest(prompt: string, songs: Song[]): Proposal {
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
    revision: crypto.randomUUID(),
    next: ids.some((id, i) => id !== mix.ids[i]) ? 2 : mix.next,
  };
  if (p.transition !== undefined) return revise(next, { transition: p.transition, style: p.style });
  return {
    ...next,
    joins: mix.joins.map(j => (j.locked || !p.style ? j : { ...j, style: p.style })),
  };
}
