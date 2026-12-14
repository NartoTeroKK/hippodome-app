import { describe, expect, it } from 'vitest';
import { isSqliteFile } from './restore';

const header = new TextEncoder().encode('SQLite format 3\u0000');

describe('isSqliteFile', () => {
  it('accepts the SQLite header', () => {
    expect(isSqliteFile(new Uint8Array([...header, 1, 2, 3]))).toBe(true);
  });

  it('rejects short or non-SQLite files', () => {
    expect(isSqliteFile(new Uint8Array([1, 2, 3]))).toBe(false);
    expect(isSqliteFile(new TextEncoder().encode('not a database'))).toBe(false);
  });
});
