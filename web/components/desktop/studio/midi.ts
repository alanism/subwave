// A single selected direction prevents accidental MIDI feedback. Only the active
// instrument can receive bytes. Always drain on the *old* route before swapping.
export type Message = (kind: number, key: number, value: number) => void;
export type Route = { port: MIDIInput | MIDIOutput; channel: number };

export function receive(data: Uint8Array | null, channel: number, dispatch: Message) {
  if (!data || data.length !== 3) return;
  const status = data[0]!,
    key = data[1]!,
    value = data[2]!;
  if ((status & 15) !== channel || key > 127 || value > 127) return;
  const kind = status & 0xf0;
  if (![0x80, 0x90, 0xb0, 0xe0].includes(kind)) return;
  dispatch(kind === 0x90 && !value ? 0x80 : kind, key, value);
}

export function createMidi(dispatch: Message, onError: (error: string) => void) {
  let route: Route | null = null;
  const held = new Set<number>();
  let bent = false;
  const input = (event: MIDIMessageEvent) => {
    if (route && !document.hidden && document.hasFocus())
      receive(event.data, route.channel, dispatch);
  };
  function send(kind: number, key: number, value: number) {
    if (!route || route.port.type !== 'output') return;
    try {
      (route.port as MIDIOutput).send([kind | route.channel, key, value]);
      if (kind === 0x90) held.add(key);
      if (kind === 0x80) held.delete(key);
      if (kind === 0xe0) bent = key !== 0 || value !== 64;
    } catch {
      onError('MIDI send failed. Check the selected port.');
    }
  }
  function release() {
    for (const key of held) send(0x80, key, 0);
    held.clear();
    if (bent) send(0xe0, 0, 64);
    bent = false;
  }
  function connect(next: Route | null) {
    release();
    if (route?.port.type === 'input')
      (route.port as MIDIInput).removeEventListener('midimessage', input);
    if (route && route.port !== next?.port) void route.port.close().catch(() => {});
    route = next;
    if (route?.port.type === 'input')
      (route.port as MIDIInput).addEventListener('midimessage', input);
  }
  return { send, release, connect, sending: () => route?.port.type === 'output' };
}
