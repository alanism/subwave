import { spawn } from 'node:child_process';
import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import type { ServerResponse } from 'node:http';
import { beatHits, detectBeatGrid } from './beat-grid.js';

const rate = 44100;
const fade = Math.round(rate * 0.015);
const frameBytes = 4; // Stereo signed 16-bit PCM.
type Decoder = { ffmpeg: string; onSpawn(pid: number): void; onExit(pid: number): void };

async function decode(
  path: string,
  engine: Decoder,
  res: ServerResponse,
  start: number,
  seconds: number,
  mono: boolean,
  levels?: number[],
) {
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    if (!(await file.stat()).isFile() || res.destroyed) throw new Error('Track unavailable');
    // Keep the original file descriptor across validation and decoding. Use
    // output seeking to preserve gapless MP3 timing, including VBR files.
    const size = mono ? 16000 : frameBytes * rate;
    const maxBytes = Math.ceil(seconds * size) + 8192;
    const child = spawn(
      engine.ffmpeg,
      [
        '-nostdin',
        '-v',
        'error',
        '-threads',
        '1',
        '-protocol_whitelist',
        'file,pipe',
        '-f',
        'mp3',
        '-i',
        '/proc/self/fd/3',
        // Keep a separate stereo meter before the mono beat detector.
        // Bound both outputs, even on malformed or unusually long files.
        ...(levels
          ? [
              '-filter_complex',
              `[0:a:0]atrim=start=${start}:duration=${seconds},asetpts=PTS-STARTPTS,asplit[a][meter];` +
                '[meter]aformat=channel_layouts=stereo,ebur128=metadata=1,' +
                "ametadata=print:key=lavfi.r128.M:file='pipe\\:4',anullsink",
            ]
          : ['-ss', start.toFixed(8)]),
        '-t',
        seconds.toFixed(8),
        '-map',
        levels ? '[a]' : '0:a:0',
        '-vn',
        '-ac',
        mono ? '1' : '2',
        '-ar',
        mono ? '8000' : String(rate),
        '-f',
        's16le',
        'pipe:1',
      ],
      { detached: true, stdio: ['ignore', 'pipe', 'ignore', file.fd, levels ? 'pipe' : 'ignore'] },
    );
    const data: Buffer[] = [];
    let length = 0;
    const abort = () => child.kill('SIGKILL');
    let metadata = '';
    if (levels) {
      child.stdio[4]
        ?.on('data', (chunk: Buffer) => {
          metadata += chunk.toString('ascii');
          if (metadata.length > 256 * 1024) abort();
        })
        .once('error', abort);
    }
    const timeout = setTimeout(abort, 30000);
    res.once('close', abort);
    return await new Promise<Buffer>((resolve, reject) => {
      child.once('spawn', () => {
        if (child.pid) engine.onSpawn(child.pid);
      });
      child.stdout!.on('data', (chunk: Buffer) => {
        length += chunk.length;
        if (length > maxBytes) abort();
        else data.push(chunk);
      });
      child.stdout!.once('error', abort);
      child.once('error', () => reject(new Error('FFmpeg is unavailable.')));
      child.once('close', code => {
        if (child.pid) engine.onExit(child.pid);
        if (code || code === null || length > maxBytes)
          reject(new Error('Could not read this section of audio.'));
        else {
          if (levels) {
            for (const m of metadata.matchAll(/lavfi\.r128\.M=(-?[\d.]+)/g))
              levels.push(Math.round(Number(m[1]) * 10) / 10);
          }
          resolve(Buffer.concat(data, length));
        }
      });
    }).finally(() => {
      clearTimeout(timeout);
      res.off('close', abort);
    });
  } finally {
    await file.close();
  }
}

// Crossfade into the audio *before* the downbeat. The first transient and the
// exact repeat period survive the join. At the file head, use post-roll instead.
function loopWave(pcm: Buffer, pre: number, frames: number) {
  const bytes = frames * frameBytes;
  if (pcm.length < (pre + frames) * frameBytes)
    throw new Error('Too little audio left. Move Start earlier or shorten the loop.');
  const wav = Buffer.alloc(44 + bytes);
  wav.write('RIFF');
  wav.writeUInt32LE(36 + bytes, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * frameBytes, 28);
  wav.writeUInt16LE(frameBytes, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(bytes, 40);
  const end = (frames + pre) * frameBytes;
  pcm.copy(wav, 44, pre * frameBytes, end);
  const post = Math.floor((pcm.length - end) / frameBytes);
  for (let i = 0; i < fade; i++) {
    const mix = 0.5 - 0.5 * Math.cos((Math.PI * i) / (fade - 1));
    for (const channel of [0, 2]) {
      const offset = i * frameBytes + channel;
      const head = 44 + offset,
        tail = head + bytes - fade * frameBytes;
      if (pre === fade) {
        wav.writeInt16LE(
          Math.round((1 - mix) * wav.readInt16LE(tail) + mix * pcm.readInt16LE(offset)),
          tail,
        );
      } else if (post >= fade) {
        wav.writeInt16LE(
          Math.round((1 - mix) * pcm.readInt16LE(end + offset) + mix * wav.readInt16LE(head)),
          head,
        );
      } else {
        wav.writeInt16LE(Math.round(mix * wav.readInt16LE(head)), head);
        wav.writeInt16LE(Math.round((1 - mix) * wav.readInt16LE(tail)), tail);
      }
    }
  }
  return wav;
}

export function createStudioAudio(engine: Decoder) {
  // On a set change both old deck decoders may still be shutting down.
  // Hand a freed slot directly to the next request, keeping concurrency bounded.
  const waiting: Array<() => void> = [];
  let running = 0;
  return async (
    path: string,
    action: string,
    query: URLSearchParams,
    res: ServerResponse,
    length?: number,
  ) => {
    if (running < 4) running++;
    else {
      if (waiting.length >= 8) throw new Error('Audio processing is busy. Try again shortly.');
      await new Promise<void>(resolve => waiting.push(resolve));
    }
    try {
      if (res.destroyed) return;
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (action === 'beats' || action === 'analysis') {
        const measure = action === 'analysis' && length && length > 0 && length <= 86400;
        const head: number[] = [];
        const first = await decode(path, engine, res, 0, 96, true, measure ? head : undefined);
        let pcm = first;
        let grid = detectBeatGrid(pcm);
        let later = false;
        if (!grid && pcm.length >= 96 * 16000 && !res.destroyed) {
          const second = await decode(path, engine, res, 96, 96, true);
          const retry = detectBeatGrid(second);
          if (retry) {
            pcm = second;
            const period = 60 / retry.bpm;
            grid = { bpm: retry.bpm, offset: (96 + retry.offset) % period };
            later = true;
          }
        }
        let energy = 0;
        for (let i = 0; i + 1 < pcm.length; i += 2) energy += (pcm.readInt16LE(i) / 32768) ** 2;
        const rms = Math.sqrt(energy / Math.max(1, pcm.length / 2));
        const gain = Math.max(0.45, Math.min(1.8, 0.13 / Math.max(0.01, rms)));
        if (res.destroyed) return;
        res.setHeader('Content-Type', 'application/json');
        if (action === 'beats') {
          res.end(JSON.stringify(grid));
          return;
        }
        let edges;
        if (measure) {
          const start = Math.max(0, Math.floor(length - 144));
          const tail: number[] = [];
          const end =
            length <= 96 ? first : await decode(path, engine, res, start, 145, true, tail);
          if (res.destroyed) return;
          edges = {
            head: head.slice(0, 480),
            tail: length <= 96 ? head : tail,
            start,
            hits: [...new Set([...beatHits(first, 0, grid), ...beatHits(end, start, grid)])],
          };
        }
        res.end(JSON.stringify({ grid, later, gain, edges }));
        return;
      }
      const start = Number(query.get('start')),
        duration = Number(query.get('duration'));
      if (
        !query.get('start') ||
        !Number.isFinite(start) ||
        start < 0 ||
        start > 86400 ||
        !Number.isFinite(duration) ||
        duration < 1 ||
        duration > 60
      )
        throw new Error('Choose a valid sample start and length.');
      const frames = Math.round(duration * rate),
        first = Math.round(start * rate);
      const pre = Math.min(first, fade);
      const decoded = await decode(
        path,
        engine,
        res,
        (first - pre) / rate,
        (frames + pre + fade) / rate,
        false,
      );
      if (res.destroyed) return;
      const wav = loopWave(decoded, pre, frames);
      res.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': wav.length });
      res.end(wav);
    } finally {
      const next = waiting.shift();
      if (next) next();
      else running--;
    }
  };
}
