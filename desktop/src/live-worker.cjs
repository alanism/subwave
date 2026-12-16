'use strict';
const { LiveEngine, rate, block } = require('./live-engine.cjs');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const { join } = require('node:path');
const { pipeline } = require('node:stream/promises');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const port = process.parentPort;
const send = data => port.postMessage(data);
const packets = [];
let wakeReader;
// The audio device and monotonic timer can drift. When the queue drains,
// wait for the next worklet quantum within the monitor buffer. If the
// renderer disconnects, time out once and keep the decks running.
function waitForPacket() {
  return new Promise(resolve => {
    const timer = setTimeout(done, 80);
    function done() {
      clearTimeout(timer);
      wakeReader = undefined;
      resolve();
    }
    wakeReader = done;
  });
}
let engine,
  stop = false,
  sink,
  fd,
  dir,
  volume,
  failed,
  localStation,
  loading = false;
async function decode(local, t) {
  const response = await fetch(local.origin + '/api/local/tracks/' + t.trackId + '/audio', {
    headers: { Authorization: 'Bearer ' + local.token },
    redirect: 'error',
  });
  if (!response.ok) throw Error('Unavailable track ' + t.title);
  const proc = spawn(
    'ffmpeg',
    [
      '-v',
      'error',
      '-nostdin',
      '-f',
      'mp3',
      '-i',
      'pipe:0',
      '-ac',
      '2',
      '-ar',
      String(rate),
      '-f',
      'f32le',
      'pipe:1',
    ],
    { stdio: ['pipe', 'pipe', 'inherit'] },
  );
  const done = once(proc, 'close');
  const parts = [];
  let bytes = 0;
  proc.stdin.on('error', () => {});
  proc.stdout.on('data', p => {
    bytes += p.length;
    if (bytes > rate * 8 * 1200) proc.kill();
    else parts.push(p);
  });
  const [[code]] = await Promise.all([done, pipeline(response.body, proc.stdin)]);
  if (code !== 0 || !bytes) throw Error('Decode failed for ' + t.title);
  const b = Buffer.concat(parts);
  return {
    ...t,
    gain: 10 ** (t.db / 20),
    pcm: new Float32Array(b.buffer, b.byteOffset, b.length / 4),
  };
}
function log(event) {
  fs.appendFileSync(join(dir, 'events.jsonl'), JSON.stringify(event) + '\n');
}
async function perform(data) {
  const { plan, local } = data;
  localStation = local;
  dir = data.dir;
  volume = plan.volume;
  const tracks = [];
  let size = 0;
  for (const t of plan.tracks) {
    if (stop) break;
    send({ phase: 'loading', title: t.title });
    const track = await decode(local, t);
    if ((size += track.pcm.byteLength) > 1.25e9) throw Error('Decoded set exceeds 1.25 GB');
    tracks.push(track);
  }
  if (stop) return send({ phase: 'cancelled' });
  engine = new LiveEngine(tracks, plan);
  fd = fs.openSync(join(dir, 'master.f32'), 'wx');
  sink = spawn(
    'pacat',
    [
      '--rate=' + rate,
      '--channels=2',
      '--format=float32le',
      '--client-name=Subwave',
      '--stream-name=Live Studio',
      '--latency-msec=180',
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  );
  sink.on('error', e => (failed = e));
  sink.stdin.on('error', e => (failed = e));
  const closed = once(sink, 'close').catch(() => [-1]);
  for (let i = 0; packets.length < 7 && i < 100; i++) await wait(10);
  if (!packets.length) throw Error('No instrument signal from the audio worklet');
  packets.splice(0, Math.max(0, packets.length - 7));
  let missing = 0,
    connected = true;
  const start = performance.now(),
    total = Math.round(plan.duration * rate);
  while (!stop && engine.head < total) {
    if (failed || sink.exitCode != null) throw failed || Error('Output device closed');
    const frame = engine.head;
    // Keep the instrument stream continuous across compositor stalls. Never stall
    // deck playback on a disconnected renderer.
    if (!packets.length && connected) await waitForPacket();
    const packet = packets.shift();
    connected = !!packet;
    if (!packet) missing++;
    // Dispatch the panel note before the target block, accounting for the
    // current depth of the instrument PCM queue and the next worklet quantum.
    for (const a of engine.events) {
      if (a.frame > frame + (packets.length + 2) * block) break;
      if (['instrument', 'level'].includes(a.op) && !a.dispatched) {
        a.dispatched = true;
        send({
          rack: {
            ...a,
            delay: Math.max(0, (1000 * (a.frame - frame)) / rate - (packets.length + 1.6) * 40),
          },
        });
      }
    }
    const samples = engine.render(
      Math.min(block, total - frame),
      a => {
        log(a);
        if (a.op === 'view') send({ rack: a });
      },
      packet,
    );
    const bytes = Buffer.from(samples.buffer);
    fs.writeSync(fd, bytes);
    for (let j = 0; j < samples.length; j++) samples[j] *= volume;
    if (!sink.stdin.write(bytes)) await once(sink.stdin, 'drain');
    const state = engine.state();
    state.rack = packet ? Array.from(packet.slice(3528)) : [0, 0, 0, 0];
    state.missing = missing;
    log({
      frame,
      cross: state.cross,
      rack: state.rack,
      missing,
      peak: state.peak,
      pads: state.pads,
      decks: state.decks.map(
        ({ trackId, position, playing, speed, low, mid, high, filter, echo, reverb }) => ({
          trackId,
          position,
          playing,
          speed,
          low,
          mid,
          high,
          filter,
          echo,
          reverb,
        }),
      ),
    });
    send({ phase: 'live', frame, ...state });
    const remaining = start + (engine.head * 1000) / rate - performance.now();
    if (remaining > 1) await wait(remaining);
  }
  fs.closeSync(fd);
  fd = null;
  sink.stdin.end();
  const [code] = await closed;
  if (code !== 0) throw Error('Playback output failed');
  send({ phase: 'end', samples: engine.head });
}
port.on('message', async ({ data }) => {
  if (data.pcm) {
    if (packets.length >= 10) packets.shift();
    packets.push(data.pcm);
    wakeReader?.();
    return;
  }
  if (data.plan)
    perform(data).catch(e => {
      sink?.kill();
      if (fd != null) fs.closeSync(fd);
      send({ phase: 'error', error: e.message });
    });
  else if (data.stop) stop = true;
  else if (data.action) {
    try {
      if (!engine) throw Error('Wait until playback begins');
      const a = data.action;
      if (data.extra && !engine.tracks.some(t => t.trackId === a.trackId)) {
        if (loading) throw Error('A deck is already loading');
        loading = true;
        try {
          const track = await decode(localStation, data.extra);
          if (
            engine.tracks.reduce((sum, t) => sum + t.pcm.byteLength, track.pcm.byteLength) > 1.25e9
          )
            throw Error('Decoded set exceeds 1.25 GB');
          engine.tracks.push(track);
          log({ op: 'prepared', frame: engine.head, ...data.extra });
        } finally {
          loading = false;
        }
      }
      let scheduled;
      if (a.op === 'volume') {
        volume = a.value;
        log({ ...a, frame: engine.head });
      } else if (a.op === 'mark') log({ ...a, frame: engine.head });
      else scheduled = engine.schedule(a);
      send({ ack: data.id, frame: scheduled ?? engine.head });
    } catch (e) {
      send({ ack: data.id, error: e.message });
    }
  }
});
