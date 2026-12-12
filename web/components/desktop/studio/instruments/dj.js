// Adapted from https://uiux-nonhumanintelligence.web.app/UIUX/studies/dj-decks/
// The original device geometry and material rules live inside a shadow root.
import { createSampler } from './sampler';
import { matchTempo, phaseError, tempoLimit } from '../beat-sync';
export const template = String.raw`<style>
:host{--accent:#CC0000;--deck-paper:#d8d8d2;--muted:#979892;--position:.5;color-scheme:dark}
*{box-sizing:border-box}
:host{margin:0;background:#171817;color:var(--deck-paper);font:12px 'Arial',sans-serif;overflow-x:hidden}
button,a,[role=slider]{-webkit-tap-highlight-color:transparent}
button{font:inherit;color:inherit;cursor:pointer}
button:focus-visible,a:focus-visible,[role=slider]:focus-visible{outline:2px solid #fff;outline-offset:4px}
a{color:#999;text-decoration:none;min-height:44px;display:inline-flex;align-items:center}
.controller{position:relative;width:1120px;height:614px;display:grid;grid-template-columns:420px 280px 420px;border:1px solid #545552;border-radius:23px;background:linear-gradient(135deg,#333432,#222321 70%);box-shadow:inset 0 1px 2px #ffffff20,inset 0 -2px 4px #000a,0 14px 26px #0008;isolation:isolate}
.controller:before{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:-1;opacity:.2;background-image:url('data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="180" height="180"%3E%3Cfilter id="n"%3E%3CfeTurbulence baseFrequency=".88" numOctaves="3" stitchTiles="stitch"/%3E%3C/filter%3E%3Cpath fill="%23ffffff" filter="url(%23n)" opacity=".4" d="M0 0h180v180H0z"/%3E%3C/svg%3E')}
.deck{position:relative;height:100%}
.number{position:absolute;top:39px;right:32px;font-size:36px;color:#babcba;font-weight:300}
.deck:last-child .number{left:28px;right:auto}
.jog{position:absolute;top:28px;left:35px;width:330px;height:330px;border-radius:50%;background:#171816;box-shadow:0 0 0 8px #171817,inset 0 2px 3px #000,0 0 0 10px #41423f;touch-action:none;cursor:grab;outline-offset:14px}
.jog:before{content:'';position:absolute;inset:8px;border-radius:50%;background:repeating-conic-gradient(#171816 0deg 3deg,#353634 5deg 11deg,#141513 13deg 18deg);box-shadow:inset 0 0 4px #000}
.platter{position:absolute;inset:26px;border-radius:50%;background:linear-gradient(125deg,#40413f,#30312f);box-shadow:0 0 0 2px #171817,inset 0 1px #575854;transform:rotate(var(--rotation,0deg));pointer-events:none}
.ring{position:absolute;inset:82px;border:3px solid #b7b9b4;border-radius:50%;border-top-color:transparent;transform:rotate(-20deg)}
.ring:before{content:'';position:absolute;inset:9px;border-radius:50%;background:repeating-conic-gradient(#b7b9b4 0deg 1deg,transparent 1deg 5deg);mask:radial-gradient(circle,transparent 62%,#000 64%)}
.ring:after{content:'';position:absolute;inset:23px;border-radius:50%;background:#353633}
.search-label{position:absolute;top:310px;left:23px;transform:rotate(52deg);border:1px solid #999;padding:2px 4px;font-size:8px;pointer-events:none}
.deck:last-child .search-label{left:352px;transform:rotate(-52deg)}
.switch{background:linear-gradient(#252623,#141513);border:1px solid #666;box-shadow:0 0 0 3px #151613,inset 0 1px #555;border-radius:3px;min-width:44px;min-height:44px}
.switch[aria-pressed=true]{border-color:var(--accent);color:#fff;box-shadow:0 0 0 2px var(--accent)}
.shift{position:absolute;left:25px;top:370px;width:56px;font-size:10px}
.sync{position:absolute;left:263px;top:366px;width:48px;height:48px;border-radius:50%;border:2px solid var(--accent);background:#222;line-height:12px;font-size:10px;box-shadow:0 0 0 4px #191a17}
.round{position:absolute;left:24px;width:58px;height:58px;border-radius:50%;border:4px solid var(--accent);box-shadow:0 0 0 4px #171815,0 0 0 6px #444;background:linear-gradient(#2b2c29,#171815);font-weight:bold}
.cue{top:441px}
.play{top:520px;border-color:#38cf38;color:#5ee15e;font-size:18px}
.play[aria-pressed=true]{background:#213b23;box-shadow:0 0 0 4px #171815,0 0 12px #38cf3860}
.pads{position:absolute;top:453px;left:99px;display:grid;grid-template-columns:repeat(4,44px);gap:30px 14px}
.pad{width:44px;height:44px;border:3px solid var(--accent);border-radius:2px;box-shadow:0 0 0 2px #661515,inset 0 0 0 2px #151615;background:#262724;font-size:9px;color:#c6c8c1;padding:0}
.pad:active{background:var(--accent);color:#fff}
.pad-title{position:absolute;left:106px;top:427px;font-size:8px;word-spacing:19px;white-space:nowrap}
.performance{position:absolute;left:125px;top:504px;letter-spacing:.7px;font-size:9px}
.tempo{position:absolute;top:356px;left:343px;width:52px;height:221px}
.slider{position:relative;touch-action:none;cursor:ns-resize;outline-offset:3px}
.slider.vertical:before{content:'';position:absolute;left:24px;top:0;bottom:18px;width:5px;background:#080907;box-shadow:1px 0 #575853}
.slider.vertical:after{content:'';position:absolute;left:2px;right:2px;top:calc((1 - var(--position)) * (100% - 64px));height:46px;border-radius:4px;background:linear-gradient(#31322f 0%,#10110e 35%,#777974 39%,#151612 44%,#141512 85%,#33342f);box-shadow:0 3px 5px #000,0 0 0 1px #111}
.tempo-label{position:absolute;top:575px;left:347px;font-size:9px}
.tempo:before{border-top:1px solid #ddd;border-bottom:1px solid #ddd}
.mixer{position:relative;border-left:2px solid #111;border-right:2px solid #111;margin:9px 0 18px;box-shadow:-1px 0 #454640,1px 0 #454640}
.knob-column{position:absolute;top:0;width:54px;display:flex;flex-direction:column;gap:15px}
.knob-column.left{left:32px}
.knob-column.right{right:32px}
.knob-group{text-align:center;height:61px}
.knob-group label{display:block;font-size:10px;font-weight:bold;line-height:16px}
.knob{width:46px;height:46px;position:relative;border-radius:50%;background:repeating-conic-gradient(#151613 0 7deg,#2d2e2b 7deg 14deg);border:2px solid #0c0d0b;box-shadow:0 3px 4px #000,0 0 0 2px #575851;touch-action:none;cursor:ns-resize}
.knob:before{content:'';position:absolute;inset:6px;border-radius:50%;background:linear-gradient(115deg,#434540,#2d2e2a);box-shadow:inset 0 1px #7779,0 1px 3px #000}
.knob:after{content:'';position:absolute;inset:2px 20px 24px;background:#d0d3ca;border-radius:1px;transform-origin:50% 21px;transform:rotate(calc(-135deg + var(--position) * 270deg));box-shadow:0 0 1px #000}
.cfx .knob{box-shadow:0 3px 4px #000,0 0 0 4px #babcba}
.maker{position:absolute;top:111px;width:100%;text-align:center;font:13px Georgia,serif;letter-spacing:1px}
.routing{position:absolute;top:170px;left:89px;width:98px;text-align:center}
.routing .switch{min-height:44px;font-size:9px;margin-bottom:6px}
.routing p{font-size:9px;margin:4px -6px 10px}
.solo-row{display:flex;gap:8px;justify-content:center}
.fx{background:none;border:1px solid #777;min-height:44px;font-size:9px;width:96px}
.channels{position:absolute;top:346px;left:29px;right:29px;display:flex;justify-content:space-between}
.channel{width:62px;height:147px;background:repeating-linear-gradient(to bottom,transparent 0 10px,#94988a 11px,transparent 12px)}
.channel.vertical:before{left:29px}
.smart{position:absolute;top:440px;left:108px;width:54px;height:54px;border:2px solid var(--accent);border-radius:50%;background:#222;font-size:9px;line-height:11px}
.smart[aria-pressed=true]{box-shadow:0 0 0 3px #555}
.cross{position:absolute;bottom:1px;left:66px;width:146px;height:58px;cursor:ew-resize;background:linear-gradient(transparent 27px,#080907 27px 32px,transparent 32px)}
.cross:before{content:'';position:absolute;top:0;bottom:0;left:calc(var(--position) * (100% - 22px));width:22px;border-radius:4px;box-shadow:0 2px 5px #000;background:linear-gradient(90deg,#151613,#565852 35%,#151613 45%,#32342e)}
@media(max-width:700px){header{height:76px;padding:15px 18px}
}
@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}
}
.maker{pointer-events:none}
.jog:before{background:linear-gradient(120deg,#41423e,#22231f);box-shadow:inset 0 0 7px #000}
.jog svg{position:absolute;inset:0;pointer-events:none;width:100%;height:100%}
:host{font-family:'IBM Plex Sans','Arial Narrow',Arial,sans-serif}
a{min-width:44px;justify-content:center}
@media(max-width:380px){header{height:auto;min-height:106px;flex-wrap:wrap;gap:4px}
}
/* Shared Canticle/Grid16 enamel and graphite material vocabulary. */
.controller{--case:#eeefeb;--well:#dddeda;--cap:#eeefeb;--ink:#555c61;--edge:#b6bbb8;--rim:#5e6264;--cap-high:#f6f7f3;--cap-low:#d7dad6;--pad-high:#e4e5e1;--pad-low:#d7dad6;--pressed:#f6f7f3;--highlight:#ffffff99;--tick:#555c61;--cast:#242d3330;--jog-rim-high:#dddeda;--jog-rim-low:#b6bbb8;--play-ink:#206526;background:var(--case);border-color:var(--edge);color:var(--ink);color-scheme:light;box-shadow:inset 0 1px 2px var(--highlight),inset 0 -2px 4px var(--cast),0 14px 26px #0008}
.controller[data-finish=obsidian]{--case:#33373a;--well:#35383b;--cap:#4b4f51;--ink:#d3d8d8;--edge:#25292c;--rim:#171a1c;--cap-high:#555a5c;--cap-low:#35383b;--pad-high:#414649;--pad-low:#35383b;--pressed:#555a5c;--highlight:#ffffff33;--tick:#d3d8d8;--cast:#00000066;--jog-rim-high:#35383b;--jog-rim-low:#171a1c;--play-ink:#9ceb9c;color-scheme:dark}
.controller .number,.controller .maker,.controller .search-label,.controller .pad-title,.controller .performance,.controller .tempo-label,.controller label,.controller .routing p{color:var(--ink)}
.controller .jog{background:var(--well);box-shadow:0 0 0 8px var(--rim),inset 0 2px 3px var(--cast),0 0 0 10px var(--edge)}
.controller .jog:before{background:linear-gradient(120deg,var(--cap-high),var(--cap-low));box-shadow:inset 0 0 7px var(--cast)}
.controller .jog svg stop:nth-of-type(1){stop-color:var(--jog-rim-low)}
.controller .jog svg stop:nth-of-type(2){stop-color:var(--jog-rim-high)}
.controller .jog svg stop:nth-of-type(3){stop-color:var(--edge)}
.controller .platter{background:linear-gradient(125deg,var(--cap-high),var(--cap-low));box-shadow:0 0 0 2px var(--rim),inset 0 1px var(--highlight)}
.controller .ring{border-color:var(--tick);border-top-color:transparent}
.controller .ring:before{background:repeating-conic-gradient(var(--tick) 0deg 1deg,transparent 1deg 5deg)}
.controller .ring:after{background:var(--cap-low)}
.controller .search-label{border-color:var(--rim)}
.controller .switch,.controller .sync,.controller .round,.controller .smart,.controller .fx{background:linear-gradient(var(--cap-high),var(--cap-low));background-color:var(--cap);color:var(--ink);box-shadow:0 0 0 3px var(--well),inset 0 1px var(--highlight)}
.controller .switch,.controller .fx{border-color:var(--rim)}
.controller .switch[aria-pressed=true]{background:var(--pressed);border-color:var(--accent);color:var(--ink);box-shadow:0 0 0 2px var(--accent)}
.controller .round{box-shadow:0 0 0 4px var(--well),0 0 0 6px var(--edge)}
.controller .play{color:var(--play-ink)}
.controller .play[aria-pressed=true]{background:var(--pressed);box-shadow:0 0 0 4px var(--well),0 0 12px #38cf3860}
.controller .smart[aria-pressed=true]{background:var(--pressed);box-shadow:0 0 0 3px var(--edge)}
.controller .pad{background:linear-gradient(115deg,var(--pad-high),var(--pad-low));background-color:var(--well);color:var(--ink);box-shadow:0 0 0 2px #661515,inset 0 0 0 2px var(--well)}
.controller .pad:active{background:var(--accent);color:#fff}
.controller .mixer{border-color:var(--edge);box-shadow:-1px 0 var(--highlight),1px 0 var(--highlight)}
.controller .knob{background:repeating-conic-gradient(var(--rim) 0 7deg,var(--cap-low) 7deg 14deg);border-color:var(--rim);box-shadow:0 3px 4px var(--cast),0 0 0 2px var(--edge)}
.controller .knob:before{background:linear-gradient(115deg,var(--cap-high),var(--cap-low));box-shadow:inset 0 1px var(--highlight),0 1px 3px var(--cast)}
.controller .knob:after{background:var(--tick);box-shadow:none}
.controller .cfx .knob{box-shadow:0 3px 4px var(--cast),0 0 0 4px var(--edge)}
.controller .slider.vertical:before{background:var(--rim);box-shadow:1px 0 var(--edge)}
.controller .slider.vertical:after{background:linear-gradient(var(--cap-high) 0%,var(--cap-low) 35%,var(--tick) 39%,var(--cap-high) 44%,var(--cap-low) 85%,var(--cap-high));box-shadow:0 3px 5px var(--cast),0 0 0 1px var(--rim)}
.controller .tempo:before{border-color:var(--tick)}
.controller .channel{background:repeating-linear-gradient(to bottom,transparent 0 10px,var(--tick) 11px,transparent 12px)}
.controller .cross{background:linear-gradient(transparent 27px,var(--rim) 27px 32px,transparent 32px)}
.controller .cross:before{background:linear-gradient(90deg,var(--cap-low),var(--tick) 35%,var(--cap-high) 45%,var(--cap-low));box-shadow:0 2px 5px var(--cast)}
.controller button:focus-visible,.controller [role=slider]:focus-visible{outline:3px solid var(--accent)}
.controller .sync[aria-pressed=true],.controller .pad[aria-pressed=true]{border-color:#00ab7a;background:#13483c;color:#fff}
.controller .pad[data-sampled=true]{border-color:#ff7841;box-shadow:0 0 0 1px var(--rim)}
.bpm{display:flex;position:absolute;inset:0;pointer-events:none;align-items:center;justify-content:center;flex-direction:column;font:600 20px/1.2 'IBM Plex Mono',monospace;color:var(--ink);z-index:1}
.bpm small{font-size:10px;letter-spacing:1px;margin-top:3px}
.bpm[data-beat=true]:after{background:#ff672d}
.bpm:after{content:"";border-radius:50%;width:6px;height:6px;background:var(--rim);margin-top:4px}
#sync-info{display:block;margin:0 auto 10px;max-width:var(--span);color:var(--studio-ink);font:13px/1.35 'IBM Plex Mono',monospace;text-align:center}
#sync-info:empty{display:none}
</style>
<div id="controller" class="controller" aria-label="Enochian twin deck controller">
</div>`;

export function mount(dom, host) {
  const listen = (target, event, handler) =>
    target.addEventListener(event, handler, { signal: host.signal });

  const $ = id => dom.getElementById(id),
    clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function jogRim(i) {
    return `<svg viewBox="0 0 330 330" aria-hidden="true"><defs><linearGradient id="rim-${i}" x2="0" y2="1"><stop stop-color="#111210"/><stop offset=".55" stop-color="#1a1b18"/><stop offset="1" stop-color="#454640"/></linearGradient></defs>${Array.from({ length: 24 }, (_, n) => `<ellipse cx="165" cy="14" rx="17" ry="7" fill="url(#rim-${i})" transform="rotate(${n * 15} 165 165)"/>`).join('')}</svg>`;
  }
  function deckMarkup(i) {
    return `<section class="deck" id="deck-${i}" aria-label="Deck ${i}"><span class="number">${i}</span><div class="jog" id="jog-${i}" role="slider" tabindex="0" aria-label="Deck ${i} seek" aria-valuemin="0" aria-valuemax="8" aria-valuenow="0">${jogRim(i)}<div class="platter"><div class="ring"></div></div><div class="bpm" id="bpm-${i}"><span></span><small></small></div></div><span class="search-label">↔ SEARCH</span><button class="switch shift" id="shift-${i}" aria-pressed="false">SHIFT</button><button class="sync" id="sync-${i}" aria-label="Deck ${i} Beat Sync">BEAT<br>SYNC</button><button class="round cue" id="cue-${i}" aria-label="Deck ${i} Cue">CUE</button><button class="round play" id="play-${i}" aria-label="Deck ${i} Play" aria-pressed="false">▶</button><span class="pad-title">HOT CUES / 1—4</span><div class="pads">${Array.from({ length: 8 }, (_, p) => `<button class="pad" data-pad="${p}" data-deck="${i}" aria-label="Deck ${i} ${p < 4 ? 'hot cue ' + (p + 1) : ['Kick', 'Snare', 'Hat', 'Clap'][p - 4]}">${p < 4 ? p + 1 : ['KICK', 'SNARE', 'HAT', 'CLAP'][p - 4]}</button>`).join('')}</div><span class="performance">PERFORMANCE PADS</span><div class="slider vertical tempo" id="tempo-${i}" role="slider" tabindex="0" aria-label="Deck ${i} tempo" aria-valuemin="-35" aria-valuemax="35" aria-valuenow="0"></div><span class="tempo-label">TEMPO ±35%</span></section>`;
  }
  function knobs(i) {
    return `<div class="knob-column ${i === 1 ? 'left' : 'right'}">${['hi', 'mid', 'low', 'cfx'].map(n => `<div class="knob-group ${n}"><label id="label-${i}-${n}">${n.toUpperCase()}</label><div class="knob" id="knob-${i}-${n}" data-knob="${n}" role="slider" tabindex="0" aria-label="Deck ${i} ${n.toUpperCase()}" aria-valuemin="-12" aria-valuemax="12" aria-valuenow="0"></div></div>`).join('')}</div>`;
  }
  $('controller').innerHTML =
    deckMarkup(1) +
    `<section class="mixer" aria-label="Mixer">${knobs(1) + knobs(2)}<div class="maker">ENOCHIAN</div><div class="routing"><button id="master" class="switch" aria-pressed="true">MASTER</button><p>PREVIEW OUTPUT</p><div class="solo-row"><button id="solo-1" class="switch" aria-label="Preview deck 1" aria-pressed="false">1</button><button id="solo-2" class="switch" aria-label="Preview deck 2" aria-pressed="false">2</button></div><button class="fx" id="fx-select" aria-label="Filter mode" aria-pressed="false">CFX · LOWPASS</button></div><div class="channels">${[1, 2].map(i => `<div class="slider vertical channel" id="gain-${i}" role="slider" tabindex="0" aria-label="Deck ${i} channel gain" aria-valuemin="0" aria-valuemax="100" aria-valuenow="75" style="--position:.75"></div>`).join('')}</div><button class="smart" id="smart" aria-pressed="true">FADE<br>CURVE</button><div class="slider cross" id="crossfader" role="slider" tabindex="0" aria-label="Crossfader" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50"></div></section>` +
    deckMarkup(2);
  // Native transport ownership follows Volume-2's single-state render contract.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let inView = true,
    frame = 0,
    clockTimer = 0;
  const lab = {
    ctx: null,
    master: null,
    decks: [],
    samplers: new Set(),
    activeSources: new Set(),
    route: 0,
    smart: true,
    cross: 50,
    fxMode: 'lowpass',
    controls: {},
    springs: [],
  };
  function loopBuffer(ctx, index) {
    const buffer = ctx.createBuffer(
        1,
        Math.round(ctx.sampleRate * (index ? 7.5 : 8)),
        ctx.sampleRate,
      ),
      out = buffer.getChannelData(0),
      bpm = index ? 128 : 120,
      notes = index ? [48, 55, 58, 62, 60, 58, 55, 51] : [45, 52, 57, 60, 57, 52, 48, 52];
    for (let n = 0; n < out.length; n++) {
      const t = n / ctx.sampleRate,
        beat = (t * bpm) / 60,
        phase = beat % 1,
        step = Math.floor(beat * 2),
        f = 440 * 2 ** ((notes[step % 8] - 69) / 12),
        p = (t * f) % 1,
        triangle = 1 - 4 * Math.abs(p - 0.5),
        env = Math.exp(-((beat * 2) % 1) * 4),
        kick =
          Math.sin(2 * Math.PI * (55 * t + 3 * (1 - Math.exp(-phase * 35)))) *
          Math.exp(-phase * 24);
      out[n] =
        (0.26 * triangle + 0.16 * Math.sin(2 * Math.PI * f * t)) * env +
        (index ? 0.15 : 0.22) * kick;
    }
    return buffer;
  }
  function audio() {
    if (!lab.ctx) {
      const ctx = new AudioContext();
      lab.ctx = ctx;
      lab.master = ctx.createGain();
      lab.master.gain.value = 0.45;
      lab.master.connect(host.output(ctx));
      for (const d of lab.decks) {
        d.buffer = loopBuffer(ctx, d.index);
        d.bus = ctx.createGain();
        d.bus.connect(lab.master);
        d.filters = {};
        let previous = null;
        for (const [name, type, freq] of [
          ['hi', 'highshelf', 6000],
          ['mid', 'peaking', 1000],
          ['low', 'lowshelf', 220],
          ['cfx', lab.fxMode, 20000],
        ]) {
          const node = ctx.createBiquadFilter();
          node.type = type;
          node.frequency.value = freq;
          node.Q.value = name === 'mid' ? 0.7 : 0.707;
          d.filters[name] = node;
          if (previous) previous.connect(node);
          previous = node;
        }
        previous.connect(d.bus);
        updateFilters(d);
      }
      updateMix();
    }
    return lab.ctx;
  }
  function disconnectSource(source) {
    if (!source) return;
    source.onended = null;
    try {
      source.stop();
    } catch {
      /* already released */
    }
    source.disconnect();
    lab.activeSources.delete(source);
  }
  class Deck {
    constructor(index) {
      this.index = index;
      this.id = index + 1;
      this.grid = { bpm: index ? 128 : 120, offset: 0 };
      this.loops = Array(4).fill(null);
      this.looping = false;
      this.clip = null;
      this.settings = null;
      this.analyzing = false;
      this.analysis = null;
      this.rate = 1;
      this.offset = 0;
      this.started = 0;
      this.playing = false;
      this.wanted = false;
      this.generation = 0;
      this.source = null;
      this.media = null;
      this.input = null;
      this.buffer = null;
      this.bus = null;
      this.gain = 75;
      this.eq = { hi: 0, mid: 0, low: 0, cfx: 0 };
      this.cues = [0, 2, 4, 6];
      this.shift = false;
    }
    sourceGrid() {
      if (!this.grid) return null;
      return this.looping
        ? { ...this.grid, offset: this.grid.offset - this.clip.start }
        : this.grid;
    }
    songTime() {
      return this.position() + (this.looping ? this.clip.start : 0);
    }
    duration() {
      if (this.looping) return this.clip.buffer.duration;
      return this.media
        ? Number.isFinite(this.media.duration)
          ? this.media.duration
          : this.length
        : this.index
          ? 7.5
          : 8;
    }
    position() {
      if (this.media && !this.looping) return this.media.currentTime;
      return this.playing && lab.ctx
        ? (this.offset + (lab.ctx.currentTime - this.started) * this.rate) % this.duration()
        : this.offset;
    }
    unload() {
      this.analysis?.abort();
      this.analysis = null;
      this.analyzing = false;
      if (!this.media) return;
      this.input?.disconnect();
      this.input = null;
      this.media.onended = this.media.onerror = this.media.onloadedmetadata = null;
      this.media.pause();
      this.media.removeAttribute('src');
      this.media.load();
      this.media = null;
    }
    async analyze() {
      this.analyzing = true;
      const job = new AbortController();
      this.analysis = job;
      try {
        const response = await fetch(this.url + '/beats', { signal: job.signal });
        if (!response.ok) throw new Error('Analysis unavailable');
        const grid = await response.json();
        if (!job.signal.aborted) this.grid = grid;
      } catch {
        /* Fall back to a manual beat grid. */
      } finally {
        if (this.analysis === job) {
          this.analysis = null;
          this.analyzing = false;
          this.render();
          sampler.refresh(this);
          if (waitingForSync && !lab.decks.some(d => d.analyzing)) syncToOther(waitingForSync);
        }
      }
    }
    switchSource(looping) {
      const resume = looping || this.wanted;
      const position = looping ? 0 : this.songTime();
      this.stop();
      this.looping = looping;
      this.offset = 0;
      if (!looping) this.media.currentTime = position;
      if (!follower && !waitingForSync) feedback.textContent = '';
      this.render();
      if (resume) void this.play();
    }
    load(id, duration, title) {
      releaseSync();
      this.stop(true);
      this.unload();
      this.trackId = id;
      this.customGrid = null;
      this.title = title;
      this.settings = this.clip = null;
      this.looping = false;
      this.offset = 0;
      this.grid = id ? null : { bpm: this.index ? 128 : 120, offset: 0 };
      this.error = null;
      if (id) {
        // One unmounted media element per deck. No whole-file PCM decode or
        // additional station listener, even for a long set.
        const media = (this.media = new Audio());
        this.length = duration || 1;
        media.preload = 'metadata';
        media.preservesPitch = true;
        media.onloadedmetadata = () => {
          if (!duration) this.cues = [0, 1, 2, 3].map(i => (i * media.duration) / 4);
          this.render();
        };
        media.onended = () => this.stop(true);
        media.onerror = () => {
          this.error = 'Track unavailable · choose another';
          this.stop();
        };
        this.url = '/api/local/tracks/' + encodeURIComponent(id);
        media.src = this.url + '/audio';
        void this.analyze();
      }
      this.cues = [0, 1, 2, 3].map(i => (i * this.duration()) / 4);
      for (const el of dom.querySelectorAll('[data-deck="' + this.id + '"]'))
        if (+el.dataset.pad < 4) el.removeAttribute('title');
      lab.controls['tempo-' + this.id].set(0);
      sampler.replace(this);
      this.render();
    }
    render(message) {
      const p = this.position(),
        jog = $('jog-' + this.id);
      const play = $('play-' + this.id);
      if (play.getAttribute('aria-pressed') !== String(this.wanted)) {
        play.setAttribute('aria-pressed', String(this.wanted));
        play.textContent = this.wanted ? 'Ⅱ' : '▶';
      }
      $('play-' + this.id).setAttribute(
        'aria-label',
        'Deck ' + this.id + (this.wanted ? ' Pause' : ' Play'),
      );
      jog.setAttribute('aria-valuemax', this.duration());
      jog.setAttribute('aria-valuenow', p.toFixed(2));
      jog.setAttribute('aria-valuetext', p.toFixed(2) + ' seconds');
      const tempo = this.grid ? (this.grid.bpm * this.rate).toFixed(1) : '—';
      const label = $('bpm-' + this.id);
      const caption = this.analyzing
        ? 'SCAN'
        : !this.grid
          ? 'NO GRID'
          : follower === this
            ? 'SYNC'
            : 'BPM';
      if (label.firstElementChild.textContent !== tempo)
        label.firstElementChild.textContent = tempo;
      if (label.lastElementChild.textContent !== caption)
        label.lastElementChild.textContent = caption;
      const beat = this.grid ? ((this.songTime() - this.grid.offset) * this.grid.bpm) / 60 : 0;
      const lit = String(
        !!this.grid && this.playing && !reduced.matches && beat - Math.floor(beat) < 0.18,
      );
      if (label.dataset.beat !== lit) label.dataset.beat = lit;
      const rate = this.grid ? tempo + ' BPM' : (this.rate * 100).toFixed(1) + '%';
      const position = this.looping
        ? 'Loop ' + this.clip.duration.toFixed(2) + ' s'
        : this.media
          ? time(p) + ' / ' + time(this.duration())
          : p.toFixed(2) + ' s';
      sampler.tick(this);
      const state =
        message || this.error || (this.playing ? 'Playing' : this.wanted ? 'Starting' : 'Paused');
      const status = $('status-' + this.id),
        text = rate + ' · ' + position + ' · ' + state;
      if (status.textContent !== text) status.textContent = text;
      if (!reduced.matches && inView) jog.style.setProperty('--rotation', (p / 8) * 360 + 'deg');
    }
    stop(reset = false) {
      this.offset = reset ? 0 : this.position();
      this.wanted = this.playing = false;
      ++this.generation;
      stopPads(this);
      if (this.media) {
        this.media.pause();
        if (reset) this.media.currentTime = 0;
      }
      disconnectSource(this.source);
      this.source = null;
      this.render();
    }
    async play() {
      this.wanted = true;
      const gen = ++this.generation;
      this.render();
      try {
        const ctx = audio();
        await ctx.resume();
        if (
          gen !== this.generation ||
          !this.wanted ||
          lab.ctx !== ctx ||
          document.hidden ||
          !host.active()
        )
          return;
        if (this.media && !this.looping) {
          if (!this.input) {
            this.input = ctx.createMediaElementSource(this.media);
            this.input.connect(this.filters.hi);
          }
          this.media.playbackRate = this.rate;
          await this.media.play();
          if (gen !== this.generation) return;
        } else {
          disconnectSource(this.source);
          const source = ctx.createBufferSource();
          source.buffer = this.looping ? this.clip.buffer : this.buffer;
          source.loop = true;
          source.playbackRate.value = this.rate;
          source.connect(this.filters.hi);
          this.source = source;
          this.started = ctx.currentTime;
          source.start(0, this.offset);
          lab.activeSources.add(source);
        }
        this.playing = true;
        checkSync();
        this.render();
        animate();
      } catch (error) {
        if (gen === this.generation) {
          this.stop();
          this.render('Audio unavailable · ' + error.message);
        }
      }
    }
    toggle() {
      if (this.wanted) this.stop();
      else void this.play();
    }
    seek(value) {
      const next = clamp(value, 0, this.duration() - 0.001);
      if (this.media && !this.looping) {
        this.media.currentTime = next;
        this.render();
        return;
      }
      if (this.source && lab.ctx) {
        const ctx = lab.ctx;
        disconnectSource(this.source);
        const source = ctx.createBufferSource();
        source.buffer = this.looping ? this.clip.buffer : this.buffer;
        source.loop = true;
        source.playbackRate.value = this.rate;
        source.connect(this.filters.hi);
        this.source = source;
        this.started = ctx.currentTime;
        source.start(0, next);
        lab.activeSources.add(source);
      }
      this.offset = next;
      this.render();
    }
  }
  function time(seconds) {
    return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
  }
  lab.decks = [new Deck(0), new Deck(1)];
  const sampler = createSampler(dom, audio, host, changeGrid, assignPad, () => !!follower);
  const feedback = document.createElement('div');
  feedback.id = 'sync-info';
  feedback.setAttribute('role', 'status');
  dom.querySelector('.stage').before(feedback);
  let follower = null,
    waitingForSync = null,
    automatic = false,
    syncTimer = 0;
  function changeGrid(d, grid) {
    d.analysis?.abort();
    d.analysis = null;
    d.analyzing = false;
    d.grid = d.customGrid = grid;
    releaseSync();
    d.render();
  }
  function releaseSync(reason = '') {
    if (syncTimer) clearInterval(syncTimer);
    syncTimer = 0;
    if (follower?.media) follower.media.playbackRate = follower.rate;
    follower = waitingForSync = null;
    feedback.textContent = reason;
    for (const d of lab.decks) {
      $('sync-' + d.id).setAttribute('aria-pressed', 'false');
      d.render();
    }
  }
  function followTempo() {
    const d = follower,
      other = lab.decks[1 - d.index];
    const change = matchTempo(other.grid, other.rate, d.grid);
    if (change === null) {
      releaseSync('Tempos are more than 35% apart. Adjust the lead tempo or check the source BPM.');
      return;
    }
    automatic = true;
    try {
      lab.controls['tempo-' + d.id].set(change, false, true);
    } finally {
      automatic = false;
    }
  }
  function syncToOther(d) {
    releaseSync();
    if (lab.decks.some(deck => deck.analyzing)) {
      waitingForSync = d;
      feedback.textContent = 'Finding both beats…';
      return;
    }
    const missing = lab.decks.find(deck => !deck.grid);
    if (missing) {
      feedback.textContent =
        'Deck ' + missing.id + ' has no steady beat. Open Sample to enter the BPM and set a beat.';
      return;
    }
    follower = d;
    $('sync-' + d.id).setAttribute('aria-pressed', 'true');
    followTempo();
    checkSync();
  }
  function checkSync() {
    if (!follower) return;
    const d = follower,
      lead = lab.decks[1 - d.index];
    for (const deck of lab.decks) {
      if (!deck.looping) continue;
      const count = (deck.duration() * deck.grid.bpm) / 60;
      if (Math.abs(count - Math.round(count)) > 0.01) {
        releaseSync('Deck ' + deck.id + ' ends between beats. Choose Bars and play a new loop.');
        return;
      }
    }
    if (!d.playing || !lead.playing) {
      if (syncTimer) clearInterval(syncTimer);
      syncTimer = 0;
      if (d.media) d.media.playbackRate = d.rate;
      feedback.textContent =
        'Sync ready · Play both decks. Deck ' + d.id + ' follows deck ' + lead.id + '.';
      return;
    }
    if (!syncTimer) syncTimer = setInterval(checkSync, 180);
    if (
      lab.decks.some(
        deck => deck.media && !deck.looping && (deck.media.seeking || deck.media.readyState < 3),
      )
    )
      return;
    const delta = phaseError(lead.position(), lead.sourceGrid(), d.position(), d.sourceGrid());
    if (Math.abs(delta) > (d.media && !d.looping ? 0.04 : 0.014)) {
      let target = d.position() + delta;
      const period = 60 / d.grid.bpm;
      if (target < 0) target += period;
      if (target >= d.duration()) target -= period;
      d.seek(target);
    }
    // Correct small media-clock differences gently. Web Audio buffer sources
    // share one sample clock and need only occasional realignment to a stream.
    if (d.media && !d.looping) {
      const bias =
        Math.abs(delta) > 0.04 || Math.abs(delta) < 0.005 ? 0 : clamp(delta * 0.8, -0.02, 0.02);
      if (Math.abs(d.media.playbackRate - d.rate - bias) > 0.0005)
        d.media.playbackRate = d.rate + bias;
    }
    const text =
      'Deck ' +
      d.id +
      ' follows deck ' +
      lead.id +
      ' · ' +
      (lead.rate * lead.grid.bpm).toFixed(1) +
      ' BPM';
    if (feedback.textContent !== text) feedback.textContent = text;
  }
  function padButton(d, index) {
    return dom.querySelector('[data-deck="' + d.id + '"][data-pad="' + (index + 4) + '"]');
  }
  function stopPad(d, index) {
    const slot = d.loops[index];
    if (!slot) return;
    disconnectSource(slot.node);
    slot.node = null;
    padButton(d, index).setAttribute('aria-pressed', 'false');
  }
  function stopPads(d) {
    d.loops.forEach((_, index) => stopPad(d, index));
  }
  function assignPad(d, index, clip) {
    stopPad(d, index);
    const el = padButton(d, index),
      name = ['Kick', 'Snare', 'Hat', 'Clap'][index];
    d.loops[index] = clip
      ? {
          buffer: clip.buffer,
          node: null,
          cut: {
            id: clip.id || d.trackId,
            start: clip.start,
            duration: clip.duration,
            title: clip.title || d.title,
          },
        }
      : null;
    el.textContent = clip ? 'L' + (index + 1) : name.toUpperCase();
    el.dataset.sampled = String(!!clip);
    el.title = clip
      ? (clip.title || d.title) + ' · ' + clip.duration.toFixed(2) + ' seconds · Shift to clear'
      : name;
    el.setAttribute('aria-label', 'Deck ' + d.id + ' ' + (clip ? 'loop pad ' + (index + 1) : name));
    if (clip) el.setAttribute('aria-pressed', 'false');
    else el.removeAttribute('aria-pressed');
  }
  async function togglePad(d, index) {
    const slot = d.loops[index];
    if (slot.node) {
      stopPad(d, index);
      return;
    }
    const ctx = audio(),
      gen = d.generation;
    try {
      await ctx.resume();
      if (!slot.buffer) {
        const { id, start, duration } = slot.cut;
        const response = await fetch(
          '/api/local/tracks/' +
            encodeURIComponent(id) +
            '/sample?start=' +
            start +
            '&duration=' +
            duration,
          { signal: host.signal },
        );
        if (!response.ok) throw new Error('Pad source unavailable');
        slot.buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      }
      if (
        document.hidden ||
        !host.active() ||
        slot !== d.loops[index] ||
        slot.node ||
        gen !== d.generation
      )
        return;
      const node = ctx.createBufferSource();
      node.buffer = slot.buffer;
      node.loop = true;
      node.playbackRate.value = d.rate;
      node.connect(d.filters.hi);
      slot.node = node;
      lab.activeSources.add(node);
      node.start();
      padButton(d, index).setAttribute('aria-pressed', 'true');
    } catch {
      stopPad(d, index);
      d.render('Pad unavailable');
    }
  }
  function stopVisuals() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (clockTimer) clearInterval(clockTimer);
    clockTimer = 0;
  }
  function animate() {
    if (document.hidden || !inView || !lab.decks.some(d => d.playing)) return;
    if (reduced.matches) {
      if (!clockTimer)
        clockTimer = setInterval(() => {
          if (document.hidden || !inView || !lab.decks.some(d => d.playing)) {
            stopVisuals();
            return;
          }
          for (const d of lab.decks) d.render();
        }, 120);
      return;
    }
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      for (const d of lab.decks) d.render();
      animate();
    });
  }
  for (const d of lab.decks) {
    $('play-' + d.id).onclick = () => {
      sampler.interrupt(d);
      d.toggle();
    };
    $('cue-' + d.id).onclick = () => {
      sampler.interrupt(d);
      d.stop(true);
    };
    d.render();
  }
  function halt() {
    sampler.cancel();
    waitingForSync = null;
    if (syncTimer) clearInterval(syncTimer);
    syncTimer = 0;
    for (const d of lab.decks) d.stop();
    for (const source of [...lab.samplers]) disconnectSource(source);
    lab.samplers.clear();
    stopVisuals();
    for (const spring of lab.springs) spring.set(spring.t);
  }
  listen(window, 'blur', halt);
  listen(window, 'pagehide', halt);
  listen(document, 'visibilitychange', () => {
    if (document.hidden) halt();
  });
  const observer = new IntersectionObserver(entries => {
    inView = entries[0].isIntersecting;
    if (!inView) {
      stopVisuals();
      for (const s of lab.springs) s.set(s.t);
    } else animate();
  });
  observer.observe($('controller'));
  listen(reduced, 'change', () => {
    stopVisuals();
    if (reduced.matches) for (const s of lab.springs) s.set(s.t);
    animate();
  });
  // Spring and pointer/keyboard contract reused from speakers/index.html:140–161.
  class Spring {
    constructor(v, on) {
      this.x = this.t = v;
      this.v = 0;
      this.raf = 0;
      this.on = on;
      lab.springs.push(this);
      on(v);
    }
    set(v) {
      this.x = this.t = v;
      this.v = 0;
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.on(v);
    }
    to(v) {
      this.t = v;
      if (reduced.matches || document.hidden || !inView) {
        this.set(v);
        return;
      }
      if (!this.raf) {
        this.last = performance.now();
        this.raf = requestAnimationFrame(this.step);
      }
    }
    step = now => {
      if (document.hidden || !inView || reduced.matches) {
        this.set(this.t);
        return;
      }
      let dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      while (dt > 0) {
        const h = Math.min(1 / 240, dt);
        this.v += (-220 * (this.x - this.t) - 26 * this.v) * h;
        this.x += this.v * h;
        dt -= h;
      }
      if (Math.abs(this.x - this.t) < 0.0005 && Math.abs(this.v) < 0.002) {
        this.set(this.t);
        return;
      }
      this.on(this.x);
      this.raf = requestAnimationFrame(this.step);
    };
  }
  function makeKnob(el, { value, min, max, step = 1, fmt, onChange, horizontal = false }) {
    let v = value,
      pointer = null,
      origin = 0,
      start = 0;
    const norm = x => (x - min) / (max - min),
      spring = new Spring(norm(v), x => el.style.setProperty('--position', x));
    el.setAttribute('aria-valuemin', min);
    el.setAttribute('aria-valuemax', max);
    function set(x, instant = false, precise = false) {
      v = +clamp(precise ? x : Math.round(x / step) * step, min, max).toFixed(4);
      if (instant) spring.set(norm(v));
      else spring.to(norm(v));
      el.setAttribute('aria-valuenow', v);
      el.setAttribute('aria-valuetext', fmt(v));
      onChange(v);
    }
    function release(e) {
      if (e && e.pointerId !== pointer) return;
      const id = pointer;
      pointer = null;
      try {
        if (id !== null && el.hasPointerCapture(id)) el.releasePointerCapture(id);
      } catch {
        /* already released */
      }
    }
    el.addEventListener('pointerdown', e => {
      if (e.button !== 0 || pointer !== null) return;
      e.preventDefault();
      el.focus({ preventScroll: true });
      pointer = e.pointerId;
      origin = horizontal ? e.clientX : e.clientY;
      start = v;
      try {
        el.setPointerCapture(pointer);
      } catch {
        /* already released */
      }
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== pointer) return;
      e.preventDefault();
      set(
        start + ((horizontal ? e.clientX - origin : origin - e.clientY) / 160) * (max - min),
        true,
      );
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
      el.addEventListener(event, release);
    listen(window, 'blur', () => release());
    el.addEventListener('dblclick', () => set(value));
    el.addEventListener('keydown', e => {
      const delta = {
        ArrowRight: step,
        ArrowUp: step,
        ArrowLeft: -step,
        ArrowDown: -step,
        PageUp: step * 10,
        PageDown: -step * 10,
      }[e.key];
      if (delta !== undefined) {
        e.preventDefault();
        set(v + delta);
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        set(e.key === 'Home' ? min : max);
      }
    });
    set(v, true);
    return { set, get: () => v, spring, release };
  }
  Deck.prototype.tempo = function (percent) {
    const p = this.position();
    this.offset = p;
    this.started = lab.ctx ? lab.ctx.currentTime : 0;
    this.rate = 1 + percent / 100;
    for (const pad of this.loops) if (pad?.node) pad.node.playbackRate.value = this.rate;
    if (this.source) this.source.playbackRate.value = this.rate;
    if (this.media) this.media.playbackRate = this.rate;
    this.render();
  };
  for (const d of lab.decks) {
    lab.controls['tempo-' + d.id] = makeKnob($('tempo-' + d.id), {
      value: 0,
      min: -tempoLimit,
      max: tempoLimit,
      step: 0.1,
      fmt: v => v + ' percent',
      onChange: v => {
        if (!automatic && (follower === d || waitingForSync)) releaseSync();
        d.tempo(v);
        if (!automatic && follower) followTempo();
      },
    });
    const el = $('jog-' + d.id);
    let pointer = null,
      startX = 0,
      start = 0;
    function release(e) {
      if (e && e.pointerId !== pointer) return;
      const id = pointer;
      pointer = null;
      try {
        if (id !== null && el.hasPointerCapture(id)) el.releasePointerCapture(id);
      } catch {
        /* already released */
      }
    }
    el.addEventListener('pointerdown', e => {
      if (e.button !== 0 || pointer !== null) return;
      e.preventDefault();
      el.focus({ preventScroll: true });
      pointer = e.pointerId;
      startX = e.clientX;
      start = d.position();
      try {
        el.setPointerCapture(pointer);
      } catch {
        /* already released */
      }
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== pointer) return;
      const secondsPerPixel = e.shiftKey ? d.duration() / el.getBoundingClientRect().width : 0.01;
      d.seek(start + (e.clientX - startX) * secondsPerPixel);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      el.addEventListener(type, release);
    listen(window, 'blur', () => release());
    el.title = 'Drag to seek · Shift + drag to scan the track';
    el.addEventListener('dblclick', () => d.seek(0));
    el.addEventListener('keydown', e => {
      const delta = {
        ArrowRight: 0.1,
        ArrowUp: 0.1,
        ArrowLeft: -0.1,
        ArrowDown: -0.1,
        PageUp: 1,
        PageDown: -1,
      }[e.key];
      if (delta !== undefined) {
        e.preventDefault();
        d.seek(d.position() + delta);
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        d.seek(e.key === 'Home' ? 0 : d.duration() - 0.001);
      }
    });
    $('sync-' + d.id).onclick = () => {
      if (follower === d || waitingForSync === d) releaseSync();
      else syncToOther(d);
    };
  }
  function updateFilters(d) {
    if (!d.filters) return;
    for (const key of ['hi', 'mid', 'low']) d.filters[key].gain.value = d.eq[key];
    const f = d.filters.cfx;
    f.type = lab.fxMode;
    const amount = Math.abs(d.eq.cfx) / 100;
    f.frequency.value =
      lab.fxMode === 'lowpass' ? 20000 * (80 / 20000) ** amount : 20 * (12000 / 20) ** amount;
  }
  function updateMix() {
    const x = lab.cross / 100;
    for (const d of lab.decks) {
      const law = lab.smart
          ? d.index
            ? Math.sin((x * Math.PI) / 2)
            : Math.cos((x * Math.PI) / 2)
          : d.index
            ? x
            : 1 - x,
        mix = lab.route ? (lab.route === d.id ? 1 : 0) : law;
      if (d.bus)
        d.bus.gain.setTargetAtTime(
          (d.gain / 100) * (mix < 1e-10 ? 0 : mix),
          lab.ctx.currentTime,
          0.005,
        );
    }
    $('master').setAttribute('aria-pressed', String(!lab.route));
    for (const i of [1, 2]) $('solo-' + i).setAttribute('aria-pressed', String(lab.route === i));
    $('smart').setAttribute('aria-pressed', String(lab.smart));
    $('route-status').textContent =
      (lab.route ? 'Preview ' + lab.route + ' · same output' : 'Master') +
      ' · ' +
      (lab.smart ? 'Equal power' : 'Linear');
  }
  for (const d of lab.decks) {
    for (const key of ['hi', 'mid', 'low', 'cfx'])
      lab.controls[`knob-${d.id}-${key}`] = makeKnob($(`knob-${d.id}-${key}`), {
        value: 0,
        min: key === 'cfx' ? -100 : -12,
        max: key === 'cfx' ? 100 : 12,
        step: 1,
        fmt: v => v + (key === 'cfx' ? ' percent' : ' dB'),
        onChange: v => {
          d.eq[key] = v;
          updateFilters(d);
        },
      });
    lab.controls['gain-' + d.id] = makeKnob($('gain-' + d.id), {
      value: 75,
      min: 0,
      max: 100,
      fmt: v => v + ' percent',
      onChange: v => {
        d.gain = v;
        updateMix();
      },
    });
  }
  lab.controls.crossfader = makeKnob($('crossfader'), {
    value: 50,
    min: 0,
    max: 100,
    horizontal: true,
    fmt: v => v + ' percent toward deck 2',
    onChange: v => {
      lab.cross = v;
      updateMix();
    },
  });
  $('crossfader').setAttribute('aria-orientation', 'horizontal');
  for (const el of dom.querySelectorAll('.vertical'))
    el.setAttribute('aria-orientation', 'vertical');
  $('smart').onclick = () => {
    lab.smart = !lab.smart;
    updateMix();
  };
  $('master').onclick = () => {
    lab.route = 0;
    updateMix();
  };
  for (const i of [1, 2])
    $('solo-' + i).onclick = () => {
      lab.route = lab.route === i ? 0 : i;
      updateMix();
    };
  $('fx-select').onclick = () => {
    lab.fxMode = lab.fxMode === 'lowpass' ? 'highpass' : 'lowpass';
    $('fx-select').textContent = 'CFX · ' + lab.fxMode.toUpperCase();
    $('fx-select').setAttribute('aria-pressed', String(lab.fxMode === 'highpass'));
    for (const d of lab.decks) updateFilters(d);
  };
  updateMix();
  async function sample(d, kind) {
    try {
      const gen = d.generation;
      const ctx = audio();
      await ctx.resume();
      if (gen !== d.generation || ctx !== lab.ctx || document.hidden || !host.active()) return;
      if (lab.samplers.size >= 16) {
        const oldest = lab.samplers.values().next().value;
        disconnectSource(oldest);
        lab.samplers.delete(oldest);
      }
      const duration = [0.28, 0.18, 0.075, 0.22][kind],
        buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate),
        data = buffer.getChannelData(0);
      let seed = 771 + kind * 417,
        previous = 0;
      for (let i = 0; i < data.length; i++) {
        const t = i / ctx.sampleRate;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const noise = seed / 2147483648 - 1,
          high = noise - previous;
        previous = noise;
        if (kind === 0)
          data[i] =
            0.55 *
            Math.sin(2 * Math.PI * (48 * t + 4 * (1 - Math.exp(-t * 35)))) *
            Math.exp(-t * 20);
        if (kind === 1)
          data[i] = (0.32 * noise + 0.18 * Math.sin(2 * Math.PI * 170 * t)) * Math.exp(-t * 28);
        if (kind === 2) data[i] = high * 0.18 * Math.exp(-t * 65);
        if (kind === 3) {
          const burst = t < 0.018 || (t > 0.028 && t < 0.045) || t > 0.06;
          data[i] = noise * 0.32 * Math.exp(-t * 17) * (burst ? 1 : 0.15);
        }
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(d.filters.hi);
      source.onended = () => {
        source.disconnect();
        lab.samplers.delete(source);
        lab.activeSources.delete(source);
      };
      lab.samplers.add(source);
      lab.activeSources.add(source);
      source.start();
    } catch (error) {
      d.render('Sampler unavailable: ' + error.message);
    }
  }
  for (const d of lab.decks) {
    $('shift-' + d.id).onclick = () => {
      d.shift = !d.shift;
      $('shift-' + d.id).setAttribute('aria-pressed', String(d.shift));
      for (const el of dom.querySelectorAll(`[data-deck="${d.id}"][data-pad]`))
        if (+el.dataset.pad < 4)
          el.setAttribute(
            'aria-label',
            `Deck ${d.id} ${d.shift ? 'Set' : 'Recall'} hot cue ${+el.dataset.pad + 1}`,
          );
    };
    for (const el of dom.querySelectorAll(`[data-deck="${d.id}"][data-pad]`)) {
      const pad = +el.dataset.pad;
      el.onclick = () => {
        if (pad < 4) {
          if (d.shift) {
            d.cues[pad] = d.position();
            el.title = 'Hot cue ' + (pad + 1) + ' · ' + d.cues[pad].toFixed(2) + ' s';
            d.render('Hot cue ' + (pad + 1) + ' set');
          } else {
            d.seek(d.cues[pad]);
            if (!d.wanted) d.play();
          }
        } else {
          const slot = pad - 4;
          if (d.shift && d.loops[slot]) assignPad(d, slot, null);
          else if (d.loops[slot]) void togglePad(d, slot);
          else void sample(d, slot);
        }
      };
    }
  }
  const saved = host.saved;
  if (saved?.decks?.length === 2) {
    for (const d of lab.decks) {
      const row = saved.decks[d.index];
      if (row.id && /^[a-f0-9]{32}$|^yt-[a-f0-9-]{36}$/.test(row.id)) {
        d.load(row.id, row.duration, row.title);
        if (row.grid) changeGrid(d, row.grid);
        if (Number.isFinite(row.position) && row.position > 0) d.media.currentTime = row.position;
        d.settings = row.settings;
      }
      if (row.cues?.length === 4) d.cues = row.cues;
      row.pads?.slice(0, 4).forEach((cut, i) => {
        if (cut) assignPad(d, i, cut);
      });
    }
    for (const [id, value] of Object.entries(saved.controls || {}))
      if (Number.isFinite(value)) lab.controls[id]?.set(value, true, true);
    if (saved.smart !== lab.smart) $('smart').click();
    if (saved.fxMode === 'highpass') $('fx-select').click();
  }
  return {
    snapshot: () => ({
      smart: lab.smart,
      fxMode: lab.fxMode,
      controls: Object.fromEntries(Object.entries(lab.controls).map(([id, k]) => [id, k.get()])),
      decks: lab.decks.map(d => ({
        id: d.trackId || '',
        title: d.title,
        duration: d.length,
        position: d.songTime(),
        cues: d.cues,
        settings: d.settings,
        grid: d.customGrid,
        pads: d.loops.map(slot => slot?.cut || null),
      })),
    }),
    status: () => ({
      playing:
        lab.decks.some(d => d.playing || d.wanted || d.loops.some(s => s?.node)) ||
        lab.samplers.size > 0,
      crossfader: lab.cross,
      decks: lab.decks.map(d => ({
        trackId: d.trackId || '',
        playing: d.playing,
        pending: d.wanted && !d.playing,
        position: d.songTime(),
        bpm: d.grid ? d.grid.bpm * d.rate : null,
        synced: d === follower,
        pads: d.loops.filter(s => s?.node).length,
      })),
    }),
    cross(value) {
      lab.controls.crossfader.set(value, true);
    },
    sync(deck) {
      syncToOther(lab.decks[deck]);
    },
    silence: halt,
    dispose() {
      halt();
      releaseSync();
      observer.disconnect();
      for (const d of lab.decks) d.unload();
      void lab.ctx?.close();
      lab.ctx = null;
    },
    edit(deck) {
      sampler.show(lab.decks[deck]);
    },
    load(deck, id, duration, title) {
      lab.decks[deck].load(id, duration, title);
    },
    message(kind, n, v) {
      if (kind === 0x90 && n >= 40 && n < 48)
        dom
          .querySelector(
            '[data-deck="' + (n < 44 ? 1 : 2) + '"][data-pad="' + (4 + ((n - 40) % 4)) + '"]',
          )
          .click();
      if (kind === 0x90 && n >= 36 && n < 40)
        $(['play-1', 'cue-1', 'play-2', 'cue-2'][n - 36]).click();
      if (kind === 0xb0 && n >= 20 && n <= 22)
        lab.controls[['crossfader', 'gain-1', 'gain-2'][n - 20]].set((v / 127) * 100);
    },
  };
}
