import type { RosterEntry } from '../roster/roster';
import type { ImportRange } from '../domain/overlap';
import type { Employee, ImportRecord, StorageSnapshot } from './types';
import { validateImport } from './validate';

type Reply = { id: number; ok: boolean; error?: string; [key: string]: unknown };

/** The current worker's `init` reply carries the full snapshot; older ones did not. */
export function isSnapshotReply(reply: Partial<StorageSnapshot>): reply is StorageSnapshot {
  return Array.isArray(reply.employees) && Array.isArray(reply.imports);
}

/**
 * Typed facade over the storage worker. One instance per app; the worker owns
 * the only SQLite connection (iOS allows sync access handles in workers only).
 *
 * Deploy note: `storage-worker.js` is stable-named and cache-first in the
 * service worker, so a new client can meet the previous worker for one launch.
 * Keep the protocol additive and the `init`/ranges fallbacks below.
 */
export class StorageClient {
  private readonly worker: Worker;
  private seq = 0;
  private readonly pending = new Map<
    number,
    { resolve: (value: Reply) => void; reject: (error: Error) => void }
  >();

  constructor(worker?: Worker) {
    this.worker = worker ?? new Worker(
      new URL(`${import.meta.env.BASE_URL}storage-worker.js`, document.baseURI),
      { type: 'module' },
    );
    this.worker.onmessage = (event: MessageEvent<Reply>) => {
      const reply = event.data;
      const waiter = this.pending.get(reply.id);
      if (!waiter) return;
      this.pending.delete(reply.id);
      if (reply.ok) waiter.resolve(reply);
      else waiter.reject(Object.assign(new Error(reply.error ?? 'storage error'), { name: reply.name }));
    };
    this.worker.onerror = (event) => {
      const error = new Error(`storage worker: ${event.message}`);
      for (const waiter of this.pending.values()) waiter.reject(error);
      this.pending.clear();
    };
  }

  private call<T extends Reply>(
    type: string,
    payload?: unknown,
    timeoutMs = 20_000,
    transfer: Transferable[] = [],
  ): Promise<T> {
    const id = ++this.seq;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`storage timeout: ${type}`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (reply) => {
          clearTimeout(timer);
          resolve(reply as T);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
      this.worker.postMessage({ id, type, payload }, transfer);
    });
  }

  /**
   * Opens the database and returns the full first-render state in one trip.
   * A service worker may still serve the previous worker for one launch after
   * a deploy; that worker's `init` only returned employees+selection, so fall
   * back to its `getSnapshot` instead of failing on the missing imports.
   */
  async init(): Promise<StorageSnapshot> {
    const reply = await this.call<Reply & Partial<StorageSnapshot>>('init');
    if (isSnapshotReply(reply)) return reply;
    return this.call<Reply & StorageSnapshot>('getSnapshot');
  }

  async setRoster(entries: RosterEntry[]): Promise<Employee[]> {
    const { employees } = await this.call<Reply & { employees: Employee[] }>('setRoster', { entries });
    return employees;
  }

  async getSnapshot(): Promise<StorageSnapshot> {
    return this.call<Reply & StorageSnapshot>('getSnapshot');
  }

  async getSelection(): Promise<string | null> {
    const { selection } = await this.call<Reply & { selection: string | null }>('getSelection');
    return selection;
  }

  async setSelection(employeeId: string): Promise<string> {
    const { selection } = await this.call<Reply & { selection: string }>('setSelection', { employeeId });
    return selection;
  }

  async saveImport(
    record: ImportRecord,
    removeIds: number[] = [],
  ): Promise<{ importId: number; cells: number }> {
    const errors = validateImport(record);
    if (errors.length) throw new Error(`invalid import: ${errors.join('; ')}`);
    return this.call<Reply & { importId: number; cells: number }>('saveImport', { record, removeIds });
  }

  async loadImports(): Promise<ImportRecord[]> {
    const { imports } = await this.call<Reply & { imports: ImportRecord[] }>('loadImports');
    return imports;
  }

  /** Ranges only: the import path must never clone the cell corpus. */
  async getImportRanges(): Promise<ImportRange[]> {
    try {
      const { ranges } = await this.call<Reply & { ranges: ImportRange[] }>('getImportRanges');
      return ranges;
    } catch (error) {
      // A previous worker (one launch after a deploy) has no ranges message.
      // Derive them from its snapshot so an import still works; the next
      // launch uses the current worker and skips the full load.
      if (!(error instanceof Error) || !/unknown storage message/i.test(error.message)) {
        throw error;
      }
      const imports = await this.loadImports();
      return imports
        .filter((item): item is ImportRecord & { id: number } => item.id !== undefined)
        .map(({ id, firstDate, lastDate }) => ({ id, firstDate, lastDate }));
    }
  }

  async exportDb(): Promise<Uint8Array> {
    const { bytes } = await this.call<Reply & { bytes: Uint8Array }>('exportDb');
    return bytes;
  }

  async importDb(bytes: Uint8Array): Promise<{ imports: number; cells: number }> {
    // Transfer the buffer: a restore file can be tens of MB and the caller
    // never reuses it after the worker takes ownership.
    return this.call<Reply & { imports: number; cells: number }>(
      'importDb',
      { bytes },
      60_000,
      [bytes.buffer as ArrayBuffer],
    );
  }

  async getLastExportAt(): Promise<string | null> {
    const { lastExportAt } = await this.call<Reply & { lastExportAt: string | null }>('getLastExportAt');
    return lastExportAt;
  }

  async touchExportedAt(at: string): Promise<string> {
    const { lastExportAt } = await this.call<Reply & { lastExportAt: string }>('touchExportedAt', { at });
    return lastExportAt;
  }

  async reset(): Promise<void> {
    await this.call('reset');
  }
}

let singleton: StorageClient | null = null;

export function storage(): StorageClient {
  singleton ??= new StorageClient();
  return singleton;
}
