import { describe, expect, it } from 'vitest';
import { updateDraftText, type Draft } from './draft';

const dates = [
  '2026-10-26',
  '2026-10-27',
  '2026-10-28',
  '2026-10-29',
  '2026-10-30',
  '2026-10-31',
  '2026-11-01',
];

const makeDraft = (id: string, texts: Record<string, string>, scores: Record<string, number>): Draft => ({
  id,
  sourceName: `${id}.jpeg`,
  dates,
  texts,
  overlaps: [],
  warnings: [],
  saved: false,
  imageUrl: `blob:${id}`,
  scores,
  ms: 0,
  totalMs: 0,
});

describe('updateDraftText', () => {
  it('updates only the target draft, keeps siblings and clears its score', () => {
    const a = makeDraft('a', { 'e1|2026-10-26': '08:00' }, { 'e1|2026-10-26': 0.4 });
    const b = makeDraft('b', { 'e1|2026-10-26': '14:00-21:00' }, { 'e1|2026-10-26': 0.9 });

    const next = updateDraftText([a, b], 'a', 'e1|2026-10-26', '14:00-21:00');

    expect(next[1]).toBe(b);
    expect(next[0]).not.toBe(a);
    expect(next[0].texts['e1|2026-10-26']).toBe('14:00-21:00');
    expect(next[0].scores['e1|2026-10-26']).toBeUndefined();

    // No mutation of the previous values.
    expect(a.texts['e1|2026-10-26']).toBe('08:00');
    expect(a.scores['e1|2026-10-26']).toBe(0.4);
    expect(b.scores['e1|2026-10-26']).toBe(0.9);
  });
});
