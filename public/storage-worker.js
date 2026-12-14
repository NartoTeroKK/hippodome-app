/**
 * Storage worker (T-04): wa-sqlite v1.2.0 + OPFSCoopSyncVFS in a module worker.
 *
 * iOS Safari exposes createSyncAccessHandle only inside workers, so SQLite must
 * live here. The client talks to it with { id, type, payload } messages.
 *
 * Vendored files are served under ./vendor/wa-sqlite/ and imported relative to
 * this worker, which keeps the build bundler-free for the vendor and correct
 * under GitHub Pages' project subpath.
 *
 * Deploy note: this is a stable-named asset. For one launch after a deploy the
 * old service worker can still serve the previous copy, so new messages must
 * stay additive and `init` must remain readable by the previous client.
 */
const DB_FILE = 'hippodome.db';
const BACKUP_FILE = `${DB_FILE}.bak`;
const VENDOR = new URL('./vendor/wa-sqlite/', self.location.href);

let deps = null;
let ctx = null;
let opening = null;

async function loadDeps() {
  if (deps) return deps;
  const [{ default: SQLiteESMFactory }, SQLite, { OPFSCoopSyncVFS }] = await Promise.all([
    import(new URL('dist/wa-sqlite.mjs', VENDOR)),
    import(new URL('src/sqlite-api.js', VENDOR)),
    import(new URL('src/examples/OPFSCoopSyncVFS.js', VENDOR)),
  ]);
  deps = { SQLiteESMFactory, SQLite, OPFSCoopSyncVFS };
  return deps;
}

const SCHEMA = `
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS employees (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    match_token TEXT NOT NULL DEFAULT '',
    weekly_hours INTEGER NOT NULL,
    sort_order INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS selection (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    employee_id TEXT NOT NULL REFERENCES employees(id)
  );

  CREATE TABLE IF NOT EXISTS imports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    first_date TEXT NOT NULL,
    last_date TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS cells (
    import_id INTEGER NOT NULL REFERENCES imports(id) ON DELETE CASCADE,
    employee_id TEXT NOT NULL REFERENCES employees(id),
    date TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('shift', 'word', 'unread', 'empty')),
    value TEXT NOT NULL DEFAULT '',
    start TEXT NOT NULL DEFAULT '',
    end TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (import_id, employee_id, date),
    CHECK (kind <> 'shift' OR (start <> '' AND end <> ''))
  );

  CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`;

async function open() {
  if (ctx) return ctx;
  // Single-flight: two concurrent calls must never create two VFS instances on
  // the same OPFS file — the second would wait forever on the first's Web Lock.
  if (!opening) {
    opening = doOpen().finally(() => {
      opening = null;
    });
  }
  return opening;
}

async function doOpen() {
  const { SQLiteESMFactory, SQLite, OPFSCoopSyncVFS } = await loadDeps();
  const module = await SQLiteESMFactory();
  const sqlite3 = SQLite.Factory(module);
  const vfs = await OPFSCoopSyncVFS.create('opfs', module);
  sqlite3.vfs_register(vfs, true);
  const db = await sqlite3.open_v2(
    DB_FILE,
    SQLite.SQLITE_OPEN_READWRITE | SQLite.SQLITE_OPEN_CREATE,
    'opfs',
  );
  ctx = { SQLite, sqlite3, db };
  try {
    await sqlite3.exec(db, SCHEMA);
    // Older databases predate the roster column.
    try {
      await sqlite3.exec(db, "ALTER TABLE employees ADD COLUMN match_token TEXT NOT NULL DEFAULT ''");
    } catch {
      /* column already present */
    }
  } catch (error) {
    await close();
    throw error;
  }
  return ctx;
}

async function run(sql, params = []) {
  const { sqlite3, db } = ctx;
  for await (const stmt of sqlite3.statements(db, sql)) {
    params.forEach((value, index) => sqlite3.bind(stmt, index + 1, value));
    await sqlite3.step(stmt);
  }
}

async function all(sql, params = []) {
  const { SQLite, sqlite3, db } = ctx;
  const rows = [];
  for await (const stmt of sqlite3.statements(db, sql)) {
    params.forEach((value, index) => sqlite3.bind(stmt, index + 1, value));
    while ((await sqlite3.step(stmt)) === SQLite.SQLITE_ROW) rows.push(sqlite3.row(stmt));
  }
  return rows;
}

async function tx(fn) {
  await run('BEGIN');
  try {
    await fn();
    await run('COMMIT');
  } catch (error) {
    try {
      await run('ROLLBACK');
    } catch {
      /* rollback is best effort */
    }
    throw error;
  }
}

async function close() {
  if (!ctx) return;
  const { sqlite3, db } = ctx;
  ctx = null;
  try {
    await sqlite3.close(db);
  } catch {
    /* already closed */
  }
}

async function readBytes(root, name) {
  const handle = await root.getFileHandle(name, { create: false });
  return new Uint8Array(await (await handle.getFile()).arrayBuffer());
}

async function writeBytes(root, name, bytes) {
  const handle = await root.getFileHandle(name, { create: true });
  const access = await handle.createSyncAccessHandle();
  try {
    access.truncate(0);
    access.write(bytes, { at: 0 });
    access.flush();
  } finally {
    access.close();
  }
}

async function removeNames(root, names) {
  for (const name of names) {
    try {
      await root.removeEntry(name);
    } catch (error) {
      if (error?.name !== 'NotFoundError') throw error;
    }
  }
}

async function readEmployees() {
  const rows = await all(
    'SELECT id, name, match_token, weekly_hours FROM employees ORDER BY sort_order',
  );
  return rows.map(([id, name, match, weeklyHours]) => ({ id, name, match, weeklyHours }));
}

/** Overlap checks only need the range: never load the cell corpus for them. */
async function readImportRanges() {
  const rows = await all('SELECT id, first_date, last_date FROM imports ORDER BY first_date, id');
  return rows.map(([id, firstDate, lastDate]) => ({ id, firstDate, lastDate }));
}

async function readImports() {
  const imports = await all('SELECT id, first_date, last_date, created_at FROM imports ORDER BY first_date, id');
  const cells = await all(
    'SELECT import_id, employee_id, date, kind, value, start, end FROM cells ORDER BY date, employee_id',
  );
  const byImport = new Map();
  for (const [importId, employeeId, date, kind, value, start, end] of cells) {
    const list = byImport.get(importId) ?? [];
    list.push({ employeeId, date, kind, value, start, end });
    byImport.set(importId, list);
  }
  return imports.map(([id, firstDate, lastDate, createdAt]) => ({
    id,
    firstDate,
    lastDate,
    createdAt,
    cells: byImport.get(id) ?? [],
  }));
}

/** Multi-row insert keeps one prepare/step per chunk instead of per cell. */
const CELL_CHUNK = 100;

async function insertCells(importId, cells) {
  for (let start = 0; start < cells.length; start += CELL_CHUNK) {
    const chunk = cells.slice(start, start + CELL_CHUNK);
    const values = chunk.map(() => '(?,?,?,?,?,?,?)').join(',');
    const params = [];
    for (const cell of chunk) {
      params.push(
        importId,
        cell.employeeId,
        cell.date,
        cell.kind,
        cell.value ?? '',
        cell.start ?? '',
        cell.end ?? '',
      );
    }
    await run(
      `INSERT INTO cells(import_id, employee_id, date, kind, value, start, end) VALUES ${values}`,
      params,
    );
  }
}

async function deleteImports(ids) {
  if (!ids.length) return;
  const placeholders = ids.map(() => '?').join(',');
  await run(`DELETE FROM imports WHERE id IN (${placeholders})`, ids);
}

async function saveImport(record, removeIds = []) {
  let importId = null;
  await tx(async () => {
    await deleteImports(removeIds);
    await run('INSERT INTO imports(first_date, last_date, created_at) VALUES (?, ?, ?)', [
      record.firstDate,
      record.lastDate,
      record.createdAt,
    ]);
    const [row] = await all('SELECT last_insert_rowid()');
    importId = row[0];
    await insertCells(importId, record.cells);
  });
  return { importId, cells: record.cells.length };
}

async function exportDb() {
  await close();
  const root = await navigator.storage.getDirectory();
  return readBytes(root, DB_FILE);
}

async function importDb(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  await close();
  const root = await navigator.storage.getDirectory();

  let backup = null;
  try {
    backup = await readBytes(root, DB_FILE);
  } catch (error) {
    if (error?.name !== 'NotFoundError') throw error;
  }

  try {
    if (backup) await writeBytes(root, BACKUP_FILE, backup);
    await removeNames(root, [DB_FILE, `${DB_FILE}-journal`, `${DB_FILE}-wal`, `${DB_FILE}-shm`]);
    await writeBytes(root, DB_FILE, bytes);

    const reopened = await open();
    const [{ integrity }] = (await all('PRAGMA integrity_check')).map(([value]) => ({ integrity: value }));
    if (integrity !== 'ok') throw new Error(`imported database integrity: ${integrity}`);
    const fk = await all('PRAGMA foreign_key_check');
    if (fk.length) throw new Error('backup con riferimenti non validi');
    const employees = await all('SELECT COUNT(*) FROM employees');
    if (!employees[0]?.[0]) throw new Error('backup senza elenco dipendenti');

    const imports = await all('SELECT COUNT(*) FROM imports');
    const cells = await all('SELECT COUNT(*) FROM cells');
    try {
      await root.removeEntry(BACKUP_FILE);
    } catch {
      /* best effort: a leftover backup is removed by reset() */
    }
    return { imports: imports[0][0], cells: cells[0][0], reopened: !!reopened };
  } catch (error) {
    await close();
    try {
      if (backup) {
        await writeBytes(root, DB_FILE, backup);
        try {
          await root.removeEntry(BACKUP_FILE);
        } catch {
          /* best effort */
        }
      } else {
        await removeNames(root, [DB_FILE, `${DB_FILE}-journal`, `${DB_FILE}-wal`, `${DB_FILE}-shm`]);
      }
    } catch {
      /* best effort; surface the original failure */
    }
    throw error;
  }
}

async function reset() {
  await close();
  const root = await navigator.storage.getDirectory();
  await removeNames(root, [
    DB_FILE,
    `${DB_FILE}-journal`,
    `${DB_FILE}-wal`,
    `${DB_FILE}-shm`,
    BACKUP_FILE,
  ]);
  for await (const [name, handle] of root) {
    if (handle.kind === 'directory' && name.startsWith('.ahp-')) {
      try {
        await root.removeEntry(name, { recursive: true });
      } catch {
        /* still locked by another instance */
      }
    }
  }
}

async function readSnapshot() {
  const [employees, imports, selection, lastExport] = await Promise.all([
    readEmployees(),
    readImports(),
    all('SELECT employee_id FROM selection WHERE id = 1'),
    all("SELECT value FROM meta WHERE key = 'last_export_at'"),
  ]);
  return {
    employees,
    imports,
    selection: selection[0]?.[0] ?? null,
    lastExportAt: lastExport[0]?.[0] ?? null,
  };
}

async function handle(type, payload) {
  switch (type) {
    case 'ping':
      return { pong: true };
    case 'init': {
      await open();
      return readSnapshot();
    }
    case 'getEmployees':
      await open();
      return { employees: await readEmployees() };
    case 'setRoster': {
      await open();
      const [{ count }] = (await all('SELECT COUNT(*) FROM imports')).map(([value]) => ({ count: value }));
      if (count > 0) throw new Error('roster locked: imports exist');
      await tx(async () => {
        await run('DELETE FROM selection');
        await run('DELETE FROM employees');
        for (const [index, employee] of payload.entries.entries()) {
          await run(
            'INSERT INTO employees(id, name, match_token, weekly_hours, sort_order) VALUES (?, ?, ?, ?, ?)',
            [employee.id, employee.name, employee.match, employee.weeklyHours, index],
          );
        }
      });
      return { employees: await readEmployees() };
    }
    case 'getSelection': {
      await open();
      const rows = await all('SELECT employee_id FROM selection WHERE id = 1');
      return { selection: rows[0]?.[0] ?? null };
    }
    case 'setSelection': {
      await open();
      await run('INSERT INTO selection(id, employee_id) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET employee_id = excluded.employee_id', [
        payload.employeeId,
      ]);
      return { selection: payload.employeeId };
    }
    case 'saveImport': {
      await open();
      return saveImport(payload.record, payload.removeIds ?? []);
    }
    case 'loadImports': {
      await open();
      return { imports: await readImports() };
    }
    case 'getImportRanges': {
      await open();
      return { ranges: await readImportRanges() };
    }
    case 'getSnapshot': {
      await open();
      return readSnapshot();
    }
    case 'getLastExportAt': {
      await open();
      const rows = await all("SELECT value FROM meta WHERE key = 'last_export_at'");
      return { lastExportAt: rows[0]?.[0] ?? null };
    }
    case 'touchExportedAt': {
      await open();
      await run(
        "INSERT INTO meta(key, value) VALUES ('last_export_at', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        [payload.at],
      );
      return { lastExportAt: payload.at };
    }
    case 'exportDb': {
      const bytes = await exportDb();
      return { bytes };
    }
    case 'importDb': {
      return importDb(payload.bytes);
    }
    case 'reset': {
      await reset();
      return { reset: true };
    }
    default:
      throw new Error(`unknown storage message: ${type}`);
  }
}

// One message at a time: saveImport, exportDb and getSnapshot must never
// interleave on the same SQLite connection (Batch B).
let chain = Promise.resolve();

self.onmessage = (event) => {
  const { id, type, payload } = event.data ?? {};
  chain = chain
    .then(async () => {
      try {
        const result = await handle(type, payload);
        const transfer = result?.bytes ? [result.bytes.buffer] : [];
        // `id` last: a result field named `id` must never overwrite the reply id.
        self.postMessage({ ...result, id, ok: true }, transfer);
      } catch (error) {
        self.postMessage({
          id,
          ok: false,
          error: String(error?.message ?? error),
          name: String(error?.name ?? ''),
        });
      }
    })
    .catch((error) => {
      try {
        self.postMessage({ id, ok: false, error: String(error?.message ?? error), name: '' });
      } catch {
        /* the worker is going away */
      }
    });
};
