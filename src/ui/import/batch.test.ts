import { describe, expect, it } from 'vitest';
import { dedupeDrafts, type DatedDraft } from './batch';

const week = (first: string, last: string, sourceName: string): DatedDraft => ({
  dates: [first, '', '', '', '', '', last],
  sourceName,
});

describe('dedupeDrafts (FR-005/FR-008)', () => {
  it('keeps disjoint weeks sorted by first date', () => {
    const { kept, notices } = dedupeDrafts([
      week('2026-11-02', '2026-11-08', 'b'),
      week('2026-10-26', '2026-11-01', 'a'),
    ]);
    expect(kept.map((d) => d.sourceName)).toEqual(['a', 'b']);
    expect(notices).toEqual([]);
  });

  it('keeps the last photo for an identical week', () => {
    const { kept, notices } = dedupeDrafts([
      week('2026-10-26', '2026-11-01', 'first'),
      week('2026-10-26', '2026-11-01', 'last'),
    ]);
    expect(kept.map((d) => d.sourceName)).toEqual(['last']);
    expect(notices).toHaveLength(1);
  });

  it('keeps the last photo for a partial overlap (shifted Monday)', () => {
    const { kept, notices } = dedupeDrafts([
      week('2026-10-26', '2026-11-01', 'first'),
      week('2026-10-27', '2026-11-02', 'last'),
    ]);
    expect(kept.map((d) => d.sourceName)).toEqual(['last']);
    expect(notices).toHaveLength(1);
  });
});
