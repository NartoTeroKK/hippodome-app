import { describe, expect, it } from 'vitest';
import { toIsoDate } from './dates';
import { fortnightDates, moveWeeks, weekDates } from './week';

describe('week ranges (AC-013)', () => {
  const anchor = new Date(2026, 10, 5, 12, 0); // Thursday 2026-11-05

  it('anchors the week on Monday', () => {
    expect(weekDates(anchor)).toEqual([
      '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08',
    ]);
  });

  it('gives 14 days from the viewed Monday', () => {
    const dates = fortnightDates(anchor);
    expect(dates).toHaveLength(14);
    expect(dates[0]).toBe('2026-11-02');
    expect(dates[13]).toBe('2026-11-15');
  });

  it('navigates to the prior week', () => {
    expect(toIsoDate(moveWeeks(anchor, -1))).toBe('2026-10-26');
    expect(toIsoDate(moveWeeks(anchor, 1))).toBe('2026-11-09');
  });
});
