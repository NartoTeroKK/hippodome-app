import { describe, expect, it } from 'vitest';
import { isSnapshotReply, StorageClient } from './client';

type Sent = { id: number; type: string; payload?: unknown };
type Reply = (body: Record<string, unknown>) => void;
type Fail = (error: string) => void;

class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  readonly sent: Sent[] = [];
  readonly transfers: Transferable[][] = [];

  constructor(private readonly respond: (message: Sent, reply: Reply, fail: Fail) => void) {}

  postMessage(message: Sent, transfer: Transferable[] = []): void {
    this.sent.push(message);
    this.transfers.push(transfer);
    queueMicrotask(() => {
      this.respond(
        message,
        (body) =>
          this.onmessage?.({
            data: { ...body, id: message.id, ok: true },
          } as MessageEvent),
        (error) =>
          this.onmessage?.({
            data: { id: message.id, ok: false, error },
          } as MessageEvent),
      );
    });
  }
}

const asWorker = (worker: FakeWorker) => worker as unknown as Worker;

describe('isSnapshotReply (deploy compatibility)', () => {
  it('accepts the full snapshot from the current worker', () => {
    expect(
      isSnapshotReply({ employees: [], selection: null, imports: [], lastExportAt: null }),
    ).toBe(true);
  });

  it('rejects the previous worker init reply (employees + selection only)', () => {
    expect(isSnapshotReply({ employees: [], selection: null })).toBe(false);
    expect(isSnapshotReply({ employees: [] })).toBe(false);
    expect(isSnapshotReply({})).toBe(false);
  });
});

describe('StorageClient deploy compatibility', () => {
  it('uses a single init trip with the current worker', async () => {
    const worker = new FakeWorker((message, reply) => {
      if (message.type === 'init') {
        reply({ employees: [], selection: null, imports: [], lastExportAt: null });
      }
    });
    const client = new StorageClient(asWorker(worker));
    const snapshot = await client.init();
    expect(worker.sent.map((message) => message.type)).toEqual(['init']);
    expect(snapshot.imports).toEqual([]);
  });

  it('completes a snapshot from a cached old worker that only returned employees+selection', async () => {
    const worker = new FakeWorker((message, reply) => {
      if (message.type === 'init') reply({ employees: [], selection: null });
      else if (message.type === 'getSnapshot') {
        reply({ employees: [], selection: 'e1', imports: [], lastExportAt: null });
      }
    });
    const client = new StorageClient(asWorker(worker));
    const snapshot = await client.init();
    expect(worker.sent.map((message) => message.type)).toEqual(['init', 'getSnapshot']);
    expect(snapshot.selection).toBe('e1');
    expect(snapshot.imports).toEqual([]);
  });

  it('derives ranges from loadImports when the cached worker has no ranges message', async () => {
    const worker = new FakeWorker((message, reply, fail) => {
      if (message.type === 'getImportRanges') fail('unknown storage message: getImportRanges');
      else if (message.type === 'loadImports') {
        reply({
          imports: [
            {
              id: 7,
              firstDate: '2026-10-26',
              lastDate: '2026-11-01',
              createdAt: '2026-10-26T09:00:00.000Z',
              cells: [{ employeeId: 'e1', date: '2026-10-26', kind: 'word', value: 'Riposo', start: '', end: '' }],
            },
          ],
        });
      }
    });
    const client = new StorageClient(asWorker(worker));
    await expect(client.getImportRanges()).resolves.toEqual([
      { id: 7, firstDate: '2026-10-26', lastDate: '2026-11-01' },
    ]);
  });

  it('keeps the ranges API when the current worker supports it', async () => {
    const worker = new FakeWorker((message, reply) => {
      if (message.type === 'getImportRanges') {
        reply({ ranges: [{ id: 3, firstDate: '2026-11-02', lastDate: '2026-11-08' }] });
      }
    });
    const client = new StorageClient(asWorker(worker));
    await expect(client.getImportRanges()).resolves.toEqual([
      { id: 3, firstDate: '2026-11-02', lastDate: '2026-11-08' },
    ]);
    expect(worker.sent.map((message) => message.type)).toEqual(['getImportRanges']);
  });

  it('rethrows a real ranges failure without falling back', async () => {
    const worker = new FakeWorker((message, _reply, fail) => {
      if (message.type === 'getImportRanges') fail('storage timeout: getImportRanges');
    });
    const client = new StorageClient(asWorker(worker));
    await expect(client.getImportRanges()).rejects.toThrow('storage timeout');
    expect(worker.sent.map((message) => message.type)).toEqual(['getImportRanges']);
  });

  it('transfers the restore buffer instead of cloning it', async () => {
    const worker = new FakeWorker((message, reply) => {
      if (message.type === 'importDb') reply({ imports: 1, cells: 56 });
    });
    const client = new StorageClient(asWorker(worker));
    const bytes = new Uint8Array([1, 2, 3]);
    await expect(client.importDb(bytes)).resolves.toMatchObject({ imports: 1, cells: 56 });
    expect(worker.transfers[0]).toEqual([bytes.buffer]);
  });

  it('rejects an invalid import before touching the worker', async () => {
    const worker = new FakeWorker(() => {});
    const client = new StorageClient(asWorker(worker));
    await expect(
      client.saveImport({
        firstDate: '2026-10-26',
        lastDate: '2026-10-25',
        createdAt: '2026-10-26T09:00:00.000Z',
        cells: [],
      }),
    ).rejects.toThrow(/invalid import/);
    expect(worker.sent).toHaveLength(0);
  });
});
