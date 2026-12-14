// Measured colour per region: mean saturation and value on a 4x4 grid, render vs reference.
import sharp from 'sharp';
const [, , refPath, renPath] = process.argv;
async function cells(p, grid = 4) {
  const { data, info } = await sharp(p).resize(256, 144, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = [];
  for (let gy = 0; gy < grid; gy++) for (let gx = 0; gx < grid; gx++) {
    let s = 0, v = 0, n = 0;
    for (let y = (gy * info.height / grid) | 0; y < ((gy + 1) * info.height / grid) | 0; y++)
      for (let x = (gx * info.width / grid) | 0; x < ((gx + 1) * info.width / grid) | 0; x++) {
        const i = (y * info.width + x) * 3;
        const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        s += mx === 0 ? 0 : (mx - mn) / mx; v += mx; n++;
      }
    out.push([s / n, v / n]);
  }
  return out;
}
const A = await cells(refPath), B = await cells(renPath);
for (const [name, k] of [['saturation', 0], ['brightness', 1]]) {
  const d = A.map((a, i) => B[i][k] - a[k]);
  const mean = d.reduce((x, y) => x + y, 0) / d.length;
  const worst = d.reduce((x, y) => Math.abs(y) > Math.abs(x) ? y : x, 0);
  console.log(`${name}: mean delta ${mean >= 0 ? '+' : ''}${mean.toFixed(3)}, worst cell ${worst >= 0 ? '+' : ''}${worst.toFixed(3)}`);
}
