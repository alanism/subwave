'use strict';
const parentPort = process.parentPort;
const { spawn } = require('node:child_process');
const { pipeline } = require('node:stream/promises');
const { once } = require('node:events');
const { analyze } = require('./musical.cjs');
parentPort.once('message', async ({ data: workerData }) => {
  try {
    const { local, tracks } = workerData;
    for (const t of tracks) {
      const res = await fetch(local.origin + '/api/local/tracks/' + t.trackId + '/audio', {
        headers: { Authorization: 'Bearer ' + local.token },
        redirect: 'error',
        signal: AbortSignal.timeout(90000),
      });
      if (!res.ok) throw Error('Unavailable song ' + t.title);
      const child = spawn(
        'ffmpeg',
        [
          '-nostdin',
          '-v',
          'error',
          '-f',
          'mp3',
          '-i',
          'pipe:0',
          '-t',
          '1200',
          '-ac',
          '2',
          '-ar',
          '8000',
          '-f',
          's16le',
          'pipe:1',
        ],
        { stdio: ['pipe', 'pipe', 'ignore'] },
      );
      const chunks = [];
      child.stdout.on('data', b => chunks.push(b));
      const [[code]] = await Promise.all([once(child, 'close'), pipeline(res.body, child.stdin)]);
      if (code) throw Error('Decode failed for ' + t.title);
      const b = Buffer.concat(chunks);
      parentPort.postMessage({ ...t, ...analyze(new Int16Array(b.buffer, b.byteOffset, b.length / 2), t) });
    }
  } catch (e) {
    parentPort.postMessage({ error: e.message });
  } finally {
    setTimeout(() => process.exit(0), 100);
  }
});
