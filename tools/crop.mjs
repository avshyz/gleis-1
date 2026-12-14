import sharp from 'sharp';
const [, , src, x, y, w, h, scale, out] = process.argv;
await sharp(src).extract({ left: +x, top: +y, width: +w, height: +h })
  .resize({ width: Math.round(+w * +scale), kernel: 'nearest' }).png().toFile(out);
console.log('wrote', out);
