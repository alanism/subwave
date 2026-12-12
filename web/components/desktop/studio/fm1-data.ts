// Flash offsets belong to M-VAVE's V15 image only. The emulator restores
// whole 4 KiB sectors, each prefixed with the little-endian flash address.
const size = 4096;
const firstVoice = 0xee000;
export function stockSectors(bank: Uint8Array, saved: Uint8Array | null, custom?: Uint8Array) {
  if (bank.length !== 4 * size) throw new Error('Missing FM-1 factory bank.');
  const sectors = new Map<number, Uint8Array>();
  for (let i = 0; i < 4; i++)
    sectors.set(firstVoice + i * size, bank.subarray(i * size, (i + 1) * size));
  if (saved) {
    const view = new DataView(saved.buffer, saved.byteOffset, saved.byteLength);
    for (let i = 0; i < saved.length; i += size + 4)
      sectors.set(view.getUint32(i, true), saved.subarray(i + 4, i + size + 4));
  }
  if (custom) sectors.set(firstVoice, custom);
  return pack(sectors);
}
function pack(sectors: Map<number, Uint8Array>) {
  const data = new Uint8Array(sectors.size * (size + 4));
  const view = new DataView(data.buffer);
  let offset = 0;
  for (const [address, chunk] of sectors) {
    view.setUint32(offset, address, true);
    data.set(chunk, offset + 4);
    offset += size + 4;
  }
  return data;
}
export function changes(base: Uint8Array, flash: Uint8Array) {
  if (base.length !== 1048576 || base.length !== flash.length)
    throw new Error('Invalid FM-1 memory.');
  const sectors = new Map<number, Uint8Array>();
  const a = new Uint32Array(base.buffer, base.byteOffset, base.length / 4);
  const b = new Uint32Array(flash.buffer, flash.byteOffset, flash.length / 4);
  for (let i = 0; i < b.length; i++) {
    if (a[i] === b[i]) continue;
    const start = Math.floor((i * 4) / size) * size;
    sectors.set(start, flash.subarray(start, start + size));
    i = (start + size) / 4 - 1;
  }
  return pack(sectors);
}
export function voiceNames(bank: Uint8Array) {
  return Array.from({ length: bank.length / 128 }, (_, i) => {
    const address = i * 128 + 118;
    const name = String.fromCharCode(...bank.slice(address, address + 10))
      .replace(/[^ -~]/g, ' ')
      .trim();
    return name || 'Untitled';
  });
}
export function dx7Bank(bytes: Uint8Array) {
  const bad = new Error('Choose a valid 32-voice DX7 bank (.syx or 4096-byte VMEM).');
  if (bytes.length === 4104) {
    if (
      bytes[0] !== 240 ||
      bytes[1] !== 67 ||
      bytes[2]! > 15 ||
      bytes[3] !== 9 ||
      bytes[4] !== 32 ||
      bytes[5] !== 0 ||
      bytes[4103] !== 247 ||
      bytes[4102]! > 127 ||
      bytes.slice(6, 4103).reduce((total, b) => total + b, 0) % 128 !== 0
    )
      throw bad;
    bytes = bytes.slice(6, 4102);
  }
  if (bytes.length !== size || bytes.some(b => b > 127)) throw bad;
  return bytes;
}
export function stereoWave(parts: Int16Array[]) {
  const length = parts.reduce((n, p) => n + p.byteLength, 0);
  const bytes = new Uint8Array(44 + length);
  const view = new DataView(bytes.buffer);
  function tag(offset: number, name: string) {
    bytes.set(new TextEncoder().encode(name), offset);
  }
  tag(0, 'RIFF');
  view.setUint32(4, 36 + length, true);
  tag(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, 44100, true);
  view.setUint32(28, 44100 * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  tag(36, 'data');
  view.setUint32(40, length, true);
  let at = 44;
  for (const p of parts) {
    bytes.set(new Uint8Array(p.buffer, p.byteOffset, p.byteLength), at);
    at += p.byteLength;
  }
  return bytes;
}
