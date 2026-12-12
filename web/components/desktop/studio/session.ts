import * as fm1 from './instruments/fm1';
import * as synth from './instruments/synth';
import * as keys from './instruments/keys';
import * as pads from './instruments/pads';
import * as dj from './instruments/dj';
import { createMidi, type Message, type Route } from './midi';

export const modes = {
  synth: 'Synth',
  fm1: 'FM-1',
  keys: 'MIDI Keys',
  pads: 'MIDI Pads',
  dj: 'DJ',
};
export type Mode = keyof typeof modes;
export type Section = 'guide' | 'midi';
export type Snapshot = Partial<Record<Mode, unknown>>;
type Device = {
  status(): { playing: boolean };
  snapshot(): unknown;
  cross?(value: number): void;
  sync?(deck: number): void;
  silence(): void;
  dispose(): void;
  message: Message;
  load?(deck: number, id: string, duration: number, title: string): void;
  edit?(deck: number): void;
};
const devices = { synth, fm1, keys, pads, dj };
const sizes = {
  synth: [1298, 464],
  fm1: [1308, 615],
  keys: [1098, 607],
  pads: [1138, 834],
  dj: [1120, 614],
} as const;

// Only static, bundled markup enters the shadow roots. The instruments reuse
// IDs and global selectors. A root per instrument keeps them out of the player.
const displays = {
  fm1: '<span id="live-status" role="status"></span><span>FM-1 · 44.1 kHz · STEREO</span>',
  synth: '<span id="live-status" role="status"></span><span id="tape-readout"></span>',
  keys: '<span id="live-status" role="status"></span><span>25 KEYS · 16 PADS</span>',
  pads: '<span id="live-status" role="status">Sound off · Press Sound to play</span><span id="sequence-status"></span>',
  dj: '<span id="status-1"></span><span id="route-status"></span><span id="status-2"></span>',
};
const mountRules = `
:host {display:block; min-width:0; background:none; color-scheme:normal; overflow:visible; font-family:"IBM Plex Sans",Arial,sans-serif}
.stage {width:max-content;margin:auto;zoom:var(--scale);filter:drop-shadow(0 12px 12px #14181e20)}
.stage > :is(.instrument,.chassis,.controller) {width:var(--width); box-shadow:inset 0 2px 2px var(--highlight,#ffffff66),inset 0 -2px 2px var(--edge),0 2px 3px #0003;outline:1px solid #0002}
:host([data-mode=fm1]) .stage > .instrument {box-shadow:none;outline:none}
:host([data-mode=fm1]) .stage {filter:none}
:host([data-mode=fm1]) .hardware {filter:drop-shadow(0 12px 12px #14181e20)}
.stage:focus {outline:none}
.readout {position:sticky;left:0;margin:clamp(14px,1.5vw,24px) auto 0; padding:0 4px; width:min(100%,var(--span));display:flex;align-items:center;justify-content:space-between;gap:8px 20px;flex-wrap:wrap;color:var(--studio-ink);font:400 clamp(12px,1vw,16px)/1.45 "IBM Plex Mono",monospace;letter-spacing:.02em;overflow-wrap:anywhere}
.readout #live-status {color:var(--studio-ink)}
#live-status:before {content:"";display:inline-block;width:.65em;height:.65em;margin-right:1em;background:#ff672d;border-radius:100%}
:host([data-mode=dj]) .readout {font-size:clamp(11px,.88vw,14px)}
#status-1:before {content:"1  ";font-weight:bold}
#status-2:before {content:"2  ";font-weight:bold}
/* Preserve the molded geometry but give legends extra weight on small receivers. */
@media(max-width:1180px), (max-height:800px) {
  .stage :is(.encoder-label,.encoder-value,.key-hint,.round-cap small,.hardware-button small,.pad span,.strip-label,.legend) {font-size:10px}
  .stage :is(.hardware-button,.aux button,.octaves button,.pad,.switch,.tempo-label,.performance,.pad-title) {font-size:11px}
  .stage :is(.master-label,.encoder-cell .encoder-label) {font-size:10px}
}
@media(max-width:700px){.readout {flex-direction:column;align-items:flex-start;gap:3px} #route-status {order:3}}
`;

export function createSession(
  panel: (name: Section) => void,
  error: (message: string) => void,
  saved: Snapshot,
) {
  const mounted = new Map<Mode, ReturnType<typeof setup>>();
  let current: Mode | null = null,
    volume = 1,
    blocked = false;
  const active = () => (current ? mounted.get(current) : undefined);
  const midi = createMidi((kind, key, value) => {
    if (blocked) return;
    if (kind === 0xb0 && (key === 120 || key === 123)) silence();
    else active()?.device.message(kind, key, value);
  }, error);
  function setup(mode: Mode) {
    const element = document.createElement('div');
    element.dataset.mode = mode;
    const root = element.attachShadow({ mode: 'open' });
    const controller = new AbortController();
    const source = devices[mode];
    root.innerHTML = `<div class="stage" tabindex="-1">${source.template}</div><div class="readout">${displays[mode]}</div><style>${mountRules}</style>`;
    const chassis = root.querySelector<HTMLElement>('.instrument,.chassis,.controller')!;
    const stage = root.querySelector<HTMLElement>('.stage')!;
    let gain: GainNode | undefined;
    const device: Device = source.mount(root, {
      signal: controller.signal,
      saved: saved[mode],
      panel,
      active: () => !blocked && current === mode,
      sending: () => current === mode && midi.sending(),
      send: (kind: number, key: number, value: number) => {
        if (current === mode) midi.send(kind, key, value);
      },
      output(ctx: AudioContext) {
        gain = ctx.createGain();
        gain.gain.value = volume;
        gain.connect(ctx.destination);
        return gain;
      },
    });
    return {
      element,
      chassis,
      stage,
      device,
      setVolume(value: number) {
        if (gain && gain.context.state !== 'closed')
          gain.gain.setTargetAtTime(value, gain.context.currentTime, 0.005);
      },
      dispose() {
        controller.abort();
        device.dispose();
        gain?.disconnect();
        element.remove();
      },
    };
  }
  function silence() {
    active()?.device.silence();
    midi.release();
  }
  function activate(mode: Mode, container: HTMLElement, space: HTMLElement) {
    if (!mounted.has(mode)) mounted.set(mode, setup(mode));
    current = mode;
    const { element, stage } = mounted.get(mode)!;
    container.replaceChildren(element);
    const [width, height] = sizes[mode];
    const editor = element.shadowRoot!.querySelector<HTMLElement>('#sampler');
    const sources = space.querySelector<HTMLElement>('[data-studio-sources]');
    const syncInfo = element.shadowRoot!.querySelector<HTMLElement>('#sync-info');
    const resize = () => {
      const narrow = space.clientWidth < 700;
      const available = space.clientWidth * (space.clientWidth < 1180 ? 0.955 : 0.905);
      const compact = space.clientHeight < 600;
      const reserve =
        mode === 'dj'
          ? (compact ? 110 : 151) +
            Math.max(0, (sources?.offsetHeight ?? 40) - 40) +
            (editor?.offsetHeight ? editor.offsetHeight + (compact ? 7 : 14) : 0) +
            (syncInfo?.offsetHeight ? syncInfo.offsetHeight + 10 : 0)
          : 96;
      const scale = Math.max(
        mode === 'fm1' ? 0.535 : narrow ? 0.84 : editor?.offsetHeight ? 0.35 : 0.5,
        Math.min(1.18, available / width, (space.clientHeight - reserve) / height),
      );
      element.style.setProperty('--width', width + 'px');
      element.style.setProperty('--scale', String(scale));
      space.style.setProperty('--span', Math.round(scale * width) + 'px');
      space.dataset.pan = String(scale * width > space.clientWidth - 28);
      space.dataset.mode = mode;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(space);
    if (editor) observer.observe(editor);
    if (sources) observer.observe(sources);
    if (syncInfo) observer.observe(syncInfo);
    space.scrollTo(0, 0);
    stage.focus({ preventScroll: true });
    return () => {
      observer.disconnect();
      silence();
      element.remove();
      current = null;
    };
  }
  return {
    activate,
    silence,
    block(value: boolean) {
      blocked = value;
      if (value) silence();
    },
    snapshot() {
      for (const [id, item] of mounted) saved[id] = item.device.snapshot();
      return saved;
    },
    status() {
      return { mode: current, ...active()?.device.status() };
    },
    cross(value: number) {
      active()?.device.cross?.(value);
    },
    sync(deck: number) {
      active()?.device.sync?.(deck);
    },
    focus() {
      active()?.stage.focus({ preventScroll: true });
    },
    finish(value: string) {
      const item = active();
      if (item) item.chassis.dataset.finish = value;
    },
    volume(value: number) {
      volume = value;
      active()?.setVolume(value);
    },
    edit(deck: number) {
      active()?.device.edit?.(deck);
    },
    load(deck: number, id: string, duration: number, title: string) {
      active()?.device.load?.(deck, id, duration, title);
    },
    route(next: Route | null) {
      silence();
      midi.connect(next);
    },
    dispose() {
      midi.connect(null);
      current = null;
      for (const item of mounted.values()) item.dispose();
      mounted.clear();
    },
  };
}
