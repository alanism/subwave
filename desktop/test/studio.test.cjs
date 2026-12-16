'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, readFile, writeFile, mkdir, rm } = require('node:fs/promises');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { execFileSync } = require('node:child_process');
const { startLocalStation } = require('../runtime/service/station.cjs');
const token = 's'.repeat(64);
const ffmpeg = '/usr/bin/ffmpeg';
const rate = 44100;
const id = 'af100000-1234-4030-aac0-886433885598';
const videoId = 'abc123def45';
const url = 'https://www.youtube.com/watch?v=' + videoId;
const filename = 'Test [' + videoId + '].mp3';
const timestamp = new Date().toISOString();
function song(file, bpm, offset, seconds = 40) {
  // A non-integer number of sine cycles creates a discontinuity on a hard cut.
  const input = Buffer.alloc(rate * seconds * 2);
  for (let i = 0; i < input.length / 2; i++) {
    const t = i / rate;
    const beat = ((t - offset) * bpm) / 60;
    const phase = beat % 1;
    const kick = bpm && beat >= 0 ? Math.sin(2 * Math.PI * 82 * phase) * Math.exp(-phase * 21) : 0;
    input.writeInt16LE(
      Math.round(6700 * Math.sin(2 * Math.PI * 221.133 * t) + 15800 * kick),
      i * 2,
    );
  }
  execFileSync(
    ffmpeg,
    [
      '-v',
      'error',
      '-f',
      's16le',
      '-ar',
      String(rate),
      '-ac',
      '1',
      '-i',
      'pipe:0',
      '-q:a',
      '3',
      file,
    ],
    { input },
  );
}

test('Studio analyzes audio in both catalogs and exports gap-smoothed stereo loops of the selected duration', async t => {
  const root = await mkdtemp(join(tmpdir(), 'subwave-samples-'));
  const stateDir = join(root, 'state'),
    musicDir = join(root, 'Music');
  const jobs = join(stateDir, 'youtube-imports', 'jobs'),
    downloads = join(musicDir, 'Recent YT downloads');
  const library = join(musicDir, 'Stations', 'House');
  for (const dir of [jobs, downloads, library]) await mkdir(dir, { recursive: true });
  const original = join(downloads, filename);
  song(original, 128, 0.217);
  const bytes = await readFile(original);
  await writeFile(
    join(jobs, id + '.json'),
    JSON.stringify({
      id,
      videoId,
      url,
      filename,
      state: 'ready',
      createdAt: timestamp,
      updatedAt: timestamp,
      progress: 100,
      autoImport: false,
      requestedStationId: null,
      suggestedStationId: null,
      error: null,
      copies: [],
      video: {
        id: videoId,
        url,
        title: 'Test',
        artist: 'Studio',
        channel: '',
        description: '',
        genres: [],
        tags: [],
        duration: 40,
      },
    }),
  );
  song(join(library, 'pulse.mp3'), 103, 0.113, 24);
  song(join(library, 'tone.mp3'), 0, 0, 18);
  const station = await startLocalStation({
    stateDir,
    musicDir,
    token,
    ffmpeg,
    ffprobe: '/usr/bin/ffprobe',
    ytDlp: '/usr/bin/yt-dlp',
  });
  t.after(async () => {
    await station.close();
    await rm(root, { recursive: true, force: true });
  });
  const path = station.origin + '/api/local/tracks/';
  const source = 'yt-' + id;
  const read = (key, cmd) =>
    fetch(path + key + '/' + cmd, { headers: { Authorization: 'Bearer ' + token } });
  assert.equal((await fetch(path + source + '/beats')).status, 401);
  const all = station.library.view().allTracks;
  assert.equal(all.length, 2);
  assert.deepEqual(Buffer.from(await (await read(source, 'audio')).arrayBuffer()), bytes);
  for (const [key, bpm, offset] of [
    [source, 128, 0.217],
    [all[0].id, 103, 0.113],
  ]) {
    const grid = await (await read(key, 'beats')).json();
    assert.ok(Math.abs(grid?.bpm - bpm) <= 0.1, JSON.stringify(grid));
    assert.ok(Math.abs(grid.offset - offset) < 0.018, JSON.stringify(grid));
  }
  assert.equal(await (await read(all[1].id, 'beats')).json(), null);
  // A restored pair can overlap the new pair and the set's first two reads.
  const burst = await Promise.all(Array.from({ length: 6 }, () => read(all[0].id, 'analysis')));
  for (const result of burst) {
    assert.equal(result.status, 200);
    const { grid, edges } = await result.json();
    assert.ok(Math.abs(grid.bpm - 103) <= 0.1);
    assert.ok(edges.head.length >= 230 && edges.head[20] > -50);
    assert.deepEqual(edges.head, edges.tail);
    assert.ok(edges.hits.length >= 35);
  }
  const tracks = all.map(({ id }, i) => ({
    id,
    start: 0,
    seconds: 12,
    overlap: i ? 3 : 0,
    gain: 1,
    rate: i ? 1.04 : 1,
  }));
  const post = body =>
    fetch(station.origin + '/api/local/mix', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token },
      body: JSON.stringify(body),
    });
  assert.equal((await post({ tracks, preview: 5 })).status, 400);
  assert.equal((await post({ tracks: [...tracks, { ...tracks[1], id: '../oops' }] })).status, 400);
  assert.equal((await post({ tracks: [tracks[0], { ...tracks[1], introDb: 3.1 }] })).status, 400);
  tracks[1].introDb = -3;
  const preview = await post({ tracks, preview: 0 });
  assert.equal(preview.status, 200);
  assert.equal(preview.headers.get('Content-Type'), 'audio/mpeg');
  assert.ok((await preview.arrayBuffer()).byteLength > 20000);
  const result = await (await post({ tracks })).json();
  assert.equal(result.seconds, 21, JSON.stringify(result));
  const folder = join(musicDir, result.folder);
  const seconds = execFileSync(
    '/usr/bin/ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'csv=p=0',
      join(folder, result.filename),
    ],
    { encoding: 'utf8' },
  );
  assert.ok(Math.abs(+seconds - 21) < 0.1);
  assert.match(await readFile(join(folder, 'Subwave Mix.cue'), 'utf8'), /INDEX 01 00:09:00/);
  for (const seconds of [4, 8, 12, 16, 32, 7.5]) {
    const response = await read(
      source,
      'sample?start=' + (seconds === 4 ? 0 : 1.25) + '&duration=' + seconds,
    );
    assert.equal(response.status, 200);
    const data = Buffer.from(await response.arrayBuffer());
    assert.equal(data.toString('ascii', 0, 4), 'RIFF');
    assert.equal(data.readUInt32LE(24), rate);
    assert.equal(data.readUInt16LE(22), 2);
    assert.equal(data.length, 44 + Math.round(rate * seconds) * 4);
    assert.equal(data.readUInt32LE(40), data.length - 44);
    assert.ok(data.subarray(44, 1044).some(v => v !== 0));
    for (let ch = 0; ch < 4; ch += 2)
      assert.ok(
        Math.abs(data.readInt16LE(44 + ch) - data.readInt16LE(data.length - 4 + ch)) < 1100,
      );
  }
  for (const query of [
    'start=39&duration=4',
    'start=-1&duration=8',
    'start=0&duration=99',
    'start=NaN&duration=4',
    'duration=1',
  ]) {
    assert.equal((await read(source, 'sample?' + query)).status, 400);
  }
  assert.equal((await read(all[1].id, 'sample?start=2&duration=8')).status, 200);
  assert.deepEqual(await readFile(original), bytes);
  assert.equal(station.library.view().allTracks.length, 2);
  assert.equal(station.radio.listeners, 0);
});

test('playlist review only reads metadata from a validated YouTube list and preserves distinct playable entries', async t => {
  const { playlistVideos } = await require('./load-source.cjs')(t, 'service/playlist.ts');
  const query = 'PLmix_review_example9-';
  let calls = 0;
  const run = async (binary, args) => {
    calls++;
    assert.equal(binary, 'yt-dlp');
    assert.ok(args.includes('--skip-download'));
    assert.equal(args.at(-1), 'https://www.youtube.com/playlist?list=' + query);
    const a = { id: 'aaaaA111111', title: 'Alright' };
    return JSON.stringify({
      entries: [
        a,
        null,
        a,
        { id: 'bbbbB222222', title: 'Secret', availability: 'private' },
        { id: 'ccccC333333', title: 'Together Again' },
      ],
    });
  };
  await assert.rejects(playlistVideos({ query: 'https://example.com/list' }, 'yt-dlp', run));
  const list = await playlistVideos({ query }, 'yt-dlp', run);
  assert.equal(calls, 1);
  assert.deepEqual(
    list.videos.map(v => v.title),
    ['Alright', 'Together Again'],
  );
  assert.equal(list.skipped, 3);
});

test('local mix model receives only titles and request, and can return only draft settings', async t => {
  const { createServer } = require('node:http');
  const server = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const payload = JSON.parse(raw);
    const { request, tracks } = JSON.parse(payload.messages.at(-1).content);
    assert.equal(req.url, '/v1/chat/completions');
    assert.deepEqual(tracks, ['Intro', 'Outro']);
    const proposal =
      request === 'bad'
        ? { transition: 2, style: 'short' }
        : { style: 'smooth', transition: 1, render: true };
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(proposal) } }] }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const keys = ['SUBWAVE_MIX_KEY', 'SUBWAVE_MIX_MODEL', 'SUBWAVE_MIX_PORT'];
  const saved = keys.map(k => process.env[k]);
  t.after(() =>
    keys.forEach((k, i) => {
      if (saved[i] === undefined) delete process.env[k];
      else process.env[k] = saved[i];
    }),
  );
  delete process.env.SUBWAVE_MIX_KEY;
  delete process.env.SUBWAVE_MIX_MODEL;
  const { mixAdvice } = require('../src/mix-advice.cjs');
  const titles = ['Intro', 'Outro'];
  await assert.rejects(mixAdvice('help', titles), /No model/);
  process.env.SUBWAVE_MIX_MODEL = 'test';
  process.env.SUBWAVE_MIX_PORT = String(server.address().port);
  await assert.rejects(mixAdvice('bad', titles), /valid suggestion/);
  const answer = await mixAdvice('smooth', titles);
  assert.equal(answer.style, 'smooth');
  assert.equal(answer.transition, 1);
  assert.ok(!('render' in answer));
});
