// UI uses the same FM-1 panel, LCD pixels and hit regions as fm1-emu.
// See desktop/assets/fm1/LICENSE (Joakim Eriksson, MIT).
export const template = `<style>
.fm {display:grid; grid-template-columns:960px 320px; align-items:stretch; gap:28px; font:500 19px/1.38 "IBM Plex Sans",sans-serif; color:var(--studio-ink); user-select:none}
.fm * {box-sizing:border-box}
[hidden]{display:none!important}
.hardware {position:relative;height:615px;align-self:center}
#fm-panel {display:block; width:960px;height:615px;touch-action:none;border-radius:32px;cursor:pointer;background:#1c2023;outline-offset:3px}
#fm-panel:focus-visible {outline:3px solid var(--signal)}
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
#power[data-live=yes]:before{background:#61d68b;box-shadow:0 0 7px #48cd8177}
#capture:before{background:#e84037;margin-right:8px}
#capture[data-live=yes]{background:#be2d2d;color:white}
#capture[data-live=yes]:before{border-radius:1px;background:white}
.note {font-size:17px;line-height:1.34;min-height:48px;margin:8px 0 0}
#screen {position:absolute;inset:5.1% 33.6% 36.5% 28.9%;background:#11191c;color:#e6ece9;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;border:0;border-radius:0;outline-offset:-5px;font-family:"IBM Plex Mono",monospace}
#screen b{font-size:50px;letter-spacing:-2px;line-height:1}
#screen span{font-size:18px;font-weight:400;letter-spacing:0}
#screen .symbol{color:#ff7844;font-size:43px;line-height:1.2}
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
<canvas id="fm-panel" width="1280" height="820" aria-label="FM-1 controls and keyboard. Play with A W S E D F T G Y H U J K. Z and X change octave." tabindex="0"></canvas>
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

const notes = "awsedftgyhujkolp;'";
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

export function frontPanel(dom, host, master, actions) {
  const canvas = dom.getElementById('fm-panel');
  const ctx = canvas.getContext('2d', { alpha: false });
  const holds = new Map(),
    pointers = new Map();
  const pressed = new Uint8Array(41),
    turns = new Int32Array(7);
  let ui,
    request = 0,
    glow = -1;
  const draw = () => {
    request = 0;
    if (!ui || host.signal.aborted || !canvas.isConnected) return;
    for (let i = 0; i < pressed.length; i++) ui.panel_set(0, i, pressed[i] ? 1 : 0);
    for (let i = 0; i < 7; i++) ui.panel_set(1, i, turns[i]);
    ui.panel_set(2, 0, master);
    for (let i = 0; i < 8; i++) ui.panel_set(3, i, Number(i === glow));
    const ptr = ui.panel_draw();
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(ui.memory.buffer, ptr, 1280 * 820 * 4), 1280, 820),
      0,
      0,
    );
  };
  function paint() {
    if (!request) request = requestAnimationFrame(draw);
  }
  function theme() {
    ui?.panel_theme(dom.querySelector('.fm').dataset.finish === 'obsidian' ? 2 : 1);
    paint();
  }
  const observer = new MutationObserver(theme);
  observer.observe(dom.querySelector('.fm'), {
    attributes: true,
    attributeFilter: ['data-finish'],
  });
  function frame(data) {
    if (data.lcd) new Uint16Array(ui.memory.buffer, ui.panel_lcd(), 240 * 240).set(data.lcd);
    new Float32Array(ui.memory.buffer, ui.panel_leds(), 41).set(data.leds);
    paint();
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
    if (ui) new Float32Array(ui.memory.buffer, ui.panel_leds(), 41).fill(0);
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
    const r = canvas.getBoundingClientRect();
    return (
      ui?.panel_hit(
        ((e.clientX - r.left) * 1280) / r.width,
        ((e.clientY - r.top) * 820) / r.height,
      ) ?? -1
    );
  }
  canvas.onpointerdown = e => {
    if (e.button !== 0) return;
    const hit = at(e);
    if (hit < 0) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { hit, start: e.clientY });
    if (hit >= 100) press(e.pointerId, hit - 100);
    else {
      glow = hit;
      paint();
    }
  };
  canvas.onpointermove = e => {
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
  canvas.onpointerup =
    canvas.onlostpointercapture =
    canvas.onpointercancel =
      e => {
        pointers.delete(e.pointerId);
        release(e.pointerId);
        glow = -1;
        paint();
      };
  canvas.addEventListener(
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
    observer.disconnect();
    cancelAnimationFrame(request);
  });
  return {
    async init(wasm) {
      const result = await WebAssembly.instantiate(wasm, { env: { fm1_jit_compile: () => 0 } });
      if (host.signal.aborted) return;
      ui = result.instance.exports;
      ui.panel_board(0);
      theme();
    },
    frame,
    clear,
    master: () => master,
    focus: () => canvas.focus({ preventScroll: true }),
  };
}
