// Optional host capabilities. QPhy runs as a plain static site; when it is hosted as a
// claude.ai artifact, a few extras light up (file saving, the plain-language bench).
// Every feature degrades to a working default when the host is absent.

type Use = (name: string) => Promise<any>;
const w = window as unknown as { claude?: { use?: Use } };

const cache = new Map<string, Promise<any>>();
export function hostUse(name: string): Promise<any> {
  if (!cache.has(name)) {
    const p = new Promise<any>((resolve) => {
      const tryUse = () => {
        if (w.claude?.use) {
          w.claude.use(name).then(resolve, () => resolve(null));
          return true;
        }
        return false;
      };
      if (tryUse()) return;
      // The host may inject its bridge shortly after load.
      let n = 0;
      const id = setInterval(() => {
        n++;
        if (tryUse()) clearInterval(id);
        else if (n > 44) { clearInterval(id); resolve(null); }
      }, 250);
    });
    cache.set(name, p);
  }
  return cache.get(name)!;
}

/** Save a text file: host downloads when available, otherwise a normal browser download. */
export async function saveText(filename: string, text: string, mime = 'text/csv') {
  const dl = await Promise.race([hostUse('downloads'), new Promise((r) => setTimeout(() => r(null), 4000))]);
  if (dl && typeof (dl as any).save === 'function') {
    try {
      await (dl as any).save({ filename, data: text });
      return 'saved';
    } catch {
      return 'declined';
    }
  }
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return 'saved';
}

/** CSV with commented metadata lines so the numbers keep their meaning outside QPhy. */
export function buildCSV(meta: Record<string, string>, columns: { name: string; unit?: string }[], rows: ArrayLike<number>[]) {
  const lines: string[] = [];
  for (const [k, v] of Object.entries(meta)) lines.push(`# ${k}: ${v.replace(/\n/g, ' ')}`);
  lines.push(columns.map((c) => (c.unit ? `${c.name} [${c.unit}]` : c.name)).join(','));
  for (const r of rows) lines.push(Array.from(r, (x) => (Number.isFinite(x) ? String(+x.toPrecision(10)) : '')).join(','));
  return lines.join('\n') + '\n';
}
