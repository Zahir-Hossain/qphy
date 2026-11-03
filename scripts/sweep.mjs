// Visit every study, collect console errors, take a desktop screenshot of each.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW);
const ids = process.argv[2].split(',');
const out = process.argv[3] || '/tmp/shots';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-accelerated-2d-canvas'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => { window.__phyMaxScale = 0.15; });
let errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 200)));
for (const id of ids) {
  errs = [];
  await page.goto(`http://localhost:5173/#/s/${id}`);
  await page.waitForTimeout(3500);
  try { await page.screenshot({ path: `${out}/s-${id}.png`, timeout: 60000 }); } catch { errs.push('screenshot timeout'); }
  console.log(id, errs.length ? 'ERRORS: ' + errs.join(' | ') : 'ok');
}
await browser.close();
