import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import type { ServerResponse } from 'node:http';
import { pipeline } from 'node:stream/promises';

// Each deck seeks independently of the station's live decoder. The caller has
// already resolved a catalog ID through LocalLibrary.path (including re-scan).
export async function streamDeck(path: string, range: string | undefined, res: ServerResponse) {
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const info = await file.stat();
    if (!info.isFile() || !info.size) throw new Error('This track is unavailable.');
    const { size } = info;
    let start = 0,
      end = size - 1;
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (range !== undefined) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (match?.[1]) {
        start = Number(match[1]);
        if (match[2]) end = Math.min(end, Number(match[2]));
      } else if (match?.[2]) start = Math.max(0, size - Number(match[2]));
      else start = size;
      if (start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end();
        return;
      }
      res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
    }
    if (res.destroyed) return;
    res.writeHead(range ? 206 : 200, {
      'Content-Type': 'audio/mpeg',
      'Content-Length': end - start + 1,
    });
    await pipeline(file.createReadStream({ start, end }), res);
  } finally {
    await file.close();
  }
}
