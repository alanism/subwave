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
