// Adapted from https://uiux-nonhumanintelligence.web.app/UIUX/studies/midi-pad/
// The original device geometry and material rules live inside a shadow root.
export const template = String.raw`<style>
:host{--accent:#cc0000;--canvas:#202124;--ink:#292a2b;--line:#444649;--green:#04dc59;--mono:Consolas,'Courier New',monospace}
*{box-sizing:border-box}
[hidden]{display:none!important}
:host{margin:0;background:var(--canvas);color:#ededeb;font:14px Arial, sans-serif;min-width:280px}
button,select{font:inherit;cursor:pointer}
button,select,summary,a,[role=slider]{min-height:44px}
button:focus-visible,select:focus-visible,a:focus-visible,[tabindex]:focus-visible,summary:focus-visible{outline:3px solid #00bfe5;outline-offset:3px}
a{color:inherit;text-decoration:none}
.chassis{position:relative;width:100%;min-width:1010px;height:740px;background:#a5a5a3;color:var(--ink);border:1px solid #bcbcb9;border-radius:7px;display:grid;grid-template-columns:22.2% 77.8%;box-shadow:inset 0 1px 2px #fff9,0 3px 0 #666,0 30px 55px #0007;user-select:none;color-scheme:light;background-image:repeating-linear-gradient(23deg,#ffffff03 0 1px,#00000002 1px 3px)}
.utility{border-right:1px solid #747574;padding:40px 42px 35px;display:flex;flex-direction:column;gap:12px}
.brand{font:bold 21px Arial;letter-spacing:2px;color:#eee;margin-bottom:14px}
.brand small{display:block;font:9px var(--mono);letter-spacing:3px;margin-top:5px}
.split{display:flex}
.split button{flex:1;min-width:44px}
.hardware-button{background:#a4a5a3;border:2px solid #383a39;border-radius:4px;box-shadow:0 2px 2px #0005,inset 0 1px 1px #ddd9;color:#202322;text-align:left;padding:5px 6px;font:10px Arial;line-height:1.25;min-height:46px}
.hardware-button small{display:block;font-size:8px;margin-top:5px}
.hardware-button[aria-pressed=true]{background:#c6c7c3;border-color:var(--accent)}
.split .hardware-button{border-radius:3px}
.dial{width:108px;height:108px;min-width:108px;min-height:108px;border-radius:50%;background:linear-gradient(140deg,#b9bab7,#969895);border:1px solid #818381;box-shadow:8px 10px 15px #0005,inset 0 1px 1px #ddd;position:relative;align-self:center;margin:22px 0}
.dial:after,.encoder:after{content:'';position:absolute;width:3px;height:10px;background:#eee;left:calc(50% - 1px);top:6px;transform-origin:50% 45px;transform:rotate(var(--angle,0deg))}
.sound{margin-top:auto}
.transport{display:grid;gap:12px;justify-content:center;margin-top:12px}
.round{width:108px;height:108px;border-radius:50%;background:linear-gradient(140deg,#b1b2af,#90928f);border:3px solid #282a29;box-shadow:inset 0 0 0 2px #c2c3be,0 2px 4px #0005;font-size:26px}
.round small{display:block;font:8px var(--mono);color:#303230;margin-top:6px}
.record{color:var(--accent)}
.play{color:var(--green)}
.round[aria-pressed=true]{box-shadow:inset 0 0 0 3px currentColor,0 2px 4px #0005}
.deck{padding:35px 41px 38px;display:grid;grid-template-columns:48px 108px repeat(4,minmax(0,1fr));grid-template-rows:95px 48px 1fr;gap:15px 14px}
.screen{grid-column:1/3;align-self:center;height:76px;background:#0b0e0c;border:2px solid #484b47;border-radius:4px;color:#e0e7dd;padding:12px;font:10px/1.4 var(--mono);box-shadow:inset 0 0 9px #000;overflow:hidden}
.screen strong{display:block;font-weight:400;color:#e0e7dd;white-space:nowrap}
.screen span{color:#95ae9d}
.encoder-cell{display:flex;align-items:center;flex-direction:column;justify-content:center;gap:8px;font:9px var(--mono)}
.encoder{border-radius:50%;width:48px;height:48px;background:linear-gradient(140deg,#a7aaa6,#868985);border:1px solid #787b78;box-shadow:5px 9px 12px #0006;position:relative;touch-action:none}
.encoder:after{height:5px;top:5px;transform-origin:50% 19px}
.encoder-value{font-size:9px}
.modes{grid-column:1/-1;display:grid;grid-template-columns:48px 108px repeat(4,1fr);gap:14px}
.modes button{font-size:9px}
.strip{grid-column:1;grid-row:3;height:100%;border:1px solid #696b67;border-radius:4px;background:linear-gradient(90deg,#8c9089,#a5a8a1,#969991);position:relative;touch-action:none;cursor:ns-resize}
.strip:before{content:'';position:absolute;right:-7px;top:5%;bottom:5%;width:4px;background:radial-gradient(circle,#eee 1.5px,transparent 2px) 0 0/4px 30px}
.strip:after{content:'';position:absolute;left:5px;right:5px;bottom:calc(var(--position,.65)*90%);height:3px;background:var(--accent)}
.stack{grid-column:2;grid-row:3;display:grid;grid-template-rows:repeat(8,1fr);gap:11px}
.pads{grid-column:3/-1;grid-row:3;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(4,1fr);gap:12px}
.pad{min-width:0;position:relative;background:linear-gradient(145deg,#999c98,#858883);border:3px solid #343633;border-radius:4px;box-shadow:inset 0 1px 1px #c6c8c399,1px 3px 3px #0005;color:#343732;touch-action:none;font:9px var(--mono);display:flex;align-items:end;justify-content:space-between;padding:10px 8px}
.pad:before{content:'';position:absolute;top:4px;left:4px;right:4px;height:14px;background:var(--pad-color);box-shadow:inset 0 0 8px #fff3}
.pad[data-down=true]{background:#bbc0b6;transform:translateY(2px);box-shadow:inset 0 0 20px #fff4}
.pad[data-armed=true]{border-color:var(--pad-color)}
.pad[data-current=true]{outline:3px solid #eee;outline-offset:-8px}
.pad[data-selected=true] span:first-child{text-decoration:underline}
.footer{border-top:1px solid var(--line);padding:22px 0 35px;color:#888;font:9px var(--mono);display:flex;justify-content:space-between;gap:12px}
button:hover{filter:brightness(1.06)}
@media(max-width:650px){.shell{padding:0 14px}
}
@media(prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}
}
/* Keep the physical reference aspect, with controls inside the case at every pan width. */
.chassis{aspect-ratio:1010/740;height:auto;min-height:740px;background-color:#a5a5a5;grid-template-rows:minmax(0,1fr)}
.utility{min-height:0;padding:28px 38px;gap:6px}
.utility>.brand{margin-bottom:5px}
.utility>.dial{margin:10px 0;flex-shrink:0}
.utility>.sound{margin-top:0}
.utility>.transport{margin-top:auto}
.deck{min-height:0;grid-template-rows:95px 48px minmax(0,1fr);padding-bottom:40px}
.stack{min-height:0}
.pads{min-height:0}
.hardware-button{background-color:#a5a5a5}
.pad{background:linear-gradient(145deg,#999999,#858585)}
/* Canticle/Twin material vocabulary: white enamel and graphite Obsidian. */
.chassis{--case:#eeefeb;--well:#dddeda;--cap:#eeefeb;--ink:#555c61;--edge:#b6bbb8;--rim:#5e6264;--cap-high:#f6f7f3;--cap-low:#d7dad6;--pad-high:#e4e5e1;--pad-low:#d7dad6;--pressed:#f6f7f3;--highlight:#ffffff99;--tick:#555c61;--cast:#242d3330;background-color:var(--case);border-color:var(--edge);color:var(--ink);box-shadow:inset 0 1px 2px var(--highlight),0 3px 0 var(--edge),0 30px 55px #0007}
.chassis[data-finish=obsidian]{--case:#33373a;--well:#35383b;--cap:#4b4f51;--ink:#d3d8d8;--edge:#25292c;--rim:#171a1c;--cap-high:#555a5c;--cap-low:#35383b;--pad-high:#414649;--pad-low:#35383b;--pressed:#555a5c;--highlight:#ffffff33;--tick:#d3d8d8;--cast:#00000066;color-scheme:dark}
.chassis .utility{border-color:var(--edge)}
.chassis .brand{color:var(--ink)}
.chassis .hardware-button{background:linear-gradient(145deg,var(--cap-high),var(--cap-low));background-color:var(--cap);border-color:var(--rim);color:var(--ink);box-shadow:0 2px 2px var(--cast),inset 0 1px 1px var(--highlight)}
.chassis .hardware-button[aria-pressed=true]{background:var(--pressed);border-color:var(--accent)}
.chassis .dial,.chassis .encoder{background:linear-gradient(140deg,var(--cap-high),var(--cap-low));background-color:var(--cap);border-color:var(--edge);box-shadow:5px 9px 12px var(--cast),inset 0 1px 1px var(--highlight)}
.chassis .dial:after,.chassis .encoder:after{background:var(--tick)}
.chassis .round{background:linear-gradient(140deg,var(--cap-high),var(--cap-low));background-color:var(--cap);border-color:var(--rim);box-shadow:inset 0 0 0 2px var(--highlight),0 2px 4px var(--cast)}
.chassis .round small{color:var(--ink)}
.chassis .round[aria-pressed=true]{box-shadow:inset 0 0 0 3px currentColor,0 2px 4px var(--cast)}
.chassis .strip{background:linear-gradient(90deg,var(--pad-low),var(--cap),var(--well));background-color:var(--well);border-color:var(--edge)}
.chassis .strip:before{background:radial-gradient(circle,var(--tick) 1.5px,transparent 2px) 0 0/4px 30px}
.chassis .pad{background:linear-gradient(145deg,var(--pad-high),var(--pad-low));background-color:var(--well);border-color:var(--rim);color:var(--ink);box-shadow:inset 0 1px 1px var(--highlight),1px 3px 3px var(--cast)}
.chassis .pad[data-down=true]{background:var(--pressed);transform:translateY(2px);box-shadow:inset 0 0 20px var(--highlight)}
.chassis .pad[data-armed=true]{border-color:var(--pad-color)}
.chassis .pad[data-current=true]{outline-color:var(--tick)}
.chassis .screen{background:#0b0e0c;border-color:var(--rim);color:#d3d8d8}
.chassis .screen strong,.chassis .screen span{color:#d3d8d8}
</style>
<section class="chassis" id="pad-controller" aria-label="Enochian MIDI Pad">
<aside class="utility" id="utility">
<div class="brand">ENOCHIAN<small>MIDI PAD / 016</small>
</div>
<div class="split">
<button class="hardware-button" id="undo">UNDO</button>
<button class="hardware-button" id="redo">REDO</button>
</div>
<div class="split">
<button class="hardware-button" id="previous-scene" aria-label="Previous scene">←</button>
<button class="hardware-button" id="next-scene" aria-label="Next scene">→</button>
</div>
<div class="dial" id="master-dial" role="slider" tabindex="0" aria-label="Master volume" aria-valuemin="0" aria-valuemax="100" aria-valuenow="65">
</div>
<div class="split">
<button class="hardware-button" id="stop">STOP</button>
<button class="hardware-button" id="panic">PANIC</button>
</div>
<button class="hardware-button sound" id="sound-toggle" aria-pressed="false">SOUND OFF<small>LOCAL PREVIEW</small>
</button>
<div class="transport">
<button class="round record" id="record" aria-label="Record local steps" aria-pressed="false">●<small>RECORD / MEMORY</small>
</button>
<button class="round play" id="play" aria-label="Play sequence" aria-pressed="false">▶<small>PLAY</small>
</button>
</div>
</aside>
<div class="deck">
<div class="screen" id="screen">
<strong id="screen-mode">TRIGGER / PAD</strong>
<span id="screen-scene">SCENE A · 16 STEPS</span>
<strong id="screen-detail">SOUND OFF · READY</strong>
</div>
<div class="encoder-cell">01 / LEVEL<div class="encoder" data-encoder="level" role="slider" tabindex="0" aria-label="Level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="75">
</div>
<output id="value-level" class="encoder-value">75 %</output>
</div>
<div class="encoder-cell">02 / TONE<div class="encoder" data-encoder="tone" role="slider" tabindex="0" aria-label="Tone" aria-valuemin="200" aria-valuemax="12000" aria-valuenow="4800">
</div>
<output id="value-tone" class="encoder-value">4800 Hz</output>
</div>
<div class="encoder-cell">03 / DECAY<div class="encoder" data-encoder="decay" role="slider" tabindex="0" aria-label="Decay" aria-valuemin="0.05" aria-valuemax="2" aria-valuenow="0.3">
</div>
<output id="value-decay" class="encoder-value">0.30 s</output>
</div>
<div class="encoder-cell">04 / TEMPO<div class="encoder" data-encoder="tempo" role="slider" tabindex="0" aria-label="Tempo" aria-valuemin="40" aria-valuemax="240" aria-valuenow="120">
</div>
<output id="value-tempo" class="encoder-value">120 BPM</output>
</div>
<div class="modes">
<button class="hardware-button" id="strip-mode">STRIP<small>VOLUME</small>
</button>
<button class="hardware-button" id="encoder-mode">ENCODERS<small>GLOBAL</small>
</button>
<button class="hardware-button" data-mode="trigger" aria-pressed="true">TRIGGER<small>DRUM KIT</small>
</button>
<button class="hardware-button" data-mode="piano" aria-pressed="false">PIANO<small>HOLD NOTES</small>
</button>
<button class="hardware-button" data-mode="sequence" aria-pressed="false">SEQUENCE<small>ARM STEPS</small>
</button>
<button class="hardware-button" id="scene-select">SCENE<small>A / B / C</small>
</button>
</div>
<div class="strip" data-strip="expression" role="slider" tabindex="0" aria-label="Volume strip" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" aria-valuenow="65">
</div>
<div class="stack">
<button class="hardware-button" id="auto-set">AUTO SET<small>DEMO PATTERN</small>
</button>
<button class="hardware-button" id="favorite" aria-pressed="false">FAVORITE<small>RESTORE KIT</small>
</button>
<div class="split">
<button class="hardware-button" id="octave-down" aria-label="Octave down">−<small>OCT</small>
</button>
<button class="hardware-button" id="octave-up" aria-label="Octave up">+<small>OCT</small>
</button>
</div>
<button class="hardware-button" id="scene-size">SCENE SIZE<small>16 STEPS</small>
</button>
<button class="hardware-button" id="library">LIBRARY<small>ANALOG KIT</small>
</button>
<button class="hardware-button" id="delete">DELETE<small>CLEAR SEQUENCE</small>
</button>
<button class="hardware-button" id="select-all">SELECT ALL<small>ARM ALL STEPS</small>
</button>
<button class="hardware-button" id="note-repeat" aria-pressed="false">NOTE REPEAT<small>HOLD / 16THS</small>
</button>
</div>
<div class="pads" id="pads" role="group" aria-label="Sixteen velocity pads">
</div>
</div>
</section>`;

export function mount(dom, host) {
  const listen = (target, event, handler) =>
    target.addEventListener(event, handler, { signal: host.signal });

  const COLORS = [
    '#a65bff',
    '#d837ef',
    '#ea389e',
    '#ec2862',
    '#00d891',
    '#00cbd3',
    '#16a1ed',
    '#6872ef',
    '#e9c340',
    '#cfe542',
    '#8adf33',
    '#26d93e',
    '#cc0000',
    '#cc0000',
    '#cc0000',
    '#cc0000',
  ];
  const KEYS = '1234qwerasdfzxcv'.split('');
  for (let i = 0; i < 16; i++) {
    const b = document.createElement('button');
    b.className = 'pad';
    b.dataset.pad = i;
    b.dataset.down = 'false';
    b.dataset.armed = 'false';
    b.style.setProperty('--pad-color', COLORS[i]);
    b.setAttribute('aria-label', 'Pad ' + (i + 1));
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML =
      '<span>' +
      String(i + 1).padStart(2, '0') +
      '</span><span>' +
      KEYS[i].toUpperCase() +
      '</span>';
    dom.getElementById('pads').append(b);
  }
  const $ = id => dom.getElementById(id),
    all = s => [...dom.querySelectorAll(s)],
    clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    root = $('pad-controller');
  const lab = {
    ctx: null,
    master: null,
    voices: new Set(),
    held: new Map(),
    state: {
      mode: 'trigger',
      playing: false,
      recording: false,
      scene: 0,
      step: 0,
      size: 16,
      sound: false,
      selected: 0,
      kit: 0,
      octave: 4,
      repeat: false,
      scope: 'global',
      strip: 'volume',
      pitch: 0,
      volume: 65,
    },
    scenes: Array.from({ length: 3 }, () => ({
      sequence: Array(16).fill(null),
      undo: [],
      redo: [],
      size: 16,
    })),
    params: { level: 75, tone: 4800, decay: 0.3, tempo: 120 },
    padParams: Array.from({ length: 16 }, () => ({ level: 75, tone: 4800, decay: 0.3 })),
    controls: {},
    clock: 0,
    repeatClock: 0,
    epoch: 0,
    timers: new Set(),
    midi: { notes: new Map() },
    get sequence() {
      return this.scenes[this.state.scene].sequence;
    },
  };
  const S = lab.state,
    pads = all('[data-pad]'),
    emit = (name, detail) => root.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
  let favorite = null;
  function render() {
    pads.forEach((p, i) => {
      const down = [...lab.held.values()].some(x => x.pad === i);
      p.dataset.down = down;
      p.dataset.armed = lab.sequence[i] !== null;
      p.dataset.current = S.playing && S.step === i;
      p.dataset.selected = S.selected === i;
      p.setAttribute(
        'aria-pressed',
        String(S.mode === 'sequence' ? lab.sequence[i] !== null : down),
      );
      p.setAttribute(
        'aria-label',
        S.mode === 'sequence'
          ? `Step ${i + 1}, ${lab.sequence[i] === null ? 'off' : 'pad ' + (lab.sequence[i] + 1)}`
          : `Pad ${i + 1}, ${S.mode === 'piano' ? 'note ' + (12 * (S.octave + 1) + i) : ['kick', 'snare', 'hat', 'tom'][i % 4]}`,
      );
    });
    all('[data-mode]').forEach(p =>
      p.setAttribute('aria-pressed', String(p.dataset.mode === S.mode)),
    );
    $('sound-toggle').setAttribute('aria-pressed', String(S.sound));
    $('sound-toggle').innerHTML =
      (S.sound ? 'SOUND ON' : 'SOUND OFF') + '<small>LOCAL PREVIEW</small>';
    $('play').setAttribute('aria-pressed', String(S.playing));
    $('record').setAttribute('aria-pressed', String(S.recording));
    $('note-repeat').setAttribute('aria-pressed', String(S.repeat));
    $('favorite').setAttribute('aria-pressed', String(favorite !== null));
    $('screen-mode').textContent = S.mode.toUpperCase() + ' / ' + (S.kit ? 'METAL' : 'ANALOG');
    $('screen-scene').textContent = `SCENE ${'ABC'[S.scene]} · ${S.size} STEPS · OCT ${S.octave}`;
    $('screen-detail').textContent =
      `${S.sound ? 'SOUND ON' : 'SOUND OFF'} · ${S.playing ? 'STEP ' + (S.step + 1) : 'READY'}`;
    $('sequence-status').textContent =
      `SCENE ${'ABC'[S.scene]} · ${S.playing ? 'PLAY' : S.recording ? 'ARMED' : 'STOP'} · ${lab.sequence.slice(0, S.size).filter(x => x !== null).length} STEPS`;
    $('undo').disabled = !lab.scenes[S.scene].undo.length;
    $('redo').disabled = !lab.scenes[S.scene].redo.length;
    $('scene-size').innerHTML = 'SCENE SIZE<small>' + S.size + ' STEPS</small>';
    $('library').innerHTML = 'LIBRARY<small>' + (S.kit ? 'METAL' : 'ANALOG') + ' KIT</small>';
    $('encoder-mode').innerHTML =
      'ENCODERS<small>' +
      (S.scope === 'global' ? 'GLOBAL' : 'PAD ' + (S.selected + 1)) +
      '</small>';
    $('strip-mode').innerHTML = 'STRIP<small>' + S.strip.toUpperCase() + '</small>';
  }
  function edit(fn) {
    const scene = lab.scenes[S.scene];
    scene.undo.push([...scene.sequence]);
    if (scene.undo.length > 50) scene.undo.shift();
    scene.redo = [];
    fn(scene.sequence);
    render();
  }
  function finish(v) {
    if (!lab.voices.has(v)) return;
    lab.voices.delete(v);
    for (const n of v.sources) {
      n.onended = null;
      try {
        n.stop();
      } catch {
        /* already released */
      }
    }
    for (const n of v.nodes) {
      try {
        n.disconnect();
      } catch {
        /* already released */
      }
    }
  }
  function release(v, hard = false) {
    if (!v || !lab.voices.has(v)) return;
    if (hard) {
      finish(v);
      return;
    }
    if (v.released) return;
    v.released = true;
    const t = lab.ctx.currentTime;
    v.g.gain.cancelScheduledValues(t);
    v.g.gain.setTargetAtTime(0.0001, t, 0.015);
    for (const n of v.sources) {
      try {
        n.stop(t + 0.08);
      } catch {
        /* already released */
      }
    }
  }
  // Canticle triangle + sine ownership and envelope; generated one-shots follow the deck study.
  function voice(pad, velocity, pitched) {
    const a = lab.ctx;
    if (!S.sound || !a || a.state !== 'running') return null;
    while (lab.voices.size >= 16) finish(lab.voices.values().next().value);
    const p = S.scope === 'selected' ? lab.padParams[pad] : lab.params,
      t = a.currentTime,
      f = a.createBiquadFilter(),
      g = a.createGain();
    f.type = 'lowpass';
    f.frequency.value = p.tone;
    f.Q.value = 0.6;
    f.connect(g).connect(lab.master);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(
      Math.max(0.0001, ((velocity * p.level) / 100) * 0.24),
      t + 0.006,
    );
    let sources = [],
      nodes = [f, g],
      midi = 12 * (S.octave + 1) + pad;
    if (pitched) {
      const o = a.createOscillator(),
        o2 = a.createOscillator(),
        g2 = a.createGain();
      o.type = 'triangle';
      o2.type = 'sine';
      o.frequency.value = 440 * 2 ** ((midi - 69 + S.pitch) / 12);
      o2.frequency.value = o.frequency.value * 2;
      g2.gain.value = 0.25;
      o.connect(f);
      o2.connect(g2).connect(f);
      sources = [o, o2];
      nodes.push(o, o2, g2);
      g.gain.exponentialRampToValueAtTime(
        Math.max(0.0001, ((velocity * p.level) / 100) * 0.11),
        t + 0.18,
      );
    } else {
      const duration = clamp(p.decay * (pad % 4 === 2 ? 0.4 : 1), 0.05, 2),
        buffer = a.createBuffer(1, Math.ceil(a.sampleRate * duration), a.sampleRate),
        data = buffer.getChannelData(0);
      let seed = 119 + pad * 931 + S.kit * 313;
      for (let i = 0; i < data.length; i++) {
        const x = i / a.sampleRate;
        seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
        const noise = seed / 2147483648,
          kind = pad % 4,
          base = (S.kit ? 88 : 55) * 2 ** (Math.floor(pad / 4) / 12);
        data[i] =
          (kind === 0
            ? Math.sin(2 * Math.PI * (base * x + 2.5 * (1 - Math.exp(-x * 35))))
            : kind === 1
              ? noise * 0.6 + Math.sin(x * 2 * Math.PI * 180) * 0.4
              : kind === 2
                ? noise
                : Math.sin(x * 2 * Math.PI * (base * 2.5))) * Math.exp(-x / (duration / 5));
      }
      const source = a.createBufferSource();
      source.buffer = buffer;
      source.connect(f);
      sources = [source];
      nodes.push(source);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    }
    const v = { pad, g, f, sources, nodes, pitched, midi, released: false };
    lab.voices.add(v);
    sources[0].onended = () => finish(v);
    for (const n of sources) n.start(t);
    return v;
  }
  function send(bytes) {
    host.send(...bytes);
  }
  function midiOn(midi, velocity) {
    if (!host.sending()) return;
    const count = lab.midi.notes.get(midi) || 0;
    if (!count) send([0x90, midi, Math.max(1, Math.round(velocity * 127))]);
    lab.midi.notes.set(midi, count + 1);
  }
  function midiOff(midi) {
    const count = lab.midi.notes.get(midi) || 0;
    if (count <= 1) {
      if (count) send([0x80, midi, 0]);
      lab.midi.notes.delete(midi);
    } else lab.midi.notes.set(midi, count - 1);
  }
  function midiPanic() {
    for (const midi of lab.midi.notes.keys()) send([0x80, midi, 0]);
    lab.midi.notes.clear();
    if (S.pitch) send([0xe0, 0, 64]);
    S.pitch = 0;
    if (S.strip === 'pitch' && lab.controls.strip) lab.controls.strip.set(0, false);
  }
  function noteOn(pad, source, velocity = 0.8, fromClock = false) {
    if (lab.held.has(source)) return;
    S.selected = pad;
    syncKnobs();
    const pitched = S.mode === 'piano',
      midi = pitched ? 12 * (S.octave + 1) + pad : 36 + pad,
      v = voice(pad, velocity, pitched);
    lab.held.set(source, { pad, midi, v, velocity, pitched, fromClock });
    midiOn(midi, velocity);
    const event = { phase: 'on', pad, midi, velocity, source, time: performance.now() };
    emit('grid16:note', event);
    if (S.recording && !fromClock) {
      edit(seq => (seq[S.playing ? S.step : pad % S.size] = pad));
    }
    $('live-status').textContent =
      `Pad ${pad + 1} · velocity ${Math.round(velocity * 127)} · ${S.sound ? 'local audio' : 'silent preview'}`;
    render();
    startRepeat();
  }
  function noteOff(source) {
    const h = lab.held.get(source);
    if (!h) return;
    lab.held.delete(source);
    if (h.v?.pitched) release(h.v);
    midiOff(h.midi);
    emit('grid16:note', { phase: 'off', pad: h.pad, midi: h.midi, source });
    if (![...lab.held.values()].some(v => !v.fromClock)) {
      clearTimeout(lab.repeatClock);
      lab.repeatClock = 0;
    }
    render();
  }
  function allOff() {
    for (const source of [...lab.held.keys()]) noteOff(source);
    for (const v of [...lab.voices]) release(v, true);
    for (const t of lab.timers) clearTimeout(t);
    lab.timers.clear();
    clearTimeout(lab.repeatClock);
    lab.repeatClock = 0;
    midiPanic();
  }
  function stop() {
    S.playing = false;
    S.recording = false;
    clearTimeout(lab.clock);
    lab.clock = 0;
    S.step = 0;
    allOff();
    render();
  }
  function tick() {
    if (!S.playing) return;
    const pad = lab.sequence[S.step];
    if (pad !== null) {
      const source = 'clock:' + performance.now();
      noteOn(pad, source, 0.8, true);
      const timer = setTimeout(
        () => {
          lab.timers.delete(timer);
          noteOff(source);
        },
        Math.min(120, 60000 / lab.params.tempo / 5),
      );
      lab.timers.add(timer);
    }
    render();
    lab.clock = setTimeout(
      () => {
        S.step = (S.step + 1) % S.size;
        tick();
      },
      60000 / lab.params.tempo / 4,
    );
  }
  function startRepeat() {
    if (!S.repeat || lab.repeatClock || ![...lab.held.values()].some(h => !h.fromClock)) return;
    lab.repeatClock = setTimeout(
      () => {
        lab.repeatClock = 0;
        const seen = new Set();
        for (const h of lab.held.values()) {
          if (h.fromClock || seen.has(h.midi)) continue;
          seen.add(h.midi);
          if (h.pitched) release(h.v, true);
          h.v = voice(h.pad, h.velocity, h.pitched);
          if (host.sending()) {
            send([0x80, h.midi, 0]);
            send([0x90, h.midi, Math.max(1, Math.round(h.velocity * 127))]);
          }
        }
        startRepeat();
      },
      60000 / lab.params.tempo / 4,
    );
  }
  async function soundToggle() {
    if (S.sound || lab.pending) {
      lab.epoch++;
      lab.pending = false;
      S.sound = false;
      $('live-status').textContent = 'Sound off · Press Sound to play';
      stop();
      render();
      return;
    }
    const epoch = ++lab.epoch;
    lab.pending = true;
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) throw Error('Web Audio unsupported');
      const a = lab.ctx || host.context || new C();
      if (!lab.ctx) {
        lab.ctx = a;
        lab.master = a.createGain();
        const limiter = a.createDynamicsCompressor();
        limiter.threshold.value = -8;
        limiter.ratio.value = 8;
        lab.master.connect(limiter).connect(host.output(a));
      }
      await a.resume();
      if (epoch !== lab.epoch || lab.ctx !== a || (!host.context && document.hidden)) return;
      S.sound = true;
      lab.master.gain.value = (S.volume / 100) * 0.65;
      $('live-status').textContent = 'Local sound enabled · press a pad';
    } catch (e) {
      $('live-status').textContent = 'Audio unavailable: ' + e.message;
    } finally {
      if (epoch === lab.epoch) lab.pending = false;
      render();
    }
  }
  $('sound-toggle').onclick = soundToggle;
  $('play').onclick = () => {
    if (S.playing) stop();
    else {
      S.playing = true;
      S.step = 0;
      tick();
    }
  };
  $('stop').onclick = stop;
  $('panic').onclick = stop;
  $('record').onclick = () => {
    S.recording = !S.recording;
    render();
  };
  function scene(delta) {
    stop();
    S.scene = (S.scene + delta + 3) % 3;
    S.size = lab.scenes[S.scene].size;
    render();
  }
  $('previous-scene').onclick = () => scene(-1);
  $('next-scene').onclick = () => scene(1);
  $('scene-select').onclick = () => scene(1);
  all('[data-mode]').forEach(
    b =>
      (b.onclick = () => {
        stop();
        S.mode = b.dataset.mode;
        render();
      }),
  );
  $('undo').onclick = () => {
    const c = lab.scenes[S.scene];
    if (c.undo.length) {
      c.redo.push([...c.sequence]);
      c.sequence = c.undo.pop();
      render();
    }
  };
  $('redo').onclick = () => {
    const c = lab.scenes[S.scene];
    if (c.redo.length) {
      c.undo.push([...c.sequence]);
      c.sequence = c.redo.pop();
      render();
    }
  };
  $('delete').onclick = () => {
    stop();
    edit(seq => seq.fill(null));
  };
  $('auto-set').onclick = () => {
    stop();
    edit(seq => {
      seq.fill(null);
      for (let i = 0; i < S.size; i++)
        if (i % 4 === 0) seq[i] = 0;
        else if (i % 4 === 2) seq[i] = 1;
        else seq[i] = 2;
    });
  };
  $('select-all').onclick = () =>
    edit(seq => {
      for (let i = 0; i < S.size; i++) seq[i] = i;
    });
  $('scene-size').onclick = () => {
    stop();
    S.size = { 4: 8, 8: 16, 16: 4 }[S.size];
    lab.scenes[S.scene].size = S.size;
    render();
  };
  $('library').onclick = () => {
    stop();
    S.kit = 1 - S.kit;
    render();
  };
  $('favorite').onclick = () => {
    stop();
    if (favorite === null) favorite = S.kit;
    else S.kit = favorite;
    render();
  };
  $('octave-down').onclick = () => {
    stop();
    S.octave = clamp(S.octave - 1, 1, 7);
    render();
  };
  $('octave-up').onclick = () => {
    stop();
    S.octave = clamp(S.octave + 1, 1, 7);
    render();
  };
  $('note-repeat').onclick = () => {
    S.repeat = !S.repeat;
    if (!S.repeat) {
      clearTimeout(lab.repeatClock);
      lab.repeatClock = 0;
    } else startRepeat();
    render();
  };
  const specs = {
    level: [0, 100, 1, 75, v => v + ' %'],
    tone: [200, 12000, 100, 4800, v => v + ' Hz'],
    decay: [0.05, 2, 0.05, 0.3, v => v.toFixed(2) + ' s'],
    tempo: [40, 240, 1, 120, v => v + ' BPM'],
  };
  // makeKnob pointer capture and keyboard quantization contract from Canticle/deck studies.
  function makeKnob(el, { min, max, step, value, format, onChange, strip = false }) {
    let v = value,
      pointer = null,
      start = 0,
      y = 0;
    function set(x, notify = true) {
      v = +clamp(Math.round(x / step) * step, min, max).toFixed(4);
      el.setAttribute('aria-valuenow', v);
      el.setAttribute('aria-valuetext', format(v));
      el.style.setProperty('--angle', -135 + ((v - min) / (max - min)) * 270 + 'deg');
      el.style.setProperty('--position', (v - min) / (max - min));
      if (notify) onChange(v);
    }
    el.setAttribute('aria-valuemin', min);
    el.setAttribute('aria-valuemax', max);
    el.onpointerdown = e => {
      if (e.button !== 0) return;
      e.preventDefault();
      el.focus({ preventScroll: true });
      pointer = e.pointerId;
      start = v;
      y = e.clientY;
      el.setPointerCapture(pointer);
      if (strip) {
        const r = el.getBoundingClientRect();
        set(min + (1 - (e.clientY - r.top) / r.height) * (max - min));
      }
    };
    el.onpointermove = e => {
      if (pointer !== e.pointerId) return;
      if (strip) {
        const r = el.getBoundingClientRect();
        set(min + (1 - (e.clientY - r.top) / r.height) * (max - min));
      } else set(start + ((y - e.clientY) * (max - min)) / 180);
    };
    const up = e => {
      if (pointer !== e.pointerId) return;
      pointer = null;
    };
    el.onpointerup = up;
    el.onpointercancel = up;
    el.onlostpointercapture = up;
    el.onkeydown = e => {
      const changes = {
        ArrowUp: step,
        ArrowRight: step,
        ArrowDown: -step,
        ArrowLeft: -step,
        PageUp: step * 10,
        PageDown: -step * 10,
      };
      if (e.key in changes) {
        e.preventDefault();
        set(v + changes[e.key]);
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        set(e.key === 'Home' ? min : max);
      }
    };
    el.ondblclick = () => set(value);
    set(v, false);
    return { set };
  }
  function parameter(name, value) {
    const target =
      S.scope === 'selected' && name !== 'tempo' ? lab.padParams[S.selected] : lab.params;
    target[name] = value;
    for (const v of lab.voices) {
      if (S.scope === 'selected' && v.pad !== S.selected) continue;
      if (name === 'tone') v.f.frequency.setTargetAtTime(value, lab.ctx.currentTime, 0.01);
      if (name === 'level')
        v.g.gain.setTargetAtTime((value / 100) * 0.12, lab.ctx.currentTime, 0.01);
    }
    const cc = { level: 7, tone: 74, decay: 72 };
    if (cc[name]) {
      const [min, max] = specs[name];
      send([0xb0, cc[name], Math.round(((value - min) / (max - min)) * 127)]);
    }
    emit('grid16:parameter', {
      parameter: name,
      value,
      pad: S.scope === 'selected' ? S.selected : null,
    });
    $('value-' + name).textContent = specs[name][4](value);
  }
  for (const [name, [min, max, step, value, format]] of Object.entries(specs))
    lab.controls[name] = makeKnob(dom.querySelector('[data-encoder=' + name + ']'), {
      min,
      max,
      step,
      value,
      format,
      onChange: v => parameter(name, v),
    });
  function syncKnobs() {
    for (const name of Object.keys(specs)) {
      const target =
        S.scope === 'selected' && name !== 'tempo' ? lab.padParams[S.selected] : lab.params;
      lab.controls[name].set(target[name], false);
      $('value-' + name).textContent = specs[name][4](target[name]);
    }
  }
  $('encoder-mode').onclick = () => {
    S.scope = S.scope === 'global' ? 'selected' : 'global';
    syncKnobs();
    render();
  };
  function volume(v) {
    S.volume = v;
    lab.controls.master.set(v, false);
    if (S.strip === 'volume') lab.controls.strip.set(v, false);
    if (lab.master)
      lab.master.gain.setTargetAtTime(S.sound ? (v / 100) * 0.65 : 0, lab.ctx.currentTime, 0.01);
    send([0xb0, 7, Math.round(v * 1.27)]);
  }
  lab.controls.master = makeKnob($('master-dial'), {
    min: 0,
    max: 100,
    step: 1,
    value: 65,
    format: v => v + ' percent',
    onChange: volume,
  });
  const strip = dom.querySelector('[data-strip]');
  function bindStrip() {
    const pitch = S.strip === 'pitch';
    strip.setAttribute('aria-label', pitch ? 'Pitch bend strip' : 'Volume strip');
    lab.controls.strip = makeKnob(strip, {
      min: pitch ? -12 : 0,
      max: pitch ? 12 : 100,
      step: 1,
      value: pitch ? 0 : S.volume,
      strip: true,
      format: v => v + (pitch ? ' semitones' : ' percent'),
      onChange: v => {
        if (!pitch) volume(v);
        else {
          S.pitch = v;
          for (const voice of lab.voices)
            if (voice.pitched)
              for (let i = 0; i < voice.sources.length; i++)
                voice.sources[i].frequency.setTargetAtTime(
                  440 * 2 ** ((voice.midi - 69 + v) / 12) * (i ? 2 : 1),
                  lab.ctx.currentTime,
                  0.01,
                );
          const bend = clamp(Math.round(8192 + (v / 12) * 8191), 0, 16383);
          send([0xe0, bend & 127, bend >> 7]);
        }
      },
    });
  }
  bindStrip();
  $('strip-mode').onclick = () => {
    stop();
    S.strip = S.strip === 'volume' ? 'pitch' : 'volume';
    S.pitch = 0;
    bindStrip();
    render();
  };
  function activate(pad, source, velocity) {
    if (S.mode === 'sequence') {
      if (pad >= S.size) {
        $('live-status').textContent = 'Increase Scene Size to use this step';
        return;
      }
      S.selected = pad;
      edit(seq => (seq[pad] = seq[pad] === null ? pad : null));
      syncKnobs();
    } else noteOn(pad, source, velocity);
  }
  for (const [i, p] of pads.entries()) {
    p.onpointerdown = e => {
      if (e.button !== 0) return;
      e.preventDefault();
      p.focus({ preventScroll: true });
      p.setPointerCapture(e.pointerId);
      const r = p.getBoundingClientRect();
      activate(i, 'pointer:' + e.pointerId, clamp(1 - (e.clientY - r.top) / r.height, 0.15, 1));
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      p.addEventListener(type, e => noteOff('pointer:' + e.pointerId));
    p.addEventListener('click', e => {
      if (e.detail === 0 && S.mode === 'sequence') activate(i, 'accessible', 0.8);
    });
  }
  dom.addEventListener('keydown', e => {
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.target.matches('select,input,textarea,[role=slider]')
    )
      return;
    const key = e.key.toLowerCase(),
      focused = e.target.closest('[data-pad]');
    let pad = KEYS.indexOf(key),
      source = 'key:' + key;
    if (focused && (key === ' ' || key === 'enter')) {
      pad = +focused.dataset.pad;
      source = 'focus:' + key;
    }
    if (pad >= 0) {
      e.preventDefault();
      if (!e.repeat) activate(pad, source, 0.8);
    }
  });
  listen(document, 'keyup', e => {
    noteOff('key:' + e.key.toLowerCase());
    noteOff('focus:' + e.key.toLowerCase());
  });
  function suspend() {
    lab.epoch++;
    lab.pending = false;
    stop();
    S.sound = false;
    $('live-status').textContent = 'Sound off · Press Sound to play';
    const a = lab.ctx;
    lab.ctx = null;
    lab.master = null;
    if (a && a !== host.context && a.state !== 'closed') a.close().catch(() => {});
    render();
  }
  if (!host.context) listen(window, 'blur', suspend);
  listen(window, 'pagehide', suspend);
  listen(document, 'visibilitychange', () => {
    if (!host.context && document.hidden) suspend();
  });
  const saved = host.saved;
  if (
    saved?.scenes?.length === 3 &&
    saved.scenes.every(
      s => Array.isArray(s.sequence) && s.sequence.length === 16 && [4, 8, 16].includes(s.size),
    )
  ) {
    lab.scenes.forEach((scene, i) => {
      scene.sequence = saved.scenes[i].sequence;
      scene.size = saved.scenes[i].size;
    });
    if (lab.scenes[saved.scene]) S.scene = saved.scene;
    S.size = lab.scenes[S.scene].size;
    Object.assign(lab.params, saved.params);
    if (saved.padParams?.length === 16) lab.padParams = saved.padParams;
    if (Number.isFinite(saved.volume)) volume(saved.volume);
    if (Number.isInteger(saved.kit)) S.kit = saved.kit;
    if (Number.isInteger(saved.octave)) S.octave = saved.octave;
    syncKnobs();
  }
  render();
  return {
    snapshot: () => ({
      scene: S.scene,
      kit: S.kit,
      octave: S.octave,
      volume: S.volume,
      params: lab.params,
      padParams: lab.padParams,
      scenes: lab.scenes.map(({ sequence, size }) => ({ sequence, size })),
    }),
    status: () => ({
      playing: S.playing || lab.held.size > 0 || lab.voices.size > 0,
      scene: S.scene + 1,
    }),
    silence: suspend,
    dispose: suspend,
    message(kind, n, v) {
      const source = 'midi:' + n;
      if (kind === 0x90 && n >= 36 && n < 52) activate(n - 36, source, v / 127);
      if (kind === 0x80) noteOff(source);
      if (kind === 0xb0 && n === 7) lab.controls.master.set((v / 127) * 100);
    },
  };
}
