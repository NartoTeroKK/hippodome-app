import { describe, expect, it } from 'vitest';
import type { ImportRecord } from '../../storage/types';
import { dedupeHistory } from './history';

const rec = (id: number, firstDate: string, lastDate: string): ImportRecord => ({
  id,
  firstDate,
  lastDate,
  createdAt: '2026-01-01T00:00:00Z',
  cells: [],
});

describe('dedupeHistory', () => {
  it('sorts newest first and collapses identical ranges', () => {
    const input = [
      rec(1, '2026-10-26', '2026-11-01'),
      rec(2, '2026-10-26', '2026-11-01'),
      rec(3, '2026-11-02', '2026-11-08'),
      rec(4, '2026-10-26', '2026-11-01'),
    ];
    expect(dedupeHistory(input).map((r) => r.id)).toEqual([3, 1]);
  });

  it('returns an empty array for no imports and does not mutate input', () => {
    expect(dedupeHistory([])).toEqual([]);
    const input = [rec(2, '2026-10-26', '2026-11-01'), rec(1, '2026-11-02', '2026-11-08')];
    dedupeHistory(input);
    expect(input.map((r) => r.id)).toEqual([2, 1]);
  });

  it('keeps distinct ranges that share the first date', () => {
    const input = [rec(1, '2026-10-26', '2026-10-28'), rec(2, '2026-10-26', '2026-11-01')];
    expect(dedupeHistory(input).map((r) => r.id)).toEqual([1, 2]);
  });
});
