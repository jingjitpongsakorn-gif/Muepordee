// Draws the PNG app icons that phones need (iPhones ignore SVG icons). Same shapes as apps/web/public/icon.svg.
// No image library: every pixel is sampled 16 times and written as a plain PNG. Run: npm run icons
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const RED = [214, 59, 34];
const YELLOW = [246, 185, 59];
const CREAM = [255, 244, 220];

/** Colour at a point of the 96 x 96 drawing, or null outside the rounded corners. */
function colourAt(x, y, corner) {
  const cx = Math.max(corner, Math.min(96 - corner, x));
  const cy = Math.max(corner, Math.min(96 - corner, y));
  if ((x - cx) ** 2 + (y - cy) ** 2 > corner ** 2) return null;
  if (y >= 58 && y <= 86 && Math.abs(x - 48) <= bowlHalfWidth(y)) return CREAM;
  if ((x - 48) ** 2 + (y - 40) ** 2 <= 400) return YELLOW;
  return RED;
}

/** The bowl side is the curve (82,58) (82,76) (68,86) (48,86) from icon.svg. */
function bowlHalfWidth(y) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const t = (lo + hi) / 2;
    const at = 58 * (1 - t) ** 3 + 3 * 76 * (1 - t) ** 2 * t + 3 * 86 * (1 - t) * t ** 2 + 86 * t ** 3;
    if (at < y) lo = t;
    else hi = t;
  }
  const t = lo;
  return 82 * (1 - t) ** 3 + 3 * 82 * (1 - t) ** 2 * t + 3 * 68 * (1 - t) * t ** 2 + 48 * t ** 3 - 48;
}

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

function png(size, corner) {
  const SUB = 4;
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      let hits = 0;
      for (let s = 0; s < SUB * SUB; s++) {
        const x = ((px + ((s % SUB) + 0.5) / SUB) * 96) / size;
        const y = ((py + (Math.floor(s / SUB) + 0.5) / SUB) * 96) / size;
        const c = colourAt(x, y, corner);
        if (!c) continue;
        hits++;
        for (let k = 0; k < 3; k++) sum[k] += c[k];
      }
      const at = py * (size * 4 + 1) + 1 + px * 4;
      if (hits) for (let k = 0; k < 3; k++) rows[at + k] = Math.round(sum[k] / hits);
      rows[at + 3] = Math.round((hits * 255) / (SUB * SUB));
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 6, 0, 0, 0], 8); // 8 bits per channel, RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const dir = new URL("../apps/web/public/", import.meta.url);
mkdirSync(dir, { recursive: true });
// Maskable and Apple icons are square to the edge: the phone cuts its own corners.
for (const [name, size, corner] of [
  ["icon-192.png", 192, 22],
  ["icon-512.png", 512, 22],
  ["icon-maskable-512.png", 512, 0],
  ["apple-touch-icon.png", 180, 0],
]) {
  const file = png(size, corner);
  writeFileSync(new URL(name, dir), file);
  console.log(`${name} ${size}x${size} ${file.length} bytes`);
}
