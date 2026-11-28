// Starts a Vite dev server, opens tests/browser/index.html in headless Chromium, prints the results.
import { createServer } from 'vite';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW || 'playwright');
const server = await createServer({ server: { port: 5199, strictPort: true }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:5199/tests/browser/index.html', { waitUntil: 'commit', timeout: 120000 });
await page.waitForFunction(() => window.__results, null, { timeout: 600000 });
const out = await page.evaluate(() => window.__results);
await browser.close(); await server.close();
if (out.error) { console.error('GPU unavailable:', out.error); process.exit(2); }
// A harness that registered no checks would report nothing and exit 0, which
// is a pass that measured nothing. The count is pinned: raise it in the same
// commit that adds a solver check.
const EXPECTED_CHECKS = 6;

let fail = 0;
const ji = process.argv.indexOf('--json');
if (ji > 0) (await import('node:fs')).writeFileSync(process.argv[ji + 1], JSON.stringify({ when: new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC', results: out.results }, null, 1));
for (const r of out.results) { console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}: ${r.value.toExponential(3)} (limit ${r.limit})  ${r.note}`); if (!r.pass) fail++; }
console.log(`\n${out.results.length} of ${EXPECTED_CHECKS} GPU solver checks ran, ${out.results.length - fail} passed.`);
if (out.results.length !== EXPECTED_CHECKS) { console.log(`Expected ${EXPECTED_CHECKS} checks. A check was lost, or one was added without updating EXPECTED_CHECKS in this script.`); fail++; }
if (errors.length) { console.log('page errors:\n' + errors.join('\n')); fail++; }
process.exit(fail ? 1 : 0);
