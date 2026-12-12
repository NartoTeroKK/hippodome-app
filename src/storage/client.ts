import type { RosterEntry } from '../roster/roster';
import type { Employee, ImportRecord, StorageSnapshot } from './types';
import { validateImport } from './validate';

type Reply = { id: number; ok: boolean; error?: string; [key: string]: unknown };

/**
 * Typed facade over the storage worker. One instance per app; the worker owns
 * the only SQLite connection (iOS allows sync access handles in workers only).
 */
export class StorageClient {
  private readonly worker: Worker;
  private seq = 0;
  private readonly pending = new Map<
    number,
    { resolve: (value: Reply) => void; reject: (error: Error) => void }
  >();

  constructor() {
    const url = new URL(`${import.meta.env.BASE_URL}storage-worker.js`, document.baseURI);
    this.worker = new Worker(url, { type: 'module' });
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

  private call<T extends Reply>(type: string, payload?: unknown, timeoutMs = 20_000): Promise<T> {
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
      this.worker.postMessage({ id, type, payload });
    });
  }

  async init(): Promise<{ employees: Employee[]; selection: string | null }> {
    return this.call<Reply & { employees: Employee[]; selection: string | null }>('init');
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

  async exportDb(): Promise<Uint8Array> {
    const { bytes } = await this.call<Reply & { bytes: Uint8Array }>('exportDb');
    return bytes;
  }

  async importDb(bytes: Uint8Array): Promise<{ imports: number; cells: number }> {
    return this.call<Reply & { imports: number; cells: number }>('importDb', { bytes });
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
