// Captures a frame of each study's stage in Watch mode for the home page. The frames are real
// renders of the running simulations (headless Chromium, software WebGL), saved as PNG and then
// converted to WebP by scripts/posters.py.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW || 'playwright');
const ids = process.argv[2].split(',');
const out = process.argv[3] || '/tmp/posters';
const WAIT = { 'fluid': 40000, 'turing': 30000, 'quantum-slits': 170000, 'drum': 9000, 'ising': 15000, 'gas': 25000, 'kuramoto': 20000, 'black-hole': 45000, 'maxwell': 25000, 'ct-scan': 15000, 'decay': 12000, 'cosmology': 30000, 'double-pendulum': 14000, 'lorenz': 18000, 'orbits': 12000, 'heat': 12000 };
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-accelerated-2d-canvas'] });
for (const id of ids) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  await page.addInitScript(() => { window.__phyMaxScale = 1; });
  await page.goto(`http://localhost:5173/#/s/${id}`);
  await page.addStyleTag({ content: '.watch-card{display:none!important} .study.watch{grid-template-columns:minmax(0,1fr)!important} .study.watch .stage-col{grid-column:1!important}' });
  await page.waitForTimeout(WAIT[id] ?? 8000);
  const el = await page.$('.stage');
  try { await el.screenshot({ path: `${out}/${id}.png`, timeout: 120000 }); console.log(id, 'ok'); } catch (e) { console.log(id, 'FAILED', e.message.slice(0, 80)); }
  await page.close();
}
await browser.close();
