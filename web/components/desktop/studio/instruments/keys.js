// Adapted from https://uiux-nonhumanintelligence.web.app/UIUX/studies/keyboard/
// The original device geometry and material rules live inside a shadow root.
export const template = String.raw`<style>
:host{color-scheme:dark;--accent:#cc0000;--canvas:#202124;--text:#ededeb;--muted:#a6a8a8;--mono:Consolas,'Courier New',monospace;--sans:'Arial Narrow','Helvetica Neue',Arial,sans-serif}
*{box-sizing:border-box}
:host{margin:0;background:var(--canvas);color:var(--text);font:14px var(--sans);min-width:280px}
button,input,select{font:inherit}
button{cursor:pointer}
button,a,summary,input,select{min-height:44px}
button:focus-visible,a:focus-visible,summary:focus-visible,[role=slider]:focus-visible{outline:3px solid var(--accent);outline-offset:4px}
a{color:inherit;text-decoration:none}
.instrument{position:relative;width:100%;min-width:918px;aspect-ratio:918/507;border-radius:22px;background:linear-gradient(115deg,#d7d9d7,#c6cac8 65%,#d4d7d5);box-shadow:inset 0 2px 2px #ffffffe0,inset 0 -2px 2px #8d9691,0 3px 0 #8b928f,0 22px 42px #0007;color:#343a38;user-select:none;color-scheme:light;overflow:hidden}
.upper{position:absolute;left:3.5%;right:3.5%;top:5%;height:42%;display:grid;grid-template-columns:25% 75%;gap:0}
.utilities{position:relative}
.strips{position:absolute;left:0;top:4%;width:49%;height:65%;display:flex;gap:14px}
.strip{width:50%;min-width:44px;border:1px solid #a6aeaa;border-radius:7px;background:linear-gradient(90deg,#c9cecb,#d5d9d6);box-shadow:inset 0 1px 3px #68716c33,0 1px 1px #fff9;touch-action:none;position:relative}
.strip:after{content:'';position:absolute;left:8px;right:8px;top:var(--position,50%);height:3px;background:var(--accent);opacity:.65}
.strip-label{position:absolute;bottom:-18px;width:100%;text-align:center;font:7px var(--mono);letter-spacing:1px}
.octaves{position:absolute;left:0;bottom:0;width:49%;display:flex;gap:8px}
.octaves button{width:50%;padding:0;border:1px solid #a7adaa;border-radius:4px;background:#b7bcb9;box-shadow:inset 0 1px 1px #fff9;color:#343a38;font:9px var(--mono)}
.oled{position:absolute;left:65%;right:0;top:4%;height:44px;background:linear-gradient(75deg,#222724,#444b46);border-radius:5px;box-shadow:inset 0 2px 4px #0008;color:#d2dcd4;padding:5px 7px;font:9px/1.7 var(--mono);overflow:hidden}
.brand{position:absolute;left:56%;top:36%;writing-mode:vertical-rl;transform:rotate(180deg);font:16px var(--sans);letter-spacing:2px}
.aux{position:absolute;left:78%;right:0;top:31%;bottom:0;display:grid;grid-template-rows:repeat(4,1fr);gap:4px}
.aux button{min-height:44px;border:1px solid #969e99;border-radius:4px;background:linear-gradient(#c2c7c3,#aeb6b0);font:8px var(--mono);color:#28302b;padding:0;box-shadow:inset 0 1px 1px #fff8}
.aux button[aria-pressed=true]{color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
.controls{display:grid;grid-template-rows:40% 60%;padding-left:20px}
.encoders{display:grid;grid-template-columns:repeat(8,1fr);gap:10px}
.encoder-unit{text-align:center;display:flex;align-items:center;flex-direction:column;gap:5px}
.encoder-label{font:7px var(--mono);letter-spacing:.3px}
.encoder{position:relative;width:48px;height:48px;min-height:44px;min-width:44px;border-radius:50%;background:#202523;box-shadow:0 3px 3px #68716c,0 5px 7px #555b5666,inset 0 1px 2px #ffffff66;touch-action:none;cursor:ns-resize}
.encoder-cap{position:absolute;inset:5px;background:linear-gradient(110deg,#454b47,#292e2b);clip-path:polygon(27% 0,73% 0,100% 27%,100% 73%,73% 100%,27% 100%,0 73%,0 27%);border:2px solid #141816;transform:rotate(-135deg)}
.encoder-cap:after{content:'';position:absolute;top:2px;left:48%;width:2px;height:7px;background:#b4bcb5}
.encoder-value{font:7px var(--mono);color:#454d47}
.pads{display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(2,1fr);gap:10px 16px}
.pad{min-height:44px;padding:0;border:1px solid #919b94;border-radius:3px;background:linear-gradient(115deg,#bcc3bd,#a8b1aa);box-shadow:inset 0 2px 2px #ffffff99,0 2px 0 #838d86;color:#364038;font:8px var(--mono)}
.pad[aria-pressed=true]{background:#a8a69f;color:var(--accent);box-shadow:inset 0 0 0 2px var(--accent)}
.key-deck{position:absolute;left:4%;right:4%;bottom:0;height:47%;background:#252b27;border:1px solid #8a938b;border-radius:2px}
.whites{display:flex;width:100%;height:100%;gap:1px}
.key{border:0;position:relative;touch-action:none}
.white{flex:1;min-width:0;border-radius:0 0 6px 6px;background:linear-gradient(100deg,#e0e4df,#cbd1ca);box-shadow:inset 0 1px 2px #fff,0 -1px 2px #737d75}
.black{position:absolute;top:0;width:44px;height:62%;padding:0;background:transparent;z-index:2}
.black .key-cap{position:absolute;inset:0 7px 0;background:linear-gradient(95deg,#111612,#303632 50%,#151b17);border:1px solid #050906;border-radius:0 0 3px 3px;box-shadow:0 3px 1px #171d18,inset 0 0 0 2px #475047}
.key-hint{position:absolute;bottom:14px;left:0;right:0;font:8px var(--mono);color:#707b71;pointer-events:none}
.black .key-hint{bottom:12px;color:#a0aba2}
.key[data-down=true]{background:#bdc3bc}
.white[data-down=true]{box-shadow:inset 0 3px 10px #69766c}
.key[data-down=true] .key-hint{color:var(--accent)}
.black[data-down=true] .key-cap{background:#333a32;box-shadow:inset 0 0 0 2px var(--accent)}
.legend{position:absolute;left:4%;right:4%;top:49%;display:flex;justify-content:space-between;font:7px var(--mono);color:#525c54}
details{border-top:1px solid #414346;margin-top:25px}
summary{cursor:pointer;display:flex;align-items:center;font:11px var(--mono);letter-spacing:1px}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}
@media(max-width:650px){.shell{padding:0 14px}
}
@media(prefers-reduced-motion:reduce){*{transition:none!important}
}
.instrument{background:linear-gradient(115deg,#d9d9d9,#c9c9c9 65%,#d6d6d6);color:#363636}
.strip{background:linear-gradient(90deg,#cdcdcd,#d8d8d8);border-color:#ababab}
.encoder{background:#242424}
.encoder-cap{background:linear-gradient(110deg,#484848,#2c2c2c);border-color:#171717}
.pad{background:linear-gradient(115deg,#c0c0c0,#adadad);border-color:#969696;color:#393939}
.white{background:linear-gradient(100deg,#e3e3e3,#cecece)}
.black .key-cap{background:linear-gradient(95deg,#141414,#333333 50%,#181818);border-color:#080808;box-shadow:0 3px 1px #1b1b1b,inset 0 0 0 2px #4c4c4c}
.aux button,.octaves button{background:linear-gradient(#c5c5c5,#b3b3b3);color:#303030}
.oled{background:linear-gradient(75deg,#252525,#484848);color:#dedede}
.oled div{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
.key-deck{background:#282828}
.white[data-down=true]{background:#c0c0c0}
.black[data-down=true] .key-cap{background:#363636}
.strip-label,.encoder-label,.encoder-value,.key-hint,.legend{color:#555}
.black .key-hint{color:#aaa}
.aux button[aria-pressed=true]{color:var(--accent)}
.key[data-down=true] .key-hint{color:var(--accent)}
.instrument{--case:#eeefeb;--well:#dddeda;--cap:#eeefeb;--ink:#555c61;--edge:#b6bbb8;--rim:#5e6264;--cap-high:#f6f7f3;--cap-low:#d7dad6;--pad-high:#e4e5e1;--pad-low:#d7dad6;--pressed:#f6f7f3;--highlight:#ffffff99;--tick:#555c61;--cast:#242d3330;background:var(--case);color:var(--ink);box-shadow:inset 0 2px 2px var(--highlight),inset 0 -2px 2px var(--edge),0 3px 0 var(--edge),0 22px 42px #0007}
.instrument[data-finish=obsidian]{--case:#33373a;--well:#35383b;--cap:#4b4f51;--ink:#d3d8d8;--edge:#25292c;--rim:#171a1c;--cap-high:#555a5c;--cap-low:#35383b;--pad-high:#414649;--pad-low:#35383b;--pressed:#555a5c;--highlight:#ffffff33;--tick:#d3d8d8;--cast:#00000066;color-scheme:dark}
.instrument .brand,.instrument .strip-label,.instrument .encoder-label,.instrument .encoder-value,.instrument .legend,.instrument .pad,.instrument .aux button,.instrument .octaves button{color:var(--ink)}
.instrument .pad[aria-pressed=true],.instrument .aux button[aria-pressed=true]{background:var(--pressed);border-color:var(--accent);box-shadow:inset 0 0 0 2px var(--accent);color:var(--ink)}
.instrument .white .key-hint{color:#414649}
.instrument .black .key-hint{color:#d3d8d8}
.instrument .white[data-down=true]{box-shadow:inset 0 0 0 2px var(--accent),inset 0 3px 10px #69766c}
.instrument .black[data-down=true]{background:transparent}
.instrument .black[data-down=true] .key-cap{box-shadow:inset 0 0 0 2px var(--accent)}
.instrument .encoder{background:var(--rim);box-shadow:0 3px 3px var(--edge),0 5px 7px var(--cast),inset 0 1px 2px var(--highlight)}
.instrument .encoder-cap,.instrument .aux button,.instrument .octaves button{background:linear-gradient(110deg,var(--cap-high),var(--cap-low));border-color:var(--rim)}
.instrument .encoder-cap:after{background:var(--tick)}
.instrument .strip{background:linear-gradient(90deg,var(--pad-low),var(--cap),var(--well));border-color:var(--edge);box-shadow:inset 0 1px 3px var(--cast),0 1px 1px var(--highlight)}
.instrument .pad{background:linear-gradient(115deg,var(--pad-high),var(--pad-low));border-color:var(--rim);box-shadow:inset 0 2px 2px var(--highlight),0 2px 0 var(--edge)}
.instrument .oled{background:#0b0e0c;color:#d3d8d8}
.instrument .key-deck{border-color:var(--edge)}
</style>
<section class="instrument" id="keyboard-controller" aria-label="Enochian MIDI Keyboard">
<div class="upper">
<div class="utilities">
<div class="strips">
<div class="strip" id="pitch-strip" data-strip="pitch" role="slider" tabindex="0" aria-label="Pitch bend" aria-valuemin="-2" aria-valuemax="2" aria-valuenow="0">
<span class="strip-label">PITCH</span>
</div>
<div class="strip" id="mod-strip" data-strip="mod" role="slider" tabindex="0" aria-label="Modulation" aria-valuemin="0" aria-valuemax="127" aria-valuenow="0">
<span class="strip-label">MOD</span>
</div>
</div>
<div class="octaves">
<button id="octave-down" aria-label="Octave down">OCT−</button>
<button id="octave-up" aria-label="Octave up">OCT+</button>
</div>
<div class="oled" role="status">
<div id="screen-top">MIDI / 25</div>
<div id="screen-bottom">SOUND OFF</div>
</div>
<div class="brand">ENOCHIAN</div>
<div class="aux">
<button id="sound-toggle" aria-pressed="false">SOUND</button>
<button id="midi-guide">MIDI</button>
<button id="arp-toggle" aria-pressed="false">ARP</button>
<button id="scale-toggle" aria-pressed="false">SCALE</button>
</div>
</div>
<div class="controls">
<div class="encoders" id="encoders">
</div>
<div class="pads" id="pads">
</div>
</div>
</div>
<div class="legend">
<span>TOUCH / PITCH + MOD</span>
<span>CHORDS · VOICES · TRANSPORT</span>
<span>MIDI / C4—C6</span>
</div>
<div class="key-deck" id="keys">
<div class="whites" id="whites">
</div>
<div id="blacks">
</div>
</div>
</section>`;

export function mount(dom, host) {
  const listen = (target, event, handler) =>
    target.addEventListener(event, handler, { signal: host.signal });

  const $ = id => dom.getElementById(id),
    $$ = s => [...dom.querySelectorAll(s)];
  const instrument = $('keyboard-controller');
  const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const MAP = [
    'a',
    'w',
    's',
    'e',
    'd',
    'f',
    't',
    'g',
    'y',
    'h',
    'u',
    'j',
    'k',
    'o',
    'l',
    'p',
    ';',
    "'",
    '[',
    ']',
    '=',
    '\\',
    'Backspace',
    '/',
    'z',
  ];
  const cells = new Map();
  let wi = 0;
  for (let n = 0; n < 25; n++) {
    const black = [1, 3, 6, 8, 10].includes(n % 12),
      b = document.createElement('button');
    b.className = 'key ' + (black ? 'black' : 'white');
    b.dataset.key = n;
    b.dataset.down = 'false';
    b.setAttribute('aria-label', NAMES[n % 12] + (4 + Math.floor(n / 12)));
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML =
      (black ? '<span class="key-cap"></span>' : '') +
      '<span class="key-hint">' +
      (MAP[n] === 'Backspace' ? '⌫' : MAP[n].toUpperCase()) +
      '</span>';
    if (black) {
      b.style.left = `calc(${(wi / 15) * 100}% - 22px)`;
      $('blacks').append(b);
    } else {
      $('whites').append(b);
      wi++;
    }
    cells.set(n, b);
  }
  const CONFIG = {
    mode: [0, 3, 1, 0],
    oct: [-3, 3, 1, 0],
    latch: [0, 1, 1, 0],
    gate: [10, 95, 5, 70],
    swing: [0, 45, 5, 0],
    tempo: [40, 240, 1, 110],
    rate: [0, 3, 1, 1],
    transpose: [-12, 12, 1, 0],
  };
  for (const [name, [min, max, , value]] of Object.entries(CONFIG)) {
    const d = document.createElement('div');
    d.className = 'encoder-unit';
    d.innerHTML = `<span class="encoder-label">${name.toUpperCase()}</span><div class="encoder" id="encoder-${name}" data-encoder="${name}" role="slider" tabindex="0" aria-label="${name}" aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${value}"><span class="encoder-cap"></span></div><output class="encoder-value" id="value-${name}">${value}</output>`;
    $('encoders').append(d);
  }
  const PAD_NAMES = [
    'C MAJ',
    'D MIN',
    'E MIN',
    'F MAJ',
    'G MAJ',
    'A MIN',
    'B DIM',
    'C OCT',
    'SYNTH',
    'SOFT',
    'BRIGHT',
    'PLUCK',
    'ARP',
    'LATCH',
    'TAP',
    'ALL OFF',
  ];
  for (let n = 0; n < 16; n++) {
    const b = document.createElement('button');
    b.className = 'pad';
    b.dataset.pad = n;
    b.setAttribute('aria-label', PAD_NAMES[n]);
    b.setAttribute('aria-pressed', 'false');
    b.textContent = PAD_NAMES[n];
    $('pads').append(b);
  }
  $('midi-guide').onclick = () => host.panel('midi');
  /* Canticle source ownership + native triangle/sine envelope, adapted from op-1. */
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
    emit = (name, detail) =>
      instrument.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }));
  const state = {
    mode: 0,
    oct: 0,
    latch: 0,
    gate: 70,
    swing: 0,
    tempo: 110,
    rate: 1,
    transpose: 0,
    bend: 0,
    mod: 0,
    arp: false,
    scale: false,
    preset: 0,
  };
  const held = new Map(),
    voices = new Map(),
    graphs = new Set();
  let ctx = null,
    master = null,
    analyser = null,
    enabled = false,
    desired = false,
    epoch = 0;
  const hz = m => 440 * 2 ** ((m - 69) / 12),
    absolute = n => clamp(60 + state.oct * 12 + state.transpose + n, 0, 127);
  function render() {
    for (const [n, b] of cells) {
      const down = [...held.values()].some(v => v.note === n);
      b.dataset.down = String(down);
      b.setAttribute('aria-pressed', String(down));
      const m = absolute(n);
      b.setAttribute('aria-label', NAMES[m % 12] + (Math.floor(m / 12) - 1));
    }
    $('sound-toggle').setAttribute('aria-pressed', String(enabled));
    $('screen-bottom').textContent = (enabled ? 'ON' : 'OFF') + ' / ' + held.size;
    $('screen-bottom').setAttribute(
      'aria-label',
      (enabled ? 'Sound on' : 'Sound off') + '; ' + held.size + ' notes held',
    );
    $('live-status').textContent = held.size
      ? Array.from(held.values(), v => NAMES[v.midi % 12] + (Math.floor(v.midi / 12) - 1)).join(
          ' · ',
        )
      : 'Ready · ' + (enabled ? 'sound on' : 'sound off');
  }
  function releaseGraph(g, fast = false) {
    if (!g) return;
    const t = ctx.currentTime;
    g.g.gain.cancelScheduledValues(t);
    g.g.gain.setTargetAtTime(0.0001, t, fast ? 0.003 : 0.015);
    for (const o of [g.o, g.o2]) {
      try {
        o.stop(t + (fast ? 0.02 : 0.1));
      } catch {
        /* already released */
      }
    }
  }
  function startVoice(midi, source, announce = true) {
    if (voices.has(midi)) return;
    if (announce) emit('canticle:note', { phase: 'on', midi, source });
    const v = { midi, source, graph: null };
    voices.set(midi, v);
    if (!enabled || !ctx || ctx.state !== 'running' || graphs.size >= 16) return;
    const t = ctx.currentTime,
      o = ctx.createOscillator(),
      o2 = ctx.createOscillator(),
      g2 = ctx.createGain(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    o.type = 'triangle';
    o2.type = 'sine';
    o.frequency.value = hz(midi + state.bend);
    o2.frequency.value = hz(midi + state.bend) * 2;
    g2.gain.value = 0.25 + (state.mod / 127) * 0.3;
    f.type = 'lowpass';
    f.frequency.value = [2400, 1000, 6000, 3400][state.preset] + state.mod * 24;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.3);
    o.connect(f);
    o2.connect(g2).connect(f);
    f.connect(g).connect(master);
    const graph = { o, o2, g, g2, f, midi };
    v.graph = graph;
    graphs.add(graph);
    let ended = 0;
    const finish = () => {
      if (++ended < 2) return;
      graphs.delete(graph);
      for (const node of [o, o2, g, g2, f]) node.disconnect();
    };
    o.onended = finish;
    o2.onended = finish;
    o.start();
    o2.start();
  }
  function stopVoice(midi, source, fast = false) {
    const v = voices.get(midi);
    if (!v) return;
    voices.delete(midi);
    releaseGraph(v.graph, fast);
    emit('canticle:note', { phase: 'off', midi, source });
  }
  function releaseHeld() {
    epoch++;
    for (const s of [...held.keys()]) noteOff(s, true);
    for (const [m, v] of voices) stopVoice(m, v.source, true);
    for (const g of graphs) releaseGraph(g, true);
    state.bend = 0;
    render();
  }
  async function toggleSound() {
    desired = !desired;
    const token = ++epoch;
    if (!desired) {
      enabled = false;
      for (const g of graphs) releaseGraph(g, true);
      for (const v of voices.values()) v.graph = null;
      if (master) master.gain.setTargetAtTime(0, ctx.currentTime, 0.003);
      render();
      return;
    }
    try {
      if (!ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) throw new Error('Web Audio unsupported');
        ctx = host.context ?? new C();
        master = ctx.createGain();
        master.gain.value = 0.18;
        analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        const limiter = ctx.createDynamicsCompressor();
        master.connect(limiter).connect(analyser).connect(host.output(ctx));
      }
      const opening = ctx;
      await opening.resume();
      if (token !== epoch || !desired || ctx !== opening || (!host.context && document.hidden)) return;
      enabled = true;
      master.gain.setTargetAtTime(0.18, opening.currentTime, 0.003);
      for (const [m, v] of [...voices]) {
        voices.delete(m);
        startVoice(m, v.source, false);
      }
      render();
    } catch (e) {
      if (token !== epoch) return;
      desired = enabled = false;
      $('live-status').textContent = 'Audio unavailable · ' + e.message;
    }
  }
  $('sound-toggle').onclick = toggleSound;
  for (const [n, b] of cells) {
    b.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      b.focus({ preventScroll: true });
      try {
        b.setPointerCapture(e.pointerId);
      } catch {
        /* already released */
      }
      noteOn(n, 'pointer:' + e.pointerId);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      b.addEventListener(type, e => noteOff('pointer:' + e.pointerId));
    b.addEventListener('keydown', e => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) noteOn(n, 'focus:' + e.key);
      }
    });
  }
  dom.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName))
      return;
    const n = MAP.findIndex(k => k.toLowerCase() === e.key.toLowerCase());
    if (n >= 0) {
      e.preventDefault();
      if (!e.repeat) noteOn(n, 'key:' + e.key.toLowerCase());
    }
  });
  listen(document, 'keyup', e => {
    noteOff('key:' + e.key.toLowerCase());
    noteOff('focus:' + e.key);
  });
  function haltAudio() {
    epoch++;
    desired = enabled = false;
    panic();
    for (const g of graphs) {
      for (const node of [g.o, g.o2]) {
        try {
          node.stop();
        } catch {
          /* already released */
        }
      }
      for (const node of [g.o, g.o2, g.g, g.g2, g.f]) {
        try {
          node.disconnect();
        } catch {
          /* already released */
        }
      }
    }
    graphs.clear();
    if (master) master.disconnect();
    if (analyser) analyser.disconnect();
    const closing = ctx;
    ctx = master = analyser = null;
    if (closing && closing !== host.context && closing.state !== 'closed') closing.close().catch(() => {});
    render();
  }
  if (!host.context) listen(window, 'blur', haltAudio);
  listen(window, 'pagehide', haltAudio);
  listen(document, 'visibilitychange', () => {
    if (!host.context && document.hidden) haltAudio();
  });
  render();
  function restartArp() {
    clearTimeout(arpTimer);
    clearTimeout(gateTimer);
    if (arpPitch !== null) {
      stopVoice(arpPitch, 'arp', true);
      arpPitch = null;
    }
    if (!state.arp || !held.size) return;
    arpStep();
  }
  let arpTimer = 0,
    gateTimer = 0,
    arpPitch = null,
    arpIndex = 0;
  function arpStep() {
    if (!state.arp || !held.size) return;
    const pitches = [...new Set([...held.values()].map(v => v.midi))].sort((a, b) => a - b);
    let index = arpIndex % pitches.length;
    if (state.mode === 1) index = pitches.length - 1 - index;
    else if (state.mode === 2) {
      const span = Math.max(1, 2 * pitches.length - 2),
        i = arpIndex % span;
      index = i < pitches.length ? i : span - i;
    } else if (state.mode === 3) index = Math.floor(Math.random() * pitches.length);
    const m = pitches[index];
    arpPitch = m;
    startVoice(m, 'arp');
    const ms =
      (60000 / state.tempo) *
      [1, 0.5, 1 / 3, 0.25][state.rate] *
      (1 + ((arpIndex % 2 ? -1 : 1) * state.swing) / 100);
    gateTimer = setTimeout(
      () => {
        stopVoice(m, 'arp');
        if (arpPitch === m) arpPitch = null;
      },
      (ms * state.gate) / 100,
    );
    arpIndex++;
    arpTimer = setTimeout(arpStep, ms);
  }

  function noteOn(note, source) {
    if (held.has(source) || held.size >= 32) return;
    let midi = absolute(note);
    if (state.scale) {
      while (![0, 2, 4, 5, 7, 9, 11].includes(midi % 12) && midi > 0) midi--;
    }
    held.set(source, { note, midi });
    if (!state.arp) startVoice(midi, source);
    else if (!arpTimer) restartArp();
    render();
  }
  function noteOff(source, force = false) {
    const v = held.get(source);
    if (!v) return;
    if (state.latch && !force) {
      held.delete(source);
      held.set('latch:' + source, v);
      return;
    }
    held.delete(source);
    if (!state.arp && ![...held.values()].some(x => x.midi === v.midi)) stopVoice(v.midi, source);
    if (state.arp && !held.size) {
      clearTimeout(arpTimer);
      clearTimeout(gateTimer);
      arpTimer = 0;
      if (arpPitch !== null) stopVoice(arpPitch, 'arp', true);
      arpPitch = null;
    }
    render();
  }
  function panic() {
    clearTimeout(arpTimer);
    clearTimeout(gateTimer);
    arpTimer = 0;
    arpPitch = null;
    releaseHeld();
    $$('[data-pad]')
      .slice(0, 8)
      .forEach(b => b.setAttribute('aria-pressed', 'false'));
    setStrip('pitch', 0);
  }
  function setArp(on) {
    panic();
    state.arp = on;
    $('arp-toggle').setAttribute('aria-pressed', String(on));
    $$('[data-pad="12"]').forEach(b => b.setAttribute('aria-pressed', String(on)));
  }
  $('arp-toggle').onclick = () => setArp(!state.arp);
  $('scale-toggle').onclick = () => {
    panic();
    state.scale = !state.scale;
    $('scale-toggle').setAttribute('aria-pressed', String(state.scale));
  };
  function updateVoices() {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const g of graphs) {
      g.o.frequency.setTargetAtTime(hz(g.midi + state.bend), t, 0.01);
      g.o2.frequency.setTargetAtTime(hz(g.midi + state.bend) * 2, t, 0.01);
      g.g2.gain.setTargetAtTime(0.25 + (state.mod / 127) * 0.3, t, 0.01);
      g.f.frequency.setTargetAtTime(
        [2400, 1000, 6000, 3400][state.preset] + state.mod * 24,
        t,
        0.01,
      );
    }
  }
  function parameter(name, value) {
    if (name === 'oct' || name === 'transpose') panic();
    if (name === 'latch' && !value) panic();
    state[name] = value;
    if (name === 'latch')
      dom.querySelector('[data-pad="13"]').setAttribute('aria-pressed', String(!!value));
    const el = $('encoder-' + name);
    el.setAttribute('aria-valuenow', value);
    const text =
      name === 'mode'
        ? ['UP', 'DOWN', 'BOUNCE', 'RANDOM'][value]
        : name === 'rate'
          ? ['¼', '⅛', '⅛T', '¹⁄₁₆'][value]
          : name === 'latch'
            ? value
              ? 'ON'
              : 'OFF'
            : String(value);
    el.setAttribute('aria-valuetext', text);
    $('value-' + name).textContent = text;
    const [min, max] = CONFIG[name];
    el.querySelector('.encoder-cap').style.transform =
      `rotate(${-135 + ((value - min) / (max - min)) * 270}deg)`;
    emit('canticle:parameter', { parameter: name, value });
    if (state.arp) restartArp();
    render();
  }
  function makeKnob(el, name) {
    const [min, max, step, defaultValue] = CONFIG[name];
    const set = v => parameter(name, clamp(Math.round(v / step) * step, min, max));
    let p = null,
      y = 0,
      v = 0;
    el.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      el.focus({ preventScroll: true });
      p = e.pointerId;
      y = e.clientY;
      v = state[name];
      el.setPointerCapture(p);
    });
    el.addEventListener('pointermove', e => {
      if (p === e.pointerId) set(v + ((y - e.clientY) / 160) * (max - min));
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      el.addEventListener(type, () => (p = null));
    listen(window, 'blur', () => (p = null));
    el.addEventListener('dblclick', () => set(defaultValue));
    el.addEventListener('keydown', e => {
      const d = {
        ArrowUp: step,
        ArrowRight: step,
        ArrowDown: -step,
        ArrowLeft: -step,
        PageUp: step * 10,
        PageDown: -step * 10,
      }[e.key];
      if (d !== undefined) {
        e.preventDefault();
        set(state[name] + d);
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        set(e.key === 'Home' ? min : max);
      }
    });
    parameter(name, defaultValue);
  }
  for (const name of Object.keys(CONFIG)) makeKnob($('encoder-' + name), name);
  $('octave-down').onclick = () => parameter('oct', clamp(state.oct - 1, -3, 3));
  $('octave-up').onclick = () => parameter('oct', clamp(state.oct + 1, -3, 3));
  function setStrip(name, value) {
    const key = name === 'pitch' ? 'bend' : 'mod';
    state[key] = clamp(value, name === 'pitch' ? -2 : 0, name === 'pitch' ? 2 : 127);
    const el = $(name + '-strip');
    el.setAttribute('aria-valuenow', state[key]);
    el.style.setProperty(
      '--position',
      (name === 'pitch' ? 50 - state.bend * 24 : 97 - (state.mod / 127) * 94) + '%',
    );
    updateVoices();
    emit('canticle:parameter', { parameter: key, value: state[key] });
  }
  for (const name of ['pitch', 'mod']) {
    const el = $(name + '-strip');
    let pointer = null;
    const move = e => {
      const r = el.getBoundingClientRect(),
        fraction = clamp(1 - (e.clientY - r.top) / r.height, 0, 1);
      setStrip(name, name === 'pitch' ? (fraction - 0.5) * 4 : Math.round(fraction * 127));
    };
    el.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      pointer = e.pointerId;
      el.setPointerCapture(pointer);
      move(e);
    });
    el.addEventListener('pointermove', e => {
      if (pointer === e.pointerId) move(e);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      el.addEventListener(type, () => {
        pointer = null;
        if (name === 'pitch') setStrip(name, 0);
      });
    el.addEventListener('keydown', e => {
      const key = name === 'pitch' ? 'bend' : 'mod',
        step = name === 'pitch' ? 0.1 : 1;
      if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        setStrip(
          name,
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? name === 'pitch'
                ? 2
                : 127
              : state[key] + (e.key === 'ArrowUp' ? step : -step),
        );
      }
    });
    setStrip(name, 0);
  }
  const CHORDS = [
    [0, 4, 7],
    [2, 5, 9],
    [4, 7, 11],
    [5, 9, 12],
    [7, 11, 14],
    [9, 12, 16],
    [11, 14, 17],
    [0, 12, 24],
  ];
  let lastTap = 0;
  for (const b of $$('[data-pad]')) {
    const n = Number(b.dataset.pad);
    if (n < 8) {
      const press = source => {
        b.setAttribute('aria-pressed', 'true');
        for (const note of CHORDS[n]) noteOn(note, source + ':' + note);
      };
      const release = source => {
        b.setAttribute('aria-pressed', 'false');
        for (const note of CHORDS[n]) noteOff(source + ':' + note);
      };
      b.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        e.preventDefault();
        b.focus({ preventScroll: true });
        try {
          b.setPointerCapture(e.pointerId);
        } catch {
          /* already released */
        }
        press('pad:' + e.pointerId);
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
        b.addEventListener(type, e => release('pad:' + e.pointerId));
      b.addEventListener('keydown', e => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          if (!e.repeat) press('padfocus:' + n + ':' + e.key);
        }
      });
      listen(document, 'keyup', e => {
        if (held.has('padfocus:' + n + ':' + e.key + ':' + CHORDS[n][0]))
          release('padfocus:' + n + ':' + e.key);
      });
    } else
      b.onclick = () => {
        if (n < 12) {
          state.preset = n - 8;
          updateVoices();
          $$('[data-pad]')
            .filter(x => +x.dataset.pad >= 8 && +x.dataset.pad < 12)
            .forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          $('screen-top').textContent = PAD_NAMES[n];
        } else if (n === 12) setArp(!state.arp);
        else if (n === 13) parameter('latch', 1 - state.latch);
        else if (n === 14) {
          const now = performance.now();
          if (lastTap && now - lastTap < 2000)
            parameter('tempo', clamp(Math.round(60000 / (now - lastTap)), 40, 240));
          lastTap = now;
        } else panic();
      };
  }
  /* Optional Web MIDI boundary: explicit consent, explicit output, tracked original route. */
  instrument.addEventListener('canticle:note', e => {
    const { phase, midi } = e.detail;
    if (phase === 'on') {
      host.send(0x90, midi, 100);
    } else {
      host.send(0x80, midi, 0);
    }
  });
  instrument.addEventListener('canticle:parameter', e => {
    const { parameter: p, value: v } = e.detail;
    if (p === 'bend') {
      const bend = clamp(Math.round(8192 + (v / 2) * 8191), 0, 16383);
      host.send(0xe0, bend & 127, bend >> 7);
    } else if (p === 'mod') host.send(0xb0, 1, Math.round(v));
    else if (CONFIG[p]) {
      const [min, max] = CONFIG[p],
        index = Object.keys(CONFIG).indexOf(p);
      host.send(0xb0, 20 + index, clamp(Math.round(((v - min) / (max - min)) * 127), 0, 127));
    }
  });
  if (host.saved) {
    for (const [name, [min, max]] of Object.entries(CONFIG)) {
      const v = host.saved[name];
      if (Number.isInteger(v) && v >= min && v <= max) parameter(name, v);
    }
    if (host.saved.scale) $('scale-toggle').click();
    if (host.saved.arp) setArp(true);
    if (Number.isFinite(host.saved.mod)) setStrip('mod', host.saved.mod);
    if (Number.isInteger(host.saved.preset) && host.saved.preset >= 0 && host.saved.preset < 4)
      dom.querySelector('[data-pad="' + (host.saved.preset + 8) + '"]')?.click();
  }
  return {
    snapshot: () => ({ ...state, bend: 0 }),
    status: () => ({ playing: held.size > 0 || voices.size > 0 }),
    silence: haltAudio,
    dispose: haltAudio,
    message(kind, n, v) {
      const source = 'midi:' + n;
      if (kind === 0x90) noteOn(n - 60, source);
      if (kind === 0x80) noteOff(source);
      if (kind === 0xe0) setStrip('pitch', ((v << 7) + n - 8192) / 4096);
      if (kind === 0xb0 && n === 1) setStrip('mod', v);
    },
  };
}
