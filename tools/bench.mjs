// Real frame cost (not the vsync-capped rate), boot time and transferred page weight.
import puppeteer from 'puppeteer';
import path from 'node:path';
import { serve } from './serve.mjs';

const srv = await serve(4205, path.resolve('docs'));
const b = await puppeteer.launch({ headless: 'new', args: ['--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio',
         '--disable-gpu-vsync', '--disable-frame-rate-limit'] });

const DEVICES = [
  ['desktop 1440x900 dpr2', 1440, 900, 2, null],
  ['iPhone 14  390x844 dpr3', 390, 844, 3, 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'],
  ['Pixel      412x915 dpr2.6', 412, 915, 2.625, 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36'],
];

for (const [label, w, h, dpr, ua] of DEVICES) {
  const p = await b.newPage();
  if (ua) await p.setUserAgent(ua);
  await p.setViewport({ width: w, height: h, deviceScaleFactor: dpr, isMobile: !!ua, hasTouch: !!ua });
  let bytes = 0, files = 0;
  p.on('response', async (r) => {
    try { const buf = await r.buffer(); bytes += buf.length; files++; } catch {}
  });
  const t0 = Date.now();
  await p.goto('http://127.0.0.1:4205/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.__gleis && window.__gleis.renderer', { timeout: 40000 });
  const bootMs = Date.now() - t0;
  // with vsync off the rAF loop runs flat out, so the loop's own measured rate is the
  // real headroom; bench() alone only times command submission, not the GPU
  await new Promise(r => setTimeout(r, 3500));
  const wait = { ms: 1000 / await p.evaluate(() => window.__gleis.fps()) };
  await p.evaluate(() => window.__gleis.jump(14));
  await new Promise(r => setTimeout(r, 3500));
  const run = { ms: 1000 / await p.evaluate(() => window.__gleis.fps()) };
  const tier = await p.evaluate(() => window.__gleis.TIER);
  const st = await p.evaluate(() => window.__gleis.stats());
  console.log(`${label.padEnd(26)} boot ${String(bootMs).padStart(5)}ms  waiting ${wait.ms.toFixed(2)}ms (${(1000 / wait.ms).toFixed(0)}fps)  train-in ${run.ms.toFixed(2)}ms (${(1000 / run.ms).toFixed(0)}fps)  calls ${st.calls}  tris ${(st.tris / 1000).toFixed(0)}k  dpr ${tier.dpr}  people ${tier.people}`);
  console.log(`${''.padEnd(26)} transferred ${(bytes / 1024).toFixed(0)} KiB over ${files} responses`);
  await p.close();
}
await b.close(); srv.close();
