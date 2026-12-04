// Generates docs/MODELS.md from the model cards and docs/VALIDATION.md from test result files.
// Run: npx vitest run --reporter=json --outputFile=docs/.vitest.json; node scripts/browser-tests.mjs --json docs/.browser.json; npx vite-node scripts/gen-docs.ts
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { STUDIES } from '../src/studies/registry';
import { BRANCH_BY_ID, BRANCHES } from '../src/atlas/branches';
import { THREADS } from '../src/atlas/threads';

const md: string[] = ['# QPhy: models, methods and limits', '', `Generated from the model cards in the source (\`src/studies/*/meta.ts\`). ${STUDIES.length} studies.`, '', 'Every study states its model, how it is solved, how it is checked, and where it stops being right. Inline maths uses LaTeX.', ''];
md.push('## Contents', '', ...STUDIES.map((s) => `- [${s.title}](#${s.id}) (${BRANCH_BY_ID[s.branches[0]].name}; ${s.compute})`), '');
for (const s of STUDIES) {
  const m = s.model;
  md.push(`<a id="${s.id}"></a>`, `## ${s.title}`, '', `*${s.question}*`, '', `Branches: ${s.branches.map((b) => BRANCH_BY_ID[b].name).join(', ')}. Computation: ${s.compute}.`, '', m.summary, '', '### Equations', '');
  for (const e of m.equations) md.push(`- ${e.label ? e.label + ': ' : ''}$${e.tex}$`);
  if (m.symbols?.length) md.push('', '### Symbols', '', ...m.symbols.map(([a, b]) => `- ${a}: ${b}`));
  md.push('', '### Assumptions', '', ...m.assumptions.map((x) => `- ${x}`), '', '### Method', '', ...m.method.map((x) => `- ${x}`), '', '### How it is checked', '', ...m.validation.map((x) => `- ${x}`), '', '### Limits', '', ...m.limits.map((x) => `- ${x}`), '', '### References', '', ...m.references.map((r) => `- ${r.text}${r.url ? ` <${r.url}>` : ''}`), '');
}
writeFileSync('docs/MODELS.md', md.join('\n'));

const v: string[] = ['# QPhy: validation results', ''];
if (existsSync('docs/.vitest.json')) {
  const j = JSON.parse(readFileSync('docs/.vitest.json', 'utf8'));
  const when = new Date(j.startTime).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  v.push(`Unit tests (Vitest, Node ${process.version}), run ${when}: **${j.numPassedTests} passed, ${j.numFailedTests} failed, ${j.numPendingTests + j.numTodoTests} skipped**, of ${j.numTotalTests}.`, '');
  for (const f of j.testResults) {
    v.push(`### ${f.name.split('/').pop()}`, '', '| Result | Test | Time |', '|---|---|---|');
    for (const a of f.assertionResults) v.push(`| ${a.status === 'passed' ? 'pass' : a.status.toUpperCase()} | ${[...a.ancestorTitles, a.title].join(' › ').replace(/\|/g, '\\|')} | ${Math.round(a.duration ?? 0)} ms |`);
    v.push('');
  }
}
if (existsSync('docs/.browser.json')) {
  const b = JSON.parse(readFileSync('docs/.browser.json', 'utf8'));
  v.push('## Browser checks (headless Chromium, SwiftShader WebGL 2)', '', `Run ${b.when}. Each GPU solver against an independent 64-bit CPU implementation of the same scheme, and the fluid projection diagnostics.`, '', '| Result | Check | Measured | Limit | Note |', '|---|---|---|---|---|');
  for (const r of b.results) v.push(`| ${r.pass ? 'pass' : 'FAIL'} | ${r.name} | ${r.value.toExponential(2)} | ${r.limit} | ${r.note} |`);
  v.push('');
}
v.push('## Not yet checked', '', '- Real GPUs: the browser checks ran on a software WebGL implementation. Hardware drivers can differ in float rounding; the tolerances leave room for that but it has not been measured.', '- Visual layout is checked by screenshots at 1440 × 900, 1024 × 700 and 390 × 844, not by automated tests.', '- Literature references were written from the authors’ knowledge and spot-checked; DOIs have not all been resolved automatically.', '');
writeFileSync('docs/VALIDATION.md', v.join('\n'));
console.log(`MODELS.md: ${STUDIES.length} studies; branches ${BRANCHES.length}; threads ${THREADS.length}`);
