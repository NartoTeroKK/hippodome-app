import { describe, expect, it } from 'vitest';
import { overlappedImports, rangesOverlap } from './overlap';

const imp = (id: number, firstDate: string, lastDate: string) => ({ id, firstDate, lastDate });

describe('rangesOverlap (AC-011)', () => {
  it('detects a partial overlap (old Mon–Sun, new Tue–Mon)', () => {
    expect(rangesOverlap('2026-10-26', '2026-11-01', '2026-10-27', '2026-11-02')).toBe(true);
  });

  it('treats a shared boundary date as overlap', () => {
    expect(rangesOverlap('2026-10-26', '2026-11-01', '2026-11-01', '2026-11-07')).toBe(true);
  });

  it('rejects disjoint ranges', () => {
    expect(rangesOverlap('2026-10-26', '2026-11-01', '2026-11-02', '2026-11-08')).toBe(false);
  });

  it('detects full containment', () => {
    expect(rangesOverlap('2026-10-20', '2026-11-10', '2026-10-26', '2026-11-01')).toBe(true);
  });
});

describe('overlappedImports', () => {
  const imports = [imp(1, '2026-10-26', '2026-11-01'), imp(2, '2026-11-09', '2026-11-15')];

  it('returns only the touching imports', () => {
    expect(overlappedImports(imports, '2026-10-27', '2026-11-02').map((i) => i.id)).toEqual([1]);
  });

  it('returns none for a disjoint addition', () => {
    expect(overlappedImports(imports, '2026-11-02', '2026-11-08')).toEqual([]);
  });
});
