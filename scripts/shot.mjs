// Usage: node scripts/shot.mjs <url-hash> <out.png> [width] [height] [waitMs]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW || 'playwright');
const [hash = '#/', out = 'shot.png', w = '1440', h = '900', wait = '2500'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-accelerated-2d-canvas'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
await page.addInitScript(() => { window.__phyMaxScale = 0.15; });
if (process.env.NOGLOW) await page.addInitScript(() => { window.__phyNoGlow = true; });
await page.goto(`http://localhost:5173/${hash}`);
await page.waitForTimeout(+wait);
await page.screenshot({ path: out, timeout: 120000 });
console.log(errors.length ? errors.slice(0, 12).join('\n') : 'no console errors');
await browser.close();
