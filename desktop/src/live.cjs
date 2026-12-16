'use strict';
const { BrowserWindow, ipcMain, utilityProcess } = require('electron');
const { join } = require('node:path');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const { once } = require('node:events');
const { rate, block } = require('./live-engine.cjs');
const { randomUUID } = require('node:crypto');
const wait = ms => new Promise(r => setTimeout(r, ms));
async function encode(dir, args, input) {
  const p = spawn('ffmpeg', ['-nostdin', '-n', '-v', 'error', ...args], {
    cwd: dir,
    stdio: ['pipe', 'ignore', 'pipe'],
  });
  let msg = '';
  p.stderr.on('data', s => (msg += s));
  p.stdin.on('error', () => {});
  const done = once(p, 'close');
  if (input) input.on('error', () => p.kill()).pipe(p.stdin);
  else p.stdin.end();
  if ((await done)[0]) throw Error(msg.slice(-500) || 'Recording export failed');
}
class Live {
  constructor(root, getLocal, agent) {
    this.root = root;
    this.getLocal = getLocal;
    this.agent = agent;
    this.state = { phase: 'idle' };
    this.pending = new Map();
    const allowed = e => e.sender === this.win?.webContents && e.senderFrame === e.sender.mainFrame;
    this.owns = e => !!this.win && allowed(e);
    ipcMain.on('live:ready', (e, id, error) => {
      if (allowed(e) && id === this.id) this.ready?.(error);
    });
    ipcMain.on('live:audio', (e, id, pcm) => {
      if (allowed(e) && id === this.id && this.worker && ArrayBuffer.isView(pcm) && pcm.length === 3532)
        this.worker.postMessage({ pcm });
    });
    ipcMain.on('live:frame', (e, id, frame, jpg, panel) => {
      if (
        !allowed(e) ||
        id !== this.id ||
        this.fd == null ||
        frame !== this.received ||
        !ArrayBuffer.isView(jpg) ||
        jpg.length > 2000000
      )
        return;
      this.received++;
      // Read only the dedicated app surface. Preserve presentation order if
      // compositing completes out of order or the user closes a panel.
      const valid =
        panel &&
        ['x', 'y', 'width', 'height'].every(
          k => Number.isInteger(panel[k]) && panel[k] >= 0 && panel[k] <= 8192,
        ) &&
        panel.width > 0 &&
        panel.height > 0;
      const image = valid
        ? this.win.webContents
            .capturePage(panel, { stayHidden: true })
            .then(img => (img.isEmpty() ? jpg : img.resize({ width: 1280, height: 720 }).toJPEG(90)))
            .catch(() => jpg)
        : jpg;
      this.writes = this.writes
        .then(async () => {
          const data = await image;
          if (this.fd == null || this.id !== id) return;
          fs.writeSync(this.fd, data);
          this.offsets.push(this.offsets.at(-1) + data.length);
        })
        .catch(err => this.fault(err.message));
    });
    ipcMain.handle('live:control', (e, op, args) => {
      if (!allowed(e)) throw Error('Unknown window');
      if (op === 'folder' && this.dir && this.state.phase === 'saved')
        return require('electron').shell.openPath(this.dir);
      if (op === 'library') return this.agent.api('GET', '/local/library').then(l => l.allTracks);
      if (
        ![
          'live_plan',
          'live_start',
          'live_move',
          'live_stop',
          'live_clip',
          'live_mark',
          'live_status',
        ].includes(op)
      )
        throw Error('Unknown command');
      return this.agent.call('subwave_' + op, args);
    });
  }
  async analyze(request) {
    if (this.analyzing) throw Error('Analysis is already in progress');
    this.analyzing = true;
    try {
      const lib = await this.agent.api('GET', '/local/library');
      const tracks = request.tracks.map(t => {
        const row = lib.allTracks.find(x => x.id === t.trackId);
        if (!row || row.duration > 1200) throw Error('Choose available recordings under 20 minutes');
        return { title: row.title, artist: row.artist, ...t };
      });
      const results = [];
      await new Promise((resolve, reject) => {
        const worker = utilityProcess.fork(join(__dirname, 'analyze-worker.cjs'), [], {
          serviceName: 'Musical analysis',
        });
        const timer = setTimeout(() => {
          worker.kill();
          reject(Error('Track analysis timed out'));
        }, 150000);
        worker.on('message', r => {
          if (r.error) reject(Error(r.error));
          else results.push(r);
        });
        worker.on('exit', () => {
          clearTimeout(timer);
          if (results.length === tracks.length) resolve();
          else reject(Error('Analysis incomplete'));
        });
        worker.postMessage({ tracks, local: this.getLocal() });
      });
      const plan = require('./musical.cjs').planSet(results, request);
      return { ...plan, analysis: results };
    } finally {
      this.analyzing = false;
    }
  }
  rack(msg) {
    if (this.win && !this.win.isDestroyed()) this.win.webContents.send('live:rack', { id: this.id, ...msg });
  }
  async open() {
    if (this.win) {
      this.win.show();
      this.win.focus();
      return;
    }
    const w = (this.win = new BrowserWindow({
      width: 1280,
      height: 720,
      useContentSize: true,
      minWidth: 800,
      minHeight: 490,
      backgroundColor: '#111315',
      title: 'Subwave • Live Studio',
      autoHideMenuBar: true,
      webPreferences: {
        preload: join(__dirname, 'live-preload.cjs'),
        sandbox: true,
        nodeIntegration: false,
        contextIsolation: true,
        backgroundThrottling: false,
        autoplayPolicy: 'no-user-gesture-required',
      },
    }));
    w.setMenu(null);
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    w.webContents.on('will-navigate', e => e.preventDefault());
    w.on('close', e => {
      if (this.busy) {
        e.preventDefault();
        w.hide();
      }
    });
    w.on('closed', () => (this.win = null));
    w.webContents.on('render-process-gone', () => {
      if (this.busy) this.fault('Live display exited');
    });
    await w.loadFile(join(__dirname, 'live.html'));
    this.show();
  }
  show() {
    if (this.win && !this.win.isDestroyed())
      this.win.webContents.send('live:state', {
        ...this.state,
        id: this.id,
        name: this.plan?.name,
        duration: this.plan?.duration,
        starts: this.plan?.tracks.map(t => t.at),
        clip: this.clip,
      });
  }
  status() {
    const { wave, ...s } = this.state;
    return {
      ...s,
      folder: this.dir,
      monitor: this.muted ? 0 : this.monitor,
      frames: Math.max(0, (this.offsets?.length || 0) - 1),
      clip: this.clip,
      clipError: this.clipError,
    };
  }
  async start(plan) {
    if (this.busy || this.exporting) throw Error('A performance or export is already active');
    this.busy = true;

    try {
      for (const [i, t] of plan.tracks.entries()) {
        if ((!i && t.at !== 0) || (i && t.at <= plan.tracks[i - 1].at) || t.at >= plan.duration)
          throw Error('Start at zero and use increasing cue times');
        if (i && t.at + (t.bars * 240) / t.bpm > (plan.tracks[i + 1]?.at ?? plan.duration))
          throw Error('Transition exceeds the next cue');
      }
      const library = await this.agent.api('GET', '/local/library');
      for (const t of plan.tracks) {
        const row = library.allTracks.find(x => x.id === t.trackId);
        if (!row || t.offset >= row.duration) throw Error('Unavailable track or offset');
        if (row.duration > 1200) throw Error('Choose recordings under 20 minutes each');
        t.title ??= row.title;
        t.artist ??= row.artist;
      }
      // Keep previous takes intact on invalid plans or insufficient disk.
      for (const a of plan.moves) {
        if (a.at >= plan.duration) throw Error('A scheduled move falls after the set');
        if (a.trackId && !plan.tracks.some(t => t.trackId === a.trackId))
          throw Error('Scheduled moves need a prepared track');
      }
      const space = fs.statfsSync(require('node:path').dirname(this.root));
      if (space.bavail * space.bsize < plan.duration * 4e6)
        throw Error('Allow 240 MB per minute for recording and exports');
      await this.open();
      this.offsets = [];
      this.plan = plan;
      this.monitor = plan.volume;
      this.muted = false;
      this.id = randomUUID();
      this.clip = this.clipError = null;
      this.dir = join(
        this.root,
        new Date().toISOString().replace(/[:.]/g, '-') +
          ' ' +
          plan.name.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 48),
      );
      fs.mkdirSync(this.dir, { recursive: true });
      fs.writeFileSync(join(this.dir, 'plan.json'), JSON.stringify(plan, null, 2), { flag: 'wx' });
      this.offsets = [0];
      this.received = 0;
      this.writes = Promise.resolve();
      this.fd = fs.openSync(join(this.dir, 'stage.mjpg'), 'wx');
      this.state = { phase: 'loading' };
      this.show();
      const worker = (this.worker = utilityProcess.fork(join(__dirname, 'live-worker.cjs'), [], {
        serviceName: 'Subwave Live',
        stdio: 'pipe',
      }));
      worker.stderr.on('data', m => console.error(String(m)));
      worker.on('exit', () => {
        if (this.worker === worker) this.fault('Live engine exited');
      });
      worker.on('message', s => {
        if (this.worker !== worker) return;
        if (s.rack?.op) {
          this.rack(s.rack);
          return;
        }
        if (s.ack) {
          this.pending.get(s.ack)?.(s);
          return;
        }
        if (s.phase === 'error') return this.fault(s.error);
        if (s.phase === 'end' || s.phase === 'cancelled') {
          this.worker = null;
          worker.kill();
          this.finish(s.samples).catch(e => this.fault(e.message));
          return;
        }
        this.state = s;
        this.show();
      });
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('Instrument initialization timeout')), 24000);
        this.ready = error => {
          clearTimeout(timer);
          this.ready = null;
          error ? reject(Error(error)) : resolve();
        };
        this.rack({ op: 'init', levels: plan.levels });
      });
      worker.postMessage({ plan, dir: this.dir, local: this.getLocal() });
      return this.status();
    } catch (e) {
      if (this.fd != null || this.worker) this.fault(e.message);
      else this.busy = false;
      throw e;
    }
  }
  closeFiles() {
    if (this.fd != null) {
      fs.closeSync(this.fd);
      this.fd = null;
      fs.writeFileSync(join(this.dir, 'frames.json'), JSON.stringify(this.offsets));
    }
  }
  fault(error) {
    const w = this.worker;
    this.worker = null;
    w?.kill();
    this.busy = false;
    this.rack({ op: 'end' });
    this.closeFiles();
    this.state = { phase: 'error', error };
    this.show();
  }
  async move(action) {
    if (this.state.phase !== 'live' || !this.worker) throw Error('No live performance');
    const worker = this.worker;
    let extra;
    if (action.op === 'load' && !this.plan.tracks.some(t => t.trackId === action.trackId)) {
      if (!action.bpm) throw Error('Supply bpm to load a new track');
      const library = await this.agent.api('GET', '/local/library');
      const row = library.allTracks.find(t => t.id === action.trackId);
      if (!row || row.duration > 1200) throw Error('Choose an available library song under 20 minutes');
      extra = { title: row.title, artist: row.artist, trackId: row.id, db: -5, bpm: action.bpm };
    }
    if (worker !== this.worker) throw Error('Set ended');
    return new Promise((resolve, reject) => {
      const id = randomUUID(),
        timer = setTimeout(
          () => {
            this.pending.delete(id);
            reject(Error('Live command timeout'));
          },
          extra ? 90000 : 3000,
        );
      this.pending.set(id, s => {
        clearTimeout(timer);
        this.pending.delete(id);
        if (s.error) reject(Error(s.error));
        else resolve({ accepted: true, frame: s.frame });
      });
      worker.postMessage({ action, id, extra });
    });
  }
  async monitorVolume(value) {
    if (this.state.phase !== 'live') return;
    if (value === undefined) this.muted = !this.muted;
    else {
      this.monitor = value;
      this.muted = false;
    }
    return this.move({ op: 'volume', value: this.muted ? 0 : this.monitor });
  }
  stop() {
    this.worker?.postMessage({ stop: true });
    return this.status();
  }
  async movie(start, duration, file) {
    const from = Math.round(start * 25),
      end = Math.min(this.offsets.length - 1, Math.ceil((start + duration) * 25));
    if (end <= from) throw Error('No captured frames');
    const stream = fs.createReadStream(join(this.dir, 'stage.mjpg'), {
      start: this.offsets[from],
      end: this.offsets[end] - 1,
    });
    await encode(
      this.dir,
      [
        '-f',
        'mjpeg',
        '-framerate',
        '25',
        '-i',
        'pipe:0',
        '-f',
        'f32le',
        '-ar',
        '44100',
        '-ac',
        '2',
        '-ss',
        String(from / 25),
        '-i',
        'master.f32',
        '-t',
        String(duration),
        '-c:v',
        'libx264',
        '-threads',
        '3',
        '-pix_fmt',
        'yuv420p',
        '-preset',
        'veryfast',
        '-crf',
        '17',
        '-c:a',
        'aac',
        '-b:a',
        '256k',
        '-movflags',
        '+faststart',
        file,
      ],
      stream,
    );
  }
  async save(start) {
    if (this.exporting || !this.offsets || this.offsets.length <= 1500)
      throw Error('Wait for 60 seconds of recording or the current export');
    const frame = start == null ? this.offsets.length - 1501 : Math.round(start * 25);
    if (frame + 1500 >= this.offsets.length) throw Error('This minute has not finished recording');
    const file = 'Highlight-' + frame + '-' + randomUUID().slice(0, 6) + '.mp4';
    this.exporting = true;
    try {
      await this.movie(frame / 25, 60, file);
      this.clip = join(this.dir, file);
      this.clipError = null;
      return { file: this.clip, start: frame / 25 };
    } catch (e) {
      this.clipError = e.message;
      throw e;
    } finally {
      this.exporting = false;
      this.show();
    }
  }
  async finish(samples) {
    this.state = {
      ...this.state,
      phase: 'saving',
      decks: this.state.decks?.map(d => ({ ...d, playing: false })),
    };
    this.show();
    for (let i = 0; i < 100 && this.offsets.length - 1 < Math.ceil(samples / block); i++) await wait(50);
    this.rack({ op: 'end' });
    this.closeFiles();
    if (samples) {
      const raw = ['-f', 'f32le', '-ar', '44100', '-ac', '2', '-i', 'master.f32'];
      await encode(this.dir, [
        ...raw,
        '-c:a',
        'pcm_s24le',
        'Master.wav',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '256k',
        'Master.mp3',
      ]);
      if (this.offsets.length - 1 !== Math.ceil(samples / block))
        throw Error('Missing video frames. Audio saved.');
      await this.movie(0, samples / rate, 'Performance.mp4');
    }
    this.busy = false;
    this.state = { ...this.state, phase: samples ? 'saved' : 'cancelled' };
    this.show();
  }
  async shutdown() {
    this.stop();
    while (this.busy || this.exporting) await wait(150);
    this.win?.destroy();
  }
}
module.exports = { Live };
