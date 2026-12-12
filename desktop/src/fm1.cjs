'use strict';
// Only preselected, digest-pinned FM-1 packages can enter the emulator.
// No updater, external commands, hardware writes or arbitrary URL IPC.
const { createHash, randomUUID } = require('node:crypto');
const { readFile, writeFile, mkdir, rename, rm } = require('node:fs/promises');
const { join } = require('node:path');

const assets = join(__dirname, '../assets/fm1');
const catalog = {
  stock: {
    file: 'FM-1_015.fwsc',
    hash: 'db1642b2b6fa5c2cccb11ffd13878068bb28601678d3644049f99dc40e7edb8a',
  },
  scintilla: {
    repo: 'scintilla-fm1',
    version: '0.3.3',
    file: 'scintilla-0.3.3.fwsc',
    hash: '43454d6763e3f1726a76d157ab962014f7d1a13c494aa194b3c159b671d32aa9',
  },
  sid: {
    repo: 'fm1-sid',
    version: '0.4',
    file: 'fm1-sid-0.4.fwsc',
    hash: '9d0ea20d3ec463ece5d74feb06fa4129d84fab52159b1f83936b5263f444ebe1',
  },
  dock: {
    repo: 'fm1-dock',
    version: '1.1.2',
    file: 'fm1-dock-1.1.2.fwsc',
    hash: '7f4e46c02a4b169dc4cfdab5b2956769c3a1ba9113d58e4ba931b2019e4f6d45',
  },
};
function entry(id) {
  if (typeof id !== 'string' || !Object.hasOwn(catalog, id)) throw new Error('Unknown instrument.');
  return catalog[id];
}
function verified(raw, hash) {
  if (createHash('sha256').update(raw).digest('hex') !== hash)
    throw new Error('The instrument package failed its integrity check.');
  return raw;
}
async function optional(file) {
  try {
    return await readFile(file);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    return null;
  }
}
function validateSectors(raw) {
  if (!(raw instanceof Uint8Array) || raw.length > 256 * 4100 || raw.length % 4100)
    throw new Error('Invalid FM-1 save.');
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const seen = new Set();
  for (let at = 0; at < raw.length; at += 4100) {
    const address = view.getUint32(at, true);
    if (address >= 1048576 || address % 4096 || seen.has(address))
      throw new Error('Invalid FM-1 sector.');
    seen.add(address);
  }
  return raw;
}
function createInstrument(profile, request = fetch) {
  const dir = join(profile, 'fm1');
  const saveName = id => join(dir, entry(id).hash + '.sectors');
  const pending = new Map();
  async function publish(file, data) {
    await mkdir(dir, { recursive: true, mode: 0o700 });
    const tmp = file + '.' + randomUUID();
    try {
      await writeFile(tmp, data, { flag: 'wx', mode: 0o600 });
      await rename(tmp, file);
    } finally {
      await rm(tmp, { force: true });
    }
  }
  async function download(item) {
    const file = join(dir, item.file);
    const cached = await optional(file);
    if (cached && createHash('sha256').update(cached).digest('hex') === item.hash) return cached;
    const url =
      'https://github.com/joakimeriksson/' +
      item.repo +
      '/releases/download/v' +
      item.version +
      '/' +
      item.file;
    const response = await request(url, { signal: AbortSignal.timeout(30000) });
    if (!response.ok)
      throw new Error('Could not download the sound. Check your connection or use Stock FM.');
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) throw new Error('Unexpected instrument size.');
      chunks.push(chunk);
    }
    const data = verified(Buffer.concat(chunks), item.hash);
    await publish(file, data);
    return data;
  }
  async function load(id) {
    const item = entry(id);
    if (!pending.has(id)) {
      const bytes =
        id === 'stock'
          ? readFile(join(assets, item.file)).then(b => verified(b, item.hash))
          : download(item);
      pending.set(
        id,
        bytes.finally(() => pending.delete(id)),
      );
    }
    const [image, sectors] = await Promise.all([pending.get(id), optional(saveName(id))]);
    return {
      image: new Uint8Array(image),
      sectors: sectors ? new Uint8Array(validateSectors(sectors)) : null,
    };
  }
  return {
    async engine() {
      const [wasm, bank] = await Promise.all([
        readFile(join(assets, 'fm1_web.wasm')),
        readFile(join(assets, 'factory.vmem')),
      ]);
      return {
        wasm: new Uint8Array(
          verified(wasm, '02b623a0d59d280ccbd37dc0d491f9b2295bee9f2ed71562fb1d79de61a34de6'),
        ),
        bank: new Uint8Array(
          verified(bank, 'ecad0b8620f9d784d46c8da1e3c5de02c40214649ed8dec218026431046aad25'),
        ),
      };
    },
    load,
    async save(id, bytes) {
      await publish(saveName(id), validateSectors(bytes));
    },
  };
}
module.exports = { createInstrument };
