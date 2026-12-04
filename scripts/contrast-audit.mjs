// WCAG AA contrast audit over the built site.
//
// This exists because the home page once shipped its whole atlas in light
// theme colours on a near black ground: branch names sat at 1.14:1 against
// their background, and nothing in the test suite noticed. A build that looks
// right in one theme can be unreadable in the other, so the check runs over
// real rendered pages rather than over the stylesheet.
//
// Colours are resolved by painting them onto a canvas and reading the pixel
// back. getComputedStyle now returns oklab() and color-mix() forms, and any
// attempt to parse those with a regular expression gets the answer wrong in
// both directions. Backgrounds are composited from the root down so that a
// translucent panel over a dark ground reports the colour a reader actually
// sees.
//
//   node scripts/contrast-audit.mjs            # audits dist/
//   node scripts/contrast-audit.mjs --open     # keeps the browser visible
//
// Exits non-zero if any text node falls below its WCAG AA threshold:
// 4.5:1 for body text, 3:1 for large text (>= 24px, or >= 18.66px bold).
//
// The audit also checks itself, because it is possible for every route to pass
// while measuring nothing. A study id that does not exist falls through to the
// home page instead of erroring (QPhy's routing has no 404), so a renamed study
// silently turns its route into a second audit of the home page: with
// '/#/s/blackhole' and '/#/s/resonanceTYPO' in the list below, this script
// reported 12 of 12 PASS and exited 0 while four of the twelve checks never
// looked at a study. So each route now has to prove it rendered what was asked
// and that it found text to measure, and the run has to account for every
// route it intended to visit.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW || 'playwright');

const DIST = new URL('../dist/', import.meta.url).pathname;
const PORT = 8231;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };

const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const rel = normalize(path).replace(/^(\.\.[/\\])+/, '').replace(/^\//, '');
    const file = rel === '' || rel.endsWith('/') ? join(DIST, rel, 'index.html') : join(DIST, rel);
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
});
await new Promise((r) => server.listen(PORT, r));

const AUDIT = `() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const L = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const bgOf = (el) => {
    const chain = []; let n = el;
    while (n) { chain.unshift(getComputedStyle(n).backgroundColor); n = n.parentElement; }
    ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 1, 1);
    for (const c of chain) { if (!c || c === 'rgba(0, 0, 0, 0)') continue; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); }
    const d = ctx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]];
  };
  const over = (css, under) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = 'rgb(' + under.join(',') + ')'; ctx.fillRect(0, 0, 1, 1);
    ctx.fillStyle = '#000'; ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]];
  };
  const bad = [];
  let examined = 0;
  for (const el of document.querySelectorAll('a,p,li,h1,h2,h3,h4,span,b,small,button,td,th,label')) {
    const text = (el.innerText || '').trim();
    if (!text || el.children.length > 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.opacity === '0') continue;
    const bg = bgOf(el), fg = over(st.color, bg);
    const l1 = L(fg), l2 = L(bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const size = parseFloat(st.fontSize), bold = parseInt(st.fontWeight, 10) >= 700;
    const need = size >= 24 || (bold && size >= 18.66) ? 3.0 : 4.5;
    examined++;
    if (ratio < need) bad.push({ text: text.slice(0, 48), ratio: +ratio.toFixed(2), need, size: +size.toFixed(1), cls: String(el.className || '').slice(0, 40), fg: 'rgb(' + fg + ')', bg: 'rgb(' + bg + ')' });
  }
  return { bad, examined, title: document.title, h1: (document.querySelector('h1') || {}).innerText || '' };
}`;

// One page per kind of surface: the night home, a paper reading page, and a
// study in each theme. Add a route here when a new kind of page appears.
const PAGES = [
  ['home (night)', '/'],
  ['branch (paper)', '/#/b/optics'],
  ['about (paper)', '/#/about'],
  ['study, night theme', '/#/s/black-hole'],
  ['study, paper theme', '/#/s/resonance'], // resonance declares theme: 'paper'; ct-scan is a night study
  ['study, paper theme (2)', '/#/s/bands'],
];
const WIDTHS = [1440, 390];

// PW_CHANNEL=chrome reuses an installed Chrome instead of Playwright's bundled build.
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined, headless: !process.argv.includes('--open'), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

// A real QPhy page has dozens of measurable text nodes; the sparsest, a study
// at 390px, has about 19. Anything near zero means the page did not render.
const MIN_EXAMINED = 8;
const EXPECTED_CHECKS = PAGES.length * WIDTHS.length;

let failures = 0;      // text nodes below AA
let brokenChecks = 0;  // checks that could not be trusted to have measured the right page
let completed = 0;
let homeH1 = null;

for (const [label, route] of PAGES) {
  for (const width of WIDTHS) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto(`http://127.0.0.1:${PORT}${route}`, { waitUntil: 'load', timeout: 90000 });
    await page.waitForTimeout(3000);
    await page.evaluate('window.scrollTo(0, document.body.scrollHeight)');
    await page.waitForTimeout(1200);
    const { bad, examined, title, h1 } = await page.evaluate(`(${AUDIT})()`); // node binding does not auto-call a function string
    if (route === '/' && homeH1 === null) homeH1 = h1;

    // Did this check look at the page it was asked to look at?
    const broken = [];
    if (examined < MIN_EXAMINED) broken.push(`only ${examined} text nodes measured (expected at least ${MIN_EXAMINED}); the page probably did not render`);
    if (!h1.trim()) broken.push('no h1 on the page');
    if (route.startsWith('/#/s/') && !title.includes(' · QPhy')) broken.push(`a study page sets its own title, but the title is ${JSON.stringify(title)}; this study id probably does not exist and the route fell through to the home page`);
    if (route !== '/' && homeH1 !== null && h1 === homeH1) broken.push(`this route rendered the home page (same h1 as '/'), so it is not auditing ${label}`);

    const seen = new Set();
    const uniq = bad.filter((b) => { const k = b.cls + '|' + b.ratio; if (seen.has(k)) return false; seen.add(k); return true; });
    const verdict = broken.length ? 'BROKEN' : bad.length ? 'FAIL' : 'PASS';
    console.log(`${verdict}  ${label} @ ${width}px: ${bad.length} of ${examined} text nodes below AA`);
    for (const b of uniq.slice(0, 10)) console.log(`        ${b.ratio}:1 (needs ${b.need})  ${b.size}px  .${b.cls}  ${b.fg} on ${b.bg}  ${JSON.stringify(b.text)}`);
    for (const why of broken) console.log(`        instrument: ${why}`);
    failures += bad.length;
    if (broken.length) brokenChecks++;
    completed++;
    await page.close();
  }
}
await browser.close();
server.close();

console.log(`\n${completed} of ${EXPECTED_CHECKS} checks ran across ${PAGES.length} routes and ${WIDTHS.length} widths.`);
if (completed !== EXPECTED_CHECKS) console.log(`${EXPECTED_CHECKS - completed} check(s) did not run.`);
if (brokenChecks) console.log(`${brokenChecks} check(s) could not be trusted to have audited the intended page.`);
console.log(failures ? `${failures} text nodes below WCAG AA.` : brokenChecks || completed !== EXPECTED_CHECKS ? 'No contrast failures, but the run above is not a clean result.' : 'No contrast failures.');
process.exit(failures || brokenChecks || completed !== EXPECTED_CHECKS ? 1 : 0);
