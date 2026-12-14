// Side by side: reference left, render right, one row per pair. No ffmpeg needed.
// usage: node tools/compare.mjs cook/compare/r01/all.jpg  refA renderA  refB renderB ...
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const out = process.argv[2];
const pairs = [];
for (let i = 3; i < process.argv.length; i += 2) pairs.push([process.argv[i], process.argv[i + 1]]);
if (!out || !pairs.length) { console.error('usage: compare.mjs <out.jpg> <ref> <render> [...]'); process.exit(1); }

const CELL_W = 900, GAP = 10;
const rows = [];
for (const [a, b] of pairs) {
  const cells = [];
  for (const f of [a, b]) {
    if (!f || !fs.existsSync(f)) { cells.push(await sharp({ create: { width: CELL_W, height: 300, channels: 3, background: '#222' } }).png().toBuffer()); continue; }
    cells.push(await sharp(f).resize({ width: CELL_W, withoutEnlargement: false }).toBuffer());
  }
  const metas = await Promise.all(cells.map(c => sharp(c).metadata()));
  const h = Math.max(...metas.map(m => m.height));
  const row = await sharp({ create: { width: CELL_W * 2 + GAP, height: h, channels: 3, background: '#101010' } })
    .composite(cells.map((c, i) => ({ input: c, left: i * (CELL_W + GAP), top: 0 })))
    .png().toBuffer();
  rows.push({ buf: row, h });
}
const totalH = rows.reduce((s, r) => s + r.h + GAP, 0) - GAP;
let y = 0;
const comp = [];
for (const r of rows) { comp.push({ input: r.buf, left: 0, top: y }); y += r.h + GAP; }
fs.mkdirSync(path.dirname(out), { recursive: true });
await sharp({ create: { width: CELL_W * 2 + GAP, height: totalH, channels: 3, background: '#101010' } })
  .composite(comp).jpeg({ quality: 88 }).toFile(out);
console.log('wrote', out, `${CELL_W * 2 + GAP}x${totalH}`);
