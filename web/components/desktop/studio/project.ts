import type { Mode, Snapshot } from './session';
import { modes } from './session';
import type { Mix } from './mix';

export type Controls = {
  stop(): void;
  status(): Record<string, unknown>;
  command(action: string, args: Record<string, unknown>): void;
};
export type Draft = {
  version: 1;
  mode: Mode;
  devices: Snapshot;
  mix?: Mix;
  board?: boolean;
  unreadable?: boolean;
};
export function loadProject(): Draft {
  const blank: Draft = { version: 1, mode: 'synth', devices: {} };
  try {
    const raw =
      window.desktopPlayer?.studioProject?.() ?? localStorage.getItem('subwave.studio.v1');
    if (raw === false) throw new Error();
    if (!raw) return blank;
    const value = JSON.parse(String(raw));
    if (
      value?.version !== 1 ||
      !Object.hasOwn(modes, value.mode) ||
      !value.devices ||
      typeof value.devices !== 'object' ||
      (value.mix &&
        (!Array.isArray(value.mix.ids) ||
          value.mix.ids.length < 2 ||
          value.mix.ids.length > 16 ||
          value.mix.joins?.length !== value.mix.ids.length - 1))
    )
      throw new Error();
    return value;
  } catch {
    return { ...blank, unreadable: true };
  }
}
export function saveProject(content: string) {
  if (window.desktopPlayer?.studioProject)
    return window.desktopPlayer.studioProject(content) === true;
  localStorage.setItem('subwave.studio.v1', content);
  return true;
}
