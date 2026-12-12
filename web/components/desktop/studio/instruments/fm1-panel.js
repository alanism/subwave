// fm1-emu's 1280 × 820 FM-1 geometry and matrix IDs. Its panel_hit and
// panel_enc_id still own input. See desktop/assets/fm1/LICENSE (Joakim Eriksson, MIT).
import { oled, synthFinish } from './synth-finish';

const notes = "awsedftgyhujkolp;'";
const knobs = [
  ['SELECT', 250, 135],
  ['PRESETS', 110, 295],
  ['ALGORITHM', 250, 295],
  ['KNOB 1', 935, 120, 'blue'],
  ['KNOB 2', 1027, 120, 'green'],
  ['KNOB 3', 1119, 120, 'white'],
  ['KNOB 4', 1211, 120, 'orange'],
  ['MASTER', 110, 135],
];
const buttons = [
  'OCT −',
  'OCT +',
  'FX',
  'SCL',
  'ENV',
  'LFO',
  'EDIT',
  'GLO',
  'HOME',
  'SAVE',
  'ARP',
  'SEQ',
  'PLAY',
  'REC',
];
const whiteKeys = [0, 2, 4, 6, 7, 9, 11, 12, 14, 16, 18, 19, 21, 23, 24, 26];

function surface() {
  const dials = knobs.map(
    ([label, x, y, role]) =>
      `<div class="dial${role ? ' color' : ''}" style="left:${x}px;top:${y}px;--role:var(--${role || 'cap'})"><span>${label}</span><i></i></div>`,
  );
  const pads = buttons.map((label, id) => {
    const x = id < 2 ? 62 + 124 * id : 906 + 58 * ((id - 2) % 6);
    const y = id < 2 ? 398 : id < 8 ? 232 : 308;
    return `<div class="fm-button${id < 2 ? ' oct' : ''}" data-key="${id}" style="left:${x}px;top:${y}px">${label}</div>`;
  });
  const keys = Array.from({ length: 27 }, (_, n) => {
    const index = whiteKeys.findIndex(k => k >= n);
    const black = whiteKeys[index] !== n;
    const label = notes[n - 7]?.toUpperCase() || '';
    return `<div class="note-key${black ? ' sharp' : ''}" data-key="${n + 14}" style="left:${61 + index * 73 - (black ? 36 : 0)}px"><span>${label}</span></div>`;
  });
  return `<div class="keybed"></div><div class="rack"></div>
    <canvas id="fm-lcd" width="240" height="240"></canvas>
    ${dials.join('')}${pads.join('')}${keys.join('')}`;
}

export const template = `<style>
${synthFinish}
.fm {display:grid; grid-template-columns:960px 320px; align-items:stretch; gap:28px; font:500 19px/1.38 "IBM Plex Sans",sans-serif; color:var(--studio-ink); user-select:none}
.fm * {box-sizing:border-box}
[hidden]{display:none!important}
.hardware {position:relative;height:615px;align-self:center}
#fm-panel {position:relative;zoom:.75;width:1280px;height:820px;touch-action:none;border-radius:30px;cursor:pointer;outline-offset:4px;background:var(--case);color:var(--ink);font:500 17px/1 "IBM Plex Mono",monospace;box-shadow:inset 0 2px 2px #ffffff66,inset 0 -3px 2px var(--edge),0 3px 5px #0003;outline:1px solid #0002}
#fm-panel:focus-visible {outline:3px solid var(--blue)}
#fm-panel > * {position:absolute;pointer-events:none}
#fm-lcd {left:370px;top:42px;width:480px;height:480px;background:var(--oled);box-shadow:0 0 0 15px var(--accidental),0 0 0 17px var(--rim),0 3px 4px 18px #0002;border-radius:5px}
.keybed,.rack {background:var(--well);border:2px solid var(--rim);border-radius:14px}
.keybed {inset:558px 34px 20px}
.rack {left:894px;top:219px;width:364px;height:171px}
.dial {display:grid;place-items:center;transform:translate(-50%,-50%);width:114px;height:114px;border-radius:50%;border:2px solid #7c858c;background:linear-gradient(135deg,#ffffff38,#747d8420)}
.dial.color {width:86px;height:86px}
.dial span {position:absolute;bottom:calc(100% + 12px);letter-spacing:1px;white-space:nowrap}
.dial i {width:69%;aspect-ratio:1;border-radius:50%;background:var(--role);box-shadow:inset 0 2px 3px #ffffff70,0 3px 0 color-mix(in srgb,var(--role) 62%,#455058),0 9px 12px #28343d50}
.dial i:after {content:'';display:block;margin:13% auto;width:7%;height:62%;background:var(--ink);border-radius:10px;transform-origin:50% 60%;transform:rotate(var(--angle,0deg))}
.dial.color i:after {background:#17344540;box-shadow:inset 1px 0 2px #0002}
.dial.grab {border-color:var(--blue)}
.fm-button,.note-key {background:var(--cap);box-shadow:var(--lift);display:grid;place-items:center}
.fm-button {width:50px;height:64px;border-radius:9px;font-size:16px;letter-spacing:-.5px}
.fm-button.oct {width:112px;height:44px;font-size:18px;letter-spacing:1px}
.fm-button[data-key="13"] {background:var(--orange);color:#192125;box-shadow:inset 0 1px 2px #ffbc9d,0 3px 0 #c8542a,0 7px 10px #242d3340}
.fm-button[data-key="12"] {--lamp:var(--green)}
.note-key {width:62px;height:106px;top:680px;border-radius:32px}
.note-key.sharp {height:94px;top:574px;background:var(--accidental);color:#f0f1ed;box-shadow:inset 0 1px 2px #ffffff24,0 3px 0 #0b0f12,0 7px 9px #24313a40}
.note-key span:empty {height:28px;width:4px;background:currentColor;opacity:.4;border-radius:4px}
[data-key]:after {content:'';position:absolute;bottom:13%;width:8px;height:8px;border-radius:50%;background:var(--lamp,var(--blue));opacity:var(--led,0);box-shadow:0 0 6px var(--lamp,var(--blue))}
#fm-panel [data-down] {transform:translateY(3px);box-shadow:var(--lift-lo);background:var(--blue);color:#092c3d}
#fm-panel [data-key="12"][data-down] {background:var(--green)}
#fm-panel [data-key="13"][data-down] {background:var(--orange);color:#fff}
.controls{display:flex;flex-direction:column;gap:17px;justify-content:center;min-width:0}
.head,.pair,.row{display:flex;align-items:center;justify-content:space-between;gap:9px}
h2{font-size:44px;letter-spacing:-2px;line-height:1.08;margin:4px 0 0;color:var(--black);font-weight:600}
.small,label,.counter{font:600 16px/1.3 "IBM Plex Mono",monospace;letter-spacing:1px;text-transform:uppercase}
select,button {font:600 18px/1.1 "IBM Plex Sans",sans-serif; background:var(--paper);color:var(--black);border:1.5px solid var(--hairline);border-radius:8px;min-height:50px;padding:0 14px;cursor:pointer}
select {display:block;width:100%;color-scheme:inherit;margin-top:6px;text-overflow:ellipsis}
select:focus-visible,button:focus-visible{outline:3px solid var(--signal);outline-offset:2px}
button:enabled:hover,select:hover{border-color:var(--signal)}
button:disabled {opacity:.42;cursor:default}
#power{min-width:127px;background:var(--studio-ink);color:var(--paper);display:flex;align-items:center;gap:9px;justify-content:center}
#power:before,#capture:before{content:'';display:inline-block;width:10px;height:10px;background:var(--signal);border-radius:50%}
#power[data-live=yes]:before{background:var(--green);box-shadow:0 0 7px #05d68b77}
#capture:before{background:var(--orange);margin-right:8px}
#capture[data-live=yes]{background:var(--orange);color:#192125}
#capture[data-live=yes]:before{border-radius:1px;background:white}
.note {font-size:17px;line-height:1.34;min-height:48px;margin:8px 0 0}
#screen {position:absolute;left:277.5px;top:31.5px;width:360px;height:360px;background:var(--oled);color:var(--oled-ink);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;border:0;border-radius:0;outline-offset:-5px;font-family:"IBM Plex Mono",monospace}
#screen b{font-size:50px;letter-spacing:-2px;line-height:1}
#screen span{font-size:18px;font-weight:400;letter-spacing:0}
#screen .symbol{color:var(--orange);font-size:43px;line-height:1.2}
#screen:hover .symbol {color:white}
#screen small{font-size:14px;letter-spacing:3px}
#sound-group{min-height:140px}
.pair button{flex:1;white-space:nowrap}
#bank-actions{margin-top:10px}
.meter {height:9px;background:var(--hairline);margin-top:12px;overflow:hidden}
#level{width:100%;height:100%;background:var(--signal);transform-origin:left;transform:scaleX(0)}
.tape {border-top:1px solid var(--hairline);padding-top:17px}
.tape .row {margin-bottom:12px}
#guide{color:var(--studio-ink);font:500 16px/1.45 "IBM Plex Mono",monospace;border-top:1px solid var(--hairline);padding-top:12px;min-height:59px}
</style>
<section class="instrument fm" aria-label="M-VAVE FM-1">
<div class="hardware">
<div id="fm-panel" role="group" aria-label="FM-1 controls and keyboard. Play with A W S E D F T G Y H U J K. Z and X change octave." tabindex="0">${surface()}</div>
<button id="screen" aria-label="Start FM-1"><small>M-VAVE</small><b>FM-1</b><span class="symbol">⏻</span><span id="prompt">Press to play</span></button>
</div>
<div class="controls">
<div class="head"><div><div class="small">M-VAVE</div><h2>FM-1</h2></div><button id="power">Power on</button></div>
<div><label for="engine">Instrument</label><select id="engine" aria-label="FM-1 instrument"><option value="stock">Stock FM · V15</option><option value="scintilla">Scintilla · Synthex</option><option value="sid">FM-1 SID · C64</option><option value="dock">Dock · Multi-synth</option></select><p class="note" id="about"></p></div>
<div id="sound-group">
<div id="stock"><label for="voice">Preset</label><select id="voice" aria-label="FM-1 preset"></select>
<div class="pair" id="bank-actions"><button id="load-bank">Open DX7 bank</button><button id="factory">Factory A</button></div>
<input hidden id="bank" type="file" accept=".syx,.vmem,.bin"></div>
<div id="alternate" hidden><div class="small">Play controls</div><p class="note" id="firmware-help"></p><div class="pair" id="bank-actions-alt"><button id="previous">Previous</button><button id="next">Next</button></div></div>
</div>
<div class="tape">
<div class="row"><span class="small">Stereo take</span><span class="counter" id="duration">00:00 / 01:00</span></div>
<div class="pair"><button id="capture" disabled>Record</button><button id="wave" disabled>Save WAV</button></div>
<div class="meter"><div id="level"></div></div>
</div>
<div id="guide">A–K · Play notes &nbsp; Z / X · Octave<br>Drag or scroll a knob to adjust</div>
</div>
</section>`;

const shortcuts = {
  z: 0,
  x: 1,
  1: 2,
  2: 3,
  3: 4,
  4: 5,
  5: 6,
  6: 7,
  7: 8,
  8: 9,
  9: 10,
  0: 11,
  ' ': 12,
};
const arrows = {
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  ArrowDown: [1, -1],
  ArrowUp: [1, 1],
  ',': [2, -1],
  '.': [2, 1],
};

// Decode RGB565 once per color. Give V15's gray display the Synth OLED
// contrast, retaining color cues and the alternative firmwares' own graphics.
export function displayColors(stock) {
  const rgb = new Uint8ClampedArray(65536 * 4);
  function tint(index, target, strength) {
    for (let channel = 0; channel < 3; channel++) {
      const base = oled.background[channel];
      rgb[index + channel] = base + (target[channel] - base) * strength;
    }
  }
  for (let p = 0; p < 65536; p++) {
    const r = ((p >> 11) * 255) / 31,
      g = (((p >> 5) & 63) * 255) / 63,
      b = ((p & 31) * 255) / 31,
      index = p * 4;
    if (stock && Math.max(r, g, b) - Math.min(r, g, b) < 9) {
      // V15 uses black ink on a mid-gray field (0x7bcf) and lighter controls.
      const tone = g < 122 ? (1 - g / 122) ** 1.4 : (g - 122) / 960;
      tint(index, oled.ink, tone);
    } else if (stock && Math.abs(r - g) < 15 && g > b && g >= 120) {
      // Yellow over gray. Chroma tracks the original coverage along the trace.
      tint(index, oled.trace, (g - b) / 255);
    } else {
      rgb[index] = r;
      rgb[index + 1] = g;
      rgb[index + 2] = b;
    }
    rgb[index + 3] = 255;
  }
  return new Uint32Array(rgb.buffer);
}
let stockDisplay, firmwareDisplay;

export function frontPanel(dom, host, master, actions) {
  const panel = dom.getElementById('fm-panel');
  const display = dom.getElementById('fm-lcd').getContext('2d', { alpha: false });
  const screen = display.createImageData(240, 240);
  const pixels = new Uint32Array(screen.data.buffer);
  const dials = panel.querySelectorAll('.dial');
  const caps = panel.querySelectorAll('[data-key]');
  const holds = new Map(),
    pointers = new Map();
  const pressed = new Uint8Array(41),
    turns = new Int32Array(7);
  const leds = new Uint8Array(41);
  let ui,
    request = 0,
    glow = -1;

  function draw() {
    request = 0;
    if (host.signal.aborted || !panel.isConnected) return;
    caps.forEach((cap, id) => {
      cap.toggleAttribute('data-down', pressed[id] > 0);
      cap.style.setProperty('--led', String(leds[id] / 100));
    });
    dials.forEach((knob, id) => {
      const angle = id === 7 ? -135 + (270 * master) / 1023 : turns[id] * 18;
      knob.style.setProperty('--angle', angle + 'deg');
      knob.classList.toggle('grab', id === glow);
    });
  }
  function paint() {
    if (!request) request = requestAnimationFrame(draw);
  }
  function frame(data, stock) {
    if (data.lcd) {
      const colors = stock
        ? (stockDisplay ??= displayColors(true))
        : (firmwareDisplay ??= displayColors(false));
      for (let i = 0; i < pixels.length; i++) pixels[i] = colors[data.lcd[i]];
      display.putImageData(screen, 0, 0);
    }
    // LEDs are multiplexed. A fully lit LED is on for about 8% of a scan.
    for (let id = 0; id < 41; id++) {
      const value = Math.round(Math.sqrt(Math.min(1, data.leds[id] / 0.08)) * 100);
      if (leds[id] !== value) {
        leds[id] = value;
        paint();
      }
    }
  }
  function release(source) {
    const id = holds.get(source);
    if (id === undefined) return;
    holds.delete(source);
    if (!--pressed[id]) actions.key(id, false);
    paint();
  }
  function press(source, id) {
    if (holds.has(source)) return;
    holds.set(source, id);
    if (!pressed[id]++) actions.key(id, true);
    paint();
  }
  function clear() {
    for (const source of holds.keys()) release(source);
    pointers.clear();
    glow = -1;
    leds.fill(0);
    paint();
  }
  function turn(id, delta) {
    if (id < 0 || id > 7 || !ui || !delta) return;
    if (id === 7) {
      master = Math.max(0, Math.min(1023, master + delta * 15));
      actions.pot(master);
    } else {
      turns[id] += delta;
      actions.encoder(id, ui.panel_enc_id(id), delta);
    }
    paint();
  }
  function at(e) {
    const r = panel.getBoundingClientRect();
    return (
      ui?.panel_hit(
        ((e.clientX - r.left) * 1280) / r.width,
        ((e.clientY - r.top) * 820) / r.height,
      ) ?? -1
    );
  }
  panel.onpointerdown = e => {
    if (e.button !== 0) return;
    const hit = at(e);
    if (hit < 0) return;
    panel.focus({ preventScroll: true });
    panel.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { hit, start: e.clientY });
    if (hit >= 100) press(e.pointerId, hit - 100);
    else {
      glow = hit;
      paint();
    }
  };
  panel.onpointermove = e => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    if (p.hit >= 114 && p.hit <= 140) {
      const hit = at(e);
      if (hit >= 114 && hit <= 140 && hit !== p.hit) {
        release(e.pointerId);
        press(e.pointerId, hit - 100);
        p.hit = hit;
      }
    } else if (p.hit <= 7) {
      const delta = Math.trunc((p.start - e.clientY) / 6);
      if (delta) {
        p.start -= delta * 6;
        turn(p.hit, delta);
      }
    }
  };
  panel.onpointerup =
    panel.onlostpointercapture =
    panel.onpointercancel =
      e => {
        pointers.delete(e.pointerId);
        release(e.pointerId);
        glow = -1;
        paint();
      };
  panel.addEventListener(
    'wheel',
    e => {
      const id = at(e);
      if (id < 0 || id > 7) return;
      e.preventDefault();
      turn(id, -Math.sign(e.deltaY));
    },
    { passive: false },
  );
  dom.addEventListener('keydown', e => {
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.target instanceof HTMLSelectElement ||
      e.target instanceof HTMLInputElement ||
      !host.active()
    )
      return;
    if (e.target instanceof HTMLButtonElement && e.key === ' ') return;
    if (Object.hasOwn(arrows, e.key)) {
      e.preventDefault();
      turn(...arrows[e.key]);
      return;
    }
    const c = e.key.toLowerCase(),
      n = notes.indexOf(c);
    const id = n >= 0 ? n + 21 : c === ' ' && e.shiftKey ? 13 : shortcuts[c];
    if (!Number.isInteger(id)) return;
    e.preventDefault();
    if (!e.repeat) press(e.code, id);
  });
  document.addEventListener('keyup', e => release(e.code), { capture: true, signal: host.signal });
  host.signal.addEventListener('abort', () => {
    cancelAnimationFrame(request);
  });
  return {
    async init(wasm) {
      const result = await WebAssembly.instantiate(wasm, { env: { fm1_jit_compile: () => 0 } });
      if (host.signal.aborted) return;
      ui = result.instance.exports;
      ui.panel_board(0);
      paint();
    },
    frame,
    clear,
    master: () => master,
    focus: () => panel.focus({ preventScroll: true }),
  };
}
