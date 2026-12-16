import * as synth from '../../web/components/desktop/studio/instruments/synth';
import * as fm1 from '../../web/components/desktop/studio/instruments/fm1';
import * as keys from '../../web/components/desktop/studio/instruments/keys';
import * as pads from '../../web/components/desktop/studio/instruments/pads';
import fm from '../assets/fm1/worklet.js';
import recorder from '../assets/fm1/recorder.js';
import tap from './tap.js';
const names = ['synth', 'fm1', 'keys', 'pads'],
  sizes = [
    [1298, 464],
    [1308, 615],
    [1098, 607],
    [1138, 834],
  ];
const rack = document.querySelector('#rack'),
  api = window.studio;
let session, selected;
function view(name) {
  selected = name;
  rack.hidden = !name;
  session?.modules.forEach(({ el }, i) => {
    el.hidden = names[i] !== name;
    const [w, h] = sizes[i];
    el.style.transform = 'scale(' + Math.min((rack.clientWidth - 24) / w, (rack.clientHeight - 25) / h) + ')';
  });
}
rack.querySelector('button').onclick = () => view(null);
window.addEventListener('resize', () => view(selected));
window.liveRack = { view, current: () => selected };
function stop() {
  view(null);
  if (!session) return;
  const old = session;
  session = null;
  old.controller.abort();
  for (const { device } of old.modules) device.dispose();
  old.ctx.close().catch(() => {});
  rack.querySelectorAll('div').forEach(el => el.remove());
}
async function init(id, levels) {
  stop();
  const ctx = new AudioContext({ sampleRate: 44100, latencyHint: 'interactive' });
  const controller = new AbortController();
  const s = (session = { ctx, controller, id, modules: [], held: new Map() });
  const url = URL.createObjectURL(new Blob([fm, '\n', recorder, '\n', tap], { type: 'text/javascript' }));
  try {
    await Promise.all([ctx.audioWorklet.addModule(url), ctx.resume()]);
  } finally {
    URL.revokeObjectURL(url);
  }
  const bus = new AudioWorkletNode(ctx, 'live-rack', {
    numberOfInputs: 4,
    numberOfOutputs: 1,
    outputChannelCount: [2],
  });
  bus.connect(ctx.destination);
  bus.port.onmessage = e => {
    if (session === s) api.audio(id, e.data);
  };
  for (const [i, source] of [synth, fm1, keys, pads].entries()) {
    const name = names[i],
      el = document.createElement('div');
    rack.append(el);
    const dom = el.attachShadow({ mode: 'open' });
    el.style.width = sizes[i][0] + 'px';
    el.hidden = true;
    dom.innerHTML =
      '<div class="stage" tabindex="-1">' +
      source.template +
      '</div><div id="live-status"></div><span id="sequence-status"></span><span id="tape-readout"></span><style>.stage{width:100%;margin:auto}#live-status{font:14px monospace;padding:5px;color:white}</style>';
    dom.querySelector('.instrument,.chassis').dataset.finish = 'obsidian';
    const gain = ctx.createGain();
    gain.gain.value = levels[name];
    gain.connect(bus, 0, i);
    const device = source.mount(dom, {
      active: () => session === s,
      context: ctx,
      fmWorklet: Promise.resolve(),
      output: () => gain,
      signal: controller.signal,
      sending: () => false,
      send: () => {},
      panel: () => {
        dom.getElementById('live-status').textContent =
          'Use the panel controls or Live Studio MIDI commands.';
      },
    });
    s.modules.push({ device, el, gain });
    dom.getElementById(name === 'fm1' ? 'power' : 'sound-toggle').click();
  }
  for (let i = 0; i < 180; i++) {
    if (session !== s) throw Error('Rack stopped');
    if (
      s.modules[1].device.status().powered &&
      s.modules.every(
        ({ el }, k) =>
          k === 1 || el.shadowRoot.getElementById('sound-toggle').getAttribute('aria-pressed') === 'true',
      )
    )
      return;
    await new Promise(r => setTimeout(r, 80));
  }
  throw Error(
    'Rack did not power up: ' +
      s.modules.map(({ el }) => el.shadowRoot.getElementById('live-status').textContent).join(' / '),
  );
}
api.rack(async msg => {
  const { id, op } = msg;
  if (op === 'init') {
    try {
      await init(id, msg.levels);
      api.ready(id, null);
    } catch (e) {
      api.ready(id, e.message);
      console.error(e);
      stop();
    }
    return;
  }
  const s = session;
  if (!s || s.id !== id) return;
  if (op === 'end') {
    stop();
    return;
  }
  if (op === 'view') {
    view(msg.instrument === 'decks' ? null : msg.instrument);
    return;
  }
  if (msg.delay > 1) await new Promise(r => setTimeout(r, msg.delay));
  if (session !== s) return;
  const { device, gain } = s.modules[names.indexOf(msg.instrument)];
  if (op === 'level') {
    gain.gain.setTargetAtTime(msg.value, s.ctx.currentTime, 0.008);
    return;
  }
  const key = msg.instrument + ':' + msg.midi;
  if (s.held.has(key)) {
    clearTimeout(s.held.get(key));
    device.message(128, msg.midi, 0);
  }
  device.message(144, msg.midi, msg.velocity);
  s.held.set(
    key,
    setTimeout(() => {
      if (session === s) {
        device.message(128, msg.midi, 0);
        s.held.delete(key);
      }
    }, msg.duration * 1000),
  );
});
