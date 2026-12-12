import { YT_BASE_ARGS, type RunProcess } from '../../controller/src/music/youtube/process.js';
import { YT_VIDEO_ID_RE, type YoutubeVideo } from '../../controller/src/schemas/youtube.js';

export async function playlistVideos(value: unknown, binary: string, run: RunProcess) {
  const id = (value as { query?: unknown })?.query;
  if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{10,100}$/.test(id))
    throw new Error('Use a public YouTube playlist.');
  const output = await run(
    binary,
    [
      ...YT_BASE_ARGS,
      '--flat-playlist',
      '--skip-download',
      '--playlist-end',
      '100',
      '--dump-single-json',
      '--',
      'https://www.youtube.com/playlist?list=' + id,
    ],
    { timeoutMs: 45000 },
  );
  const videos: YoutubeVideo[] = [];
  let skipped = 0;
  for (const entry of JSON.parse(output).entries ?? []) {
    if (
      !entry ||
      typeof entry.id !== 'string' ||
      !YT_VIDEO_ID_RE.test(entry.id) ||
      !entry.title ||
      /^(?:private|premium_only|subscriber_only|needs_auth)$/.test(entry.availability) ||
      /^\[(?:Private|Deleted) video\]$/i.test(entry.title) ||
      videos.some(v => v.id === entry.id)
    ) {
      skipped++;
      continue;
    }
    videos.push({
      id: entry.id,
      url: 'https://www.youtube.com/watch?v=' + entry.id,
      title: String(entry.title).slice(0, 300),
      artist: String(entry.artist || entry.uploader || 'Unknown artist').slice(0, 180),
      channel: String(entry.channel || '').slice(0, 180),
      duration: Number(entry.duration) || null,
      genres: [],
      tags: [],
      description: '',
    });
  }
  return { videos, skipped };
}
