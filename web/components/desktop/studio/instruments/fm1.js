import { frontPanel } from './fm1-panel';
import { changes, dx7Bank, stereoWave, stockSectors, voiceNames } from '../fm1-data';
export { template } from './fm1-panel';

const sounds = {
  stock: ['Six-operator FM · Four banks of 32 voices. Available offline.', ''],
  scintilla: [
    'Dual-layer Synthex · 80 sounds. Downloads once from GitHub.',
    'Turn PRESETS to choose a sound. KNOB1–4 edit the current page.',
  ],
  sid: [
    'Commodore 64 SID · Synth and player. Downloads once from GitHub.',
    'Turn PRESETS for 12 SID sounds. HOME switches to the tune player and back.',
  ],
  dock: [
    'Switchable synth modules. Downloads once from GitHub.',
    'Open Modules, browse with ← and →, then press Load.',
  ],
};

export function mount(dom, host) {
  const $ = id => dom.getElementById(id);
  const api = window.desktopPlayer;
  const saved = host.saved || {};
  let engine = Object.hasOwn(sounds, saved.engine) ? saved.engine : 'stock';
  let program =
    Number.isInteger(saved.program) && saved.program >= 0 && saved.program < 128
      ? saved.program
      : 0;
  let stockBank,
    ctx,
    node,
    baseline,
    ready = false,
    ticket = 0,
    peak = 0,
    octave = 0;
  let take = [],
    frames = 0,
    recording = false,
    takeName = '',
    saveJob = Promise.resolve();
  const outputNotes = new Map();
  const incoming = new Map();
  const flash = new Map();
  const held = new Set();
  let startTimer, gate, sidHome;
  let clock = 0,
    releaseHomeAt = 0;
  const panel = frontPanel(
    dom,
    host,
    Number.isInteger(saved.master) ? Math.max(0, Math.min(1023, saved.master)) : 800,
    {
      key,
      pot: value => send({ type: 'pot', value }),
      encoder: (index, enc, clicks) => {
        if (engine === 'stock' && index === 1)
          selectProgram((((program + clicks) % 128) + 128) % 128);
        else if (ready) send({ type: 'enc', enc, clicks });
      },
    },
  );
  const status = text => {
    $('live-status').textContent = text;
  };
  function controls() {
    $('power').dataset.live = ready ? 'yes' : 'no';
    $('power').textContent = ready ? 'Power off' : ctx ? 'Cancel' : 'Power on';
    $('screen').hidden = ready;
    $('prompt').textContent = ctx ? 'Starting…' : 'Press to play';
    $('capture').disabled = !ready;
    $('capture').textContent = recording ? 'Stop take' : 'Record';
    $('capture').dataset.live = recording ? 'yes' : 'no';
    $('wave').disabled = recording || frames === 0;
    $('engine').disabled = recording;
    $('load-bank').disabled = !stockBank || recording;
    $('factory').disabled = !stockBank || recording;
    $('voice').disabled = !stockBank;
    $('stock').hidden = engine !== 'stock';
    $('alternate').hidden = engine === 'stock';
    $('engine').value = engine;
    $('about').textContent = sounds[engine][0];
    $('firmware-help').textContent = sounds[engine][1];
    const dock = engine === 'dock';
    $('previous').textContent = dock ? (releaseHomeAt ? 'Opening…' : 'Modules') : 'Previous';
    $('next').textContent = dock ? 'Load' : 'Next';
    $('previous').disabled = $('next').disabled = !ready || !!releaseHomeAt;
  }
  function fillNames(bank) {
    const names = voiceNames(bank);
    $('voice').replaceChildren();
    let group;
    names.forEach((name, i) => {
      if (!(i % 32)) {
        group = document.createElement('optgroup');
        group.label = 'Bank ' + 'ABCD'[i / 32];
        $('voice').append(group);
      }
      group.append(new Option(String(i + 1).padStart(3, '0') + ' · ' + name, String(i)));
    });
    $('voice').value = String(program);
  }
  function send(message) {
    node?.port.postMessage(message);
  }
  function midi(bytes) {
    send({ type: 'midi', bytes });
  }
  function selectProgram(index) {
    program = index;
    $('voice').value = String(index);
    if (ready && engine === 'stock') midi([0xc1, index]);
  }
  function timer() {
    const seconds = Math.floor(frames / 44100);
    $('duration').textContent =
      (seconds >= 60 ? '01:00' : '00:' + String(seconds).padStart(2, '0')) + ' / 01:00';
  }
  function remember(id, data) {
    flash.set(id, data);
    saveJob = saveJob
      .then(() => api.fm1Save(id, data))
      .catch(() => {
        if (!host.signal.aborted) status('Could not save FM-1 memory. Check your profile folder.');
      });
    return saveJob;
  }
  function stockVoices(bytes) {
    // The V15 patch bank is stored in four consecutive sectors in its user area.
    stockBank = bytes.slice(0xee000, 0xf2000);
    fillNames(stockBank);
  }
  async function replaceBank(bytes) {
    if (!stockBank || engine !== 'stock' || recording) return;
    const restart = !!ctx;
    silence();
    const { bank } = await resources;
    if (host.signal.aborted) return;
    const sectors = stockSectors(bank, flash.get('stock'), bytes || bank.slice(0, 4096));
    stockBank.set(bytes || bank.subarray(0, 4096));
    program = 0;
    fillNames(stockBank);
    remember('stock', sectors);
    if (restart) void start();
    else status('Bank A ready · Press Power on');
  }
  function key(id, on) {
    if (id >= 14) {
      if (on) {
        const n = Math.max(0, Math.min(127, 39 + id + octave * 12));
        outputNotes.set(id, n);
        host.send(0x90, n, 100);
      } else if (outputNotes.has(id)) {
        host.send(0x80, outputNotes.get(id), 0);
        outputNotes.delete(id);
      }
    } else if (on && id <= 1) octave = Math.max(-3, Math.min(3, octave + (id === 0 ? -1 : 1)));
    if (on) held.add(id);
    else held.delete(id);
    if (ready) send({ type: 'key', id, down: on });
    else if (on && !ctx) void start();
  }
  function silence() {
    ticket++;
    clearTimeout(startTimer);
    panel.clear();
    held.clear();
    incoming.clear();
    octave = 0;
    clock = releaseHomeAt = 0;
    if (node) {
      node.port.onmessage = null;
      node.disconnect();
      node.port.close();
    }
    if (ctx && ctx !== host.context) void ctx.close().catch(() => {});
    ctx = node = baseline = gate = null;
    ready = recording = false;
    peak = 0;
    $('level').style.transform = 'scaleX(0)';
    controls();
    status('Sound off · Power on to play');
  }
  function fail(error) {
    silence();
    status(error instanceof Error ? error.message : 'FM-1 could not start. Try Stock FM.');
  }
  function monitor(data, token) {
    if (ticket !== token) return;
    if (data.type === 'error' || data.halted) {
      fail(new Error('FM-1 stopped. Press Power on to restart.'));
      return;
    }
    if (data.type === 'booted') {
      baseline = data.base;
      if (engine === 'stock') stockVoices(data.flash);
      return;
    }
    if (data.type === 'snapshot' && data.flash && baseline) {
      if (engine === 'stock') stockVoices(data.flash);
      void remember(engine, changes(baseline, data.flash));
    }
    if (data.type === 'frame') {
      panel.frame(data, engine === 'stock');
      clock = data.ms;
      if (releaseHomeAt && clock >= releaseHomeAt) {
        send({ type: 'key', id: 8, down: false });
        releaseHomeAt = 0;
        controls();
      }
      // SID boots into a demo tune. Press and release HOME on its own
      // clock so the first sound the user hears is their performance.
      if (engine === 'sid' && !ready && data.playing) {
        if (sidHome === 0 && data.ms >= 950) {
          send({ type: 'key', id: 8, down: true });
          sidHome = data.ms;
        } else if (sidHome > 0 && data.ms - sidHome >= 125) {
          send({ type: 'key', id: 8, down: false });
          sidHome = -data.ms;
        }
      }
      const started = engine === 'sid' ? sidHome < 0 && data.ms + sidHome > 190 : data.ms >= 1100;
      if (!ready && data.playing && started) {
        gate.gain.setTargetAtTime(1, ctx.currentTime, 0.004);
        ready = true;
        clearTimeout(startTimer);
        send({ type: 'pot', value: panel.master() });
        if (engine === 'stock') selectProgram(program);
        for (const id of held) send({ type: 'key', id, down: true });
        for (const [note, velocity] of incoming)
          midi([engine === 'stock' ? 0x91 : 0x90, note, velocity]);
        controls();
        status('Sound on · ' + $('engine').selectedOptions[0].textContent);
      }
    } else if (data.type === 'peak') {
      peak = ready ? data.level : 0;
      $('level').style.transform = 'scaleX(' + Math.min(1, Math.sqrt(peak * 2)) + ')';
    } else if (data.type === 'pcm') {
      take.push(data.samples);
      frames += data.samples.length / 2;
      timer();
      if (data.done) {
        recording = false;
        controls();
        status('Take ready · Save WAV before closing Studio');
      }
    }
  }
  async function start() {
    if (ctx || !host.active() || host.signal.aborted) return;
    const token = ++ticket;
    try {
      const audio = (ctx = host.context ?? new AudioContext({ sampleRate: 44100, latencyHint: 'interactive' }));
      controls();
      status(
        engine === 'stock'
          ? 'Starting Stock FM…'
          : 'Opening instrument · First load needs a connection',
      );
      const [assets, packageData] = await Promise.all([
        resources,
        api.fm1Load(engine),
        host.fmWorklet ?? audio.audioWorklet.addModule('/studio/fm1-worklet.js'),
        audio.resume(),
      ]);
      if (token !== ticket) return;
      if (!assets) throw new Error('FM-1 emulator unavailable. Reopen Studio.');
      const sectors = flash.get(engine) ?? packageData.sectors;
      const synth = (node = new AudioWorkletNode(audio, 'subwave-fm1', {
        numberOfInputs: 0,
        outputChannelCount: [2],
      }));
      synth.port.onmessage = event => monitor(event.data, token);
      synth.onprocessorerror = () => {
        if (ticket === token) fail(new Error('Audio processor stopped. Restart FM-1.'));
      };
      sidHome = 0;
      gate = audio.createGain();
      gate.gain.value = 0;
      synth.connect(gate).connect(host.output(audio));
      send({
        type: 'boot',
        seq: token,
        wasm: assets.wasm,
        package: packageData.image.buffer,
        mhz: 100,
        sectors: engine === 'stock' ? stockSectors(assets.bank, sectors) : sectors,
      });
      startTimer = setTimeout(() => {
        if (token === ticket && !ready) fail(new Error('Start took too long. Try again.'));
      }, 15000);
    } catch {
      if (token === ticket)
        fail(
          new Error(
            engine === 'stock'
              ? 'Could not start FM-1. Reopen Studio.'
              : 'Instrument unavailable. Check the connection or select Stock FM.',
          ),
        );
    }
  }
  const resources = (async () => {
    try {
      const data = await api.fm1Engine();
      await panel.init(data.wasm);
      const first = await api.fm1Load('stock');
      if (host.signal.aborted) return;
      const sectors = stockSectors(data.bank, first.sectors);
      flash.set('stock', sectors);
      const view = new DataView(sectors.buffer);
      stockBank = data.bank.slice();
      for (let i = 0; i < sectors.length; i += 4100) {
        const offset = view.getUint32(i, true) - 0xee000;
        if (offset >= 0 && offset < stockBank.length)
          stockBank.set(sectors.subarray(i + 4, i + 4100), offset);
      }
      fillNames(stockBank);
      controls();
      return data;
    } catch {
      status('FM-1 resources unavailable. Check the desktop installation.');
      return null;
    }
  })();
  $('power').onclick = () => {
    panel.focus();
    if (ctx) silence();
    else void start();
  };
  $('screen').onclick = $('power').onclick;
  $('engine').onchange = e => {
    const id = e.target.value;
    silence();
    engine = id;
    controls();
    panel.focus();
    void start();
  };
  $('voice').onchange = e => {
    selectProgram(Number(e.target.value));
    panel.focus();
  };
  $('load-bank').onclick = () => $('bank').click();
  $('bank').onchange = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 4104) throw new Error('Choose a 32-voice DX7 bank.');
      const bank = dx7Bank(new Uint8Array(await file.arrayBuffer()));
      if (!host.signal.aborted && host.active()) await replaceBank(bank);
    } catch (error) {
      status(error.message);
    }
  };
  $('factory').onclick = () => void replaceBank(null);
  function browse(direction) {
    panel.focus();
    if (engine !== 'dock') {
      send({ type: 'enc', enc: 6, clicks: direction });
      return;
    }
    if (direction < 0) {
      // Dock requires a long HOME press to open its module list.
      releaseHomeAt = clock + 1700;
      send({ type: 'key', id: 8, down: true });
      controls();
    } else {
      const token = ticket;
      send({ type: 'key', id: 12, down: true });
      setTimeout(() => {
        if (ticket === token) send({ type: 'key', id: 12, down: false });
      }, 115);
    }
  }
  $('previous').onclick = () => browse(-1);
  $('next').onclick = () => browse(1);
  $('capture').onclick = () => {
    if (!ready) return;
    if (recording) {
      send({ type: 'finish' });
      return;
    }
    take = [];
    takeName = engine;
    frames = 0;
    recording = true;
    timer();
    controls();
    panel.focus();
    send({ type: 'record' });
    status('Recording FM-1 · Up to 60 seconds');
  };
  $('wave').onclick = () => {
    if (!frames || recording) return;
    const anchor = document.createElement('a');
    anchor.href = URL.createObjectURL(new Blob([stereoWave(take)], { type: 'audio/wav' }));
    anchor.download = 'Subwave FM-1 ' + takeName + '.wav';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
  };
  function release() {
    panel.clear();
    for (const key of incoming.keys()) midi([engine === 'stock' ? 0x81 : 0x80, key, 0]);
    incoming.clear();
  }
  if (!host.context) window.addEventListener('blur', release, { signal: host.signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (!host.context && document.hidden) release();
    },
    { signal: host.signal },
  );
  controls();
  status('Sound off · Power on to play');
  return {
    snapshot: () => ({ engine, program, master: panel.master() }),
    status: () => ({
      playing: ready && (peak > 0.002 || held.size > 0 || incoming.size > 0),
      powered: ready,
      engine,
      program: engine === 'stock' ? program + 1 : null,
      recording,
      seconds: frames / 44100,
      peak,
    }),
    silence,
    dispose: silence,
    message(kind, key, value) {
      if (kind === 0x90) {
        incoming.set(key, value);
        if (!ctx) void start();
      }
      if (kind === 0x80) incoming.delete(key);
      if (ready) midi([kind | (engine === 'stock' ? 1 : 0), key, value]);
    },
  };
}
