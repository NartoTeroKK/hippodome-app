/**
 * Generates dist/sw.js from sw/sw-template.js.
 *
 * - APP_VERSION hashes the app-shell file contents.
 * - MODEL_VERSION hashes dist/models/* when present, so model updates and app
 *   updates never invalidate each other.
 * - PRECACHE lists the app shell only; models are cached on first use.
 */
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const DIST = path.resolve('dist');
const TEMPLATE = path.resolve('sw/sw-template.js');

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

const rel = (file) => path.relative(DIST, file).split(path.sep).join('/');
const isModel = (file) => rel(file).startsWith('models/');

const files = (await walk(DIST)).filter((f) => rel(f) !== 'payload.json');
const hashes = new Map();
for (const file of files) {
  hashes.set(rel(file), createHash('sha256').update(await readFile(file)).digest('hex'));
}

const hashList = (names) => {
  const hash = createHash('sha256');
  for (const name of [...names].sort()) hash.update(`${name}:${hashes.get(name)}`);
  return hash.digest('hex').slice(0, 12);
};

const skip = new Set(['sw.js', 'version.json']);
const appFiles = files.filter((f) => !isModel(f) && !skip.has(rel(f)));
const modelFiles = files.filter(isModel);

const appVersion = hashList(appFiles.map(rel));
const modelVersion = modelFiles.length ? hashList(modelFiles.map(rel)) : 'none';

const template = await readFile(TEMPLATE, 'utf8');
// The SW template is part of the app version: a logic change must rotate the
// cache even when the built assets are identical.
const versionedApp = createHash('sha256')
  .update(appVersion)
  .update(template)
  .digest('hex')
  .slice(0, 12);

const precache = ['./', ...appFiles.map((f) => `./${rel(f)}`)];
const sw = template
  .replace('__APP_VERSION__', versionedApp)
  .replace('__MODEL_VERSION__', modelVersion)
  .replace('__PRECACHE__', JSON.stringify(precache, null, 2));

await writeFile(path.join(DIST, 'sw.js'), sw);
await writeFile(
  path.join(DIST, 'version.json'),
  JSON.stringify({ app: appVersion, models: modelVersion }, null, 2) + '\n',
);

console.log(`sw.js written — app ${appVersion}, models ${modelVersion}, ${precache.length} precached entries`);
