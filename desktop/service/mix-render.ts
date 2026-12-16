import { spawn } from 'node:child_process';
import { constants } from 'node:fs';
import {
  open,
  mkdir,
  mkdtemp,
  readFile,
  writeFile,
  rename,
  rm,
  lstat,
  type FileHandle,
} from 'node:fs/promises';
import { join } from 'node:path';
import type { ServerResponse } from 'node:http';
import { z } from 'zod';

const segment = z.strictObject({
  id: z.string().regex(/^[a-f0-9]{32}$/),
  start: z.number().min(0).max(7200),
  seconds: z.number().min(1).max(7200),
  rate: z.number().min(0.9).max(1.1),
  gain: z.number().min(0.4).max(2),
  introDb: z.number().min(-3).max(3).optional(),
  overlap: z.number().min(0).max(32),
});
const request = z.strictObject({
  tracks: z.array(segment).min(2).max(16),
  preview: z.number().int().min(0).optional(),
});
type Engine = {
  ffmpeg: string;
  musicDir: string;
  onSpawn(pid: number): void;
  onExit(pid: number): void;
  resolve(id: string): Promise<{ path: string; title: string; duration: number }>;
};

function cueTime(time: number) {
  const frames = Math.round(time * 75);
  return [Math.floor(frames / 4500), Math.floor(frames / 75) % 60, frames % 75]
    .map(n => String(n).padStart(2, '0'))
    .join(':');
}

function run(engine: Engine, res: ServerResponse, args: string[], inputs: FileHandle[]) {
  return new Promise<void>((resolve, reject) => {
    if (res.destroyed) return reject(new Error('Cancelled'));
    const child = spawn(engine.ffmpeg, ['-nostdin', '-loglevel', 'error', '-xerror', ...args], {
      detached: true,
      stdio: ['ignore', 'ignore', 'ignore', ...inputs.map(f => f.fd)],
    });
    const abort = () => child.kill('SIGKILL');
    const limit = setTimeout(abort, 150000);
    res.once('close', abort);
    child.once('spawn', () => {
      if (child.pid) engine.onSpawn(child.pid);
    });
    child.once('error', () => reject(new Error('FFmpeg could not start.')));
    child.once('close', code => {
      res.off('close', abort);
      clearTimeout(limit);
      if (child.pid) engine.onExit(child.pid);
      if (code !== 0)
        reject(new Error('Mix cancelled or audio unavailable. Check the tracks and retry.'));
      else resolve();
    });
  });
}

// Render previews from the same trimmed, pitch-preserving segments as the
// master. Only the two adjacent sources are decoded for a preview.
export function createMixRenderer(engine: Engine) {
  let busy = false;
  return async (value: unknown, res: ServerResponse) => {
    const input = request.safeParse(value);
    if (!input.success) throw new Error('Choose 2 to 16 library songs and valid transitions.');
    let { tracks, preview } = input.data;
    if (
      tracks.some((t, i) =>
        i === 0
          ? t.overlap !== 0
          : t.overlap < 0.1 || t.overlap > Math.min(t.seconds, tracks[i - 1]!.seconds) * 0.45,
      ) ||
      tracks.reduce((a, t) => a + t.seconds, 0) > 7200
    )
      throw new Error('Use shorter transitions or a set under two hours.');
    if (preview !== undefined) {
      if (preview >= tracks.length - 1) throw new Error('Unknown transition.');
      tracks = tracks.slice(preview, preview + 2);
    }
    if (busy) throw new Error('Another mix is processing. Wait for it to finish or cancel it.');
    busy = true;
    const files: FileHandle[] = [];
    let staging = '';
    try {
      const folder = join(engine.musicDir, 'Mixes');
      await mkdir(folder, { recursive: true, mode: 0o700 });
      if (!(await lstat(folder)).isDirectory()) throw new Error('Mixes must be a local directory.');
      staging = await mkdtemp(join(folder, '.render-'));
      const filename = 'Subwave Mix.mp3';
      const output = join(staging, filename);
      const filters: string[] = [],
        args: string[] = ['-filter_complex_threads', '1'];
      let total = 0,
        cue = 'FILE "' + filename + '" MP3\n';
      for (const [i, t] of tracks.entries()) {
        const song = await engine.resolve(t.id);
        if (t.start + t.seconds * t.rate > song.duration + 0.05)
          throw new Error('A track changed length. Reload the playlist.');
        const file = await open(song.path, constants.O_RDONLY | constants.O_NOFOLLOW);
        files.push(file);
        if (!(await file.stat()).isFile()) throw new Error('Track unavailable');
        args.push(
          '-threads',
          '1',
          '-protocol_whitelist',
          'file,pipe',
          '-f',
          'mp3',
          '-i',
          '/proc/self/fd/' + (3 + i),
        );
        const end = t.start + t.seconds * t.rate;
        const frames = Math.round(t.seconds * 44100);
        // Output trimming avoids VBR input seek offsets. Fix atempo rounding
        // before mixing so all five joins retain their planned positions.
        let part =
          '[' +
          i +
          ':a]atrim=start=' +
          t.start +
          ':end=' +
          end +
          ',asetpts=PTS-STARTPTS,aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo';
        if (t.rate !== 1) part += ',atempo=' + t.rate;
        part += ',volume=' + t.gain + ',apad=whole_len=' + frames + ',atrim=end_sample=' + frames;
        // Hold through the overlap and the nine-second comparison window,
        // then return to the track gain over 15 seconds in both render paths.
        if (t.introDb) {
          const until = t.overlap + 9;
          part += `,volume='pow(10,(${t.introDb}/20)*clip((${until + 15}-t)/15,0,1))':eval=frame`;
        }
        if (preview !== undefined) {
          const span = tracks[1]!.overlap + 5;
          part += i === 0 ? ',atrim=start=' + Math.max(0, t.seconds - span) : ',atrim=end=' + span;
          part += ',asetpts=PTS-STARTPTS';
        }
        filters.push(part + '[a' + i + ']');
        if (i) {
          filters.push(
            '[' +
              (i === 1 ? 'a0' : 'm' + (i - 1)) +
              '][a' +
              i +
              ']acrossfade=ns=' +
              Math.round(t.overlap * 44100) +
              ':c1=qsin:c2=qsin[m' +
              i +
              ']',
          );
          total -= t.overlap;
        }
        const name = song.title.replace(/[\r\n"]/g, ' ');
        cue +=
          '  TRACK ' +
          String(i + 1).padStart(2, '0') +
          ' AUDIO\n    TITLE "' +
          name +
          '"\n    INDEX 01 ' +
          cueTime(total) +
          '\n';
        total += t.seconds;
      }
      filters.push('[m' + (tracks.length - 1) + ']alimiter=limit=0.94:level=false:latency=1[out]');
      await run(
        engine,
        res,
        [
          ...args,
          '-filter_complex',
          filters.join(';'),
          '-map',
          '[out]',
          '-map_metadata',
          '-1',
          '-c:a',
          'libmp3lame',
          '-b:a',
          '256k',
          '-ar',
          '44100',
          output,
        ],
        files,
      );
      if (preview !== undefined) {
        const mp3 = await readFile(output);
        res.writeHead(200, {
          'Content-Type': 'audio/mpeg',
          'Cache-Control': 'no-store',
          'Content-Length': mp3.length,
        });
        res.end(mp3);
      } else {
        await run(engine, res, ['-i', output, '-map', '0:a:0', '-f', 'null', '-'], []);
        if (res.destroyed) return;
        await writeFile(join(staging, 'Subwave Mix.cue'), cue);
        const name =
          'Set ' +
          new Date().toISOString().slice(0, 19).replaceAll(':', '-') +
          ' ' +
          staging.slice(-6);
        await rename(staging, join(folder, name));
        staging = '';
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ folder: 'Mixes/' + name, filename, seconds: total }));
      }
    } finally {
      busy = false;
      await Promise.allSettled(files.map(file => file.close()));
      if (staging) await rm(staging, { recursive: true, force: true });
    }
  };
}
