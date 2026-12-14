// Contact sheet of a round's stills, for the progress note.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
const out = process.argv[3];
const cols = Number(process.argv[4] ?? 3);
const files = fs.readdirSync(dir).filter(f => f.endsWith('.png')).sort();
const CW = 760, GAP = 8;
const tiles = [];
for (const f of files) {
  const buf = await sharp(path.join(dir, f)).resize({ width: CW }).toBuffer();
  const m = await sharp(buf).metadata();
  tiles.push({ buf, h: m.height, name: f });
}
const rows = [];
for (let i = 0; i < tiles.length; i += cols) rows.push(tiles.slice(i, i + cols));
const rowH = rows.map(r => Math.max(...r.map(t => t.h)));
const W = cols * CW + (cols - 1) * GAP;
const H = rowH.reduce((a, b) => a + b + GAP, 0) - GAP;
const comp = [];
let y = 0;
rows.forEach((r, ri) => {
  r.forEach((t, ci) => comp.push({ input: t.buf, left: ci * (CW + GAP), top: y }));
  y += rowH[ri] + GAP;
});
fs.mkdirSync(path.dirname(out), { recursive: true });
await sharp({ create: { width: W, height: H, channels: 3, background: '#0b0f16' } })
  .composite(comp).jpeg({ quality: 86 }).toFile(out);
console.log('wrote', out, `${W}x${H}`, files.join(' '));
