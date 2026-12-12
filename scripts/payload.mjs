/**
 * Writes dist/payload.json with every counted artefact and its byte size.
 *
 * NFR-003: initial payload ≤30 MB cold-cache (models 15.63 MB, onnxruntime-web
 * 11.70 MB, app ≤2.67 MB). This script measures what is actually in dist and
 * fails the build if the total exceeds the budget.
 */
import { readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const DIST = path.resolve('dist');
const BUDGET = 30 * 1024 * 1024;

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

const files = (await walk(DIST)).filter((f) => path.basename(f) !== 'payload.json');
const entries = [];
for (const file of files.sort()) {
  const rel = path.relative(DIST, file).split(path.sep).join('/');
  entries.push({ path: rel, bytes: (await stat(file)).size });
}

const totalBytes = entries.reduce((sum, e) => sum + e.bytes, 0);
const payload = {
  generatedAt: new Date().toISOString(),
  budgetBytes: BUDGET,
  totalBytes,
  totalMB: Number((totalBytes / 1048576).toFixed(3)),
  withinBudget: totalBytes <= BUDGET,
  entries,
};

await writeFile(path.join(DIST, 'payload.json'), JSON.stringify(payload, null, 2) + '\n');
console.log(`payload: ${payload.totalMB} MB across ${entries.length} files (budget 30 MB)`);

if (!payload.withinBudget) {
  console.error('payload budget exceeded');
  process.exit(1);
}
