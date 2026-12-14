// Render the shot presets to PNG at fixed framings, and measure what can be measured.
// usage: node tools/shoot.mjs r01 [--only S01]
import puppeteer from 'puppeteer';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from './serve.mjs';

const round = process.argv[2] ?? 'r01';
const onlyIdx = process.argv.indexOf('--only');
const only = onlyIdx > 0 ? process.argv[onlyIdx + 1] : null;
const OUT = path.resolve('cook/stills', round);
fs.mkdirSync(OUT, { recursive: true });

// name, shot, jump-to seconds (null = waiting), viewport
const PLAN = [
  ['S01-wait',    'S01', null, 1920, 1080, 1],
  ['S05-wide',    'S05', null, 1920, 1080, 1],
  ['S02-crowd',   'S02', null, 1920, 1080, 1],
  ['S03-arrive',  'S03', 6.9,  1920, 1080, 1],
  ['S04-board',   'S04', 13.9, 1920, 1080, 1],
  ['S02-aboard',  'S02', 21.9, 1920, 1080, 1],
  ['M01-wait',    'S01', null, 390, 844, 2],
  ['M04-board',   'S04', 13.9, 390, 844, 2],
  ['M03-arrive',  'S03', 6.9,  390, 844, 2],
];

const srv = await serve(4199, path.resolve('docs'));
const browser = await puppeteer.launch({
  headless: 'new',
  args: ['--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio'],
});

const report = [];
for (const [name, shot, jump, w, h, dpr] of PLAN) {
  if (only && !name.startsWith(only)) continue;
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push('[' + m.type() + '] ' + m.text()); });
  page.on('requestfailed', (r) => errs.push('reqfail ' + r.url() + ' ' + (r.failure()?.errorText ?? '')));
  await page.setViewport({ width: w, height: h, deviceScaleFactor: dpr });
  await page.goto('http://127.0.0.1:4199/', { waitUntil: 'domcontentloaded' });
  try {
    await page.waitForFunction('window.__gleis && window.__gleis.renderer', { timeout: 25000 });
  } catch (e) {
    console.error(`[${name}] never booted`);
    console.error(errs.slice(0, 10).join('\n'));
    console.error('gleis state:', await page.evaluate(() => ({ g: !!window.__gleis, keys: window.__gleis ? Object.keys(window.__gleis) : null })).catch(() => 'n/a'));
    await page.close();
    report.push({ name, error: 'no boot', errs: errs.slice(0, 8) });
    continue;
  }
  await page.evaluate((s, j) => {
    window.__gleis.lockShot = true;
    window.__gleis.shot(s);
    if (j !== null) window.__gleis.jump(j);
  }, shot, jump);
  // let it run so steam, crowd and wheels settle into the state
  await new Promise((r) => setTimeout(r, jump === null ? 2600 : 3200));
  await page.evaluate((s) => window.__gleis.shot(s), shot);
  await new Promise((r) => setTimeout(r, 900));
  const stats = await page.evaluate(() => window.__gleis.stats());
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  report.push({ name, shot, jump, w, h, dpr, ...stats, errs: errs.slice(0, 6) });
  console.log(`${name.padEnd(12)} calls=${String(stats.calls).padStart(4)} tris=${String(stats.tris).padStart(8)} fps=${stats.fps.toFixed(1)}${errs.length ? '  ERR:' + errs[0].slice(0, 120) : ''}`);
  await page.close();
}

fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
await browser.close();
srv.close();
console.log('\nwrote', OUT);
