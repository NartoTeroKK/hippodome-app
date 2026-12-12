import { describe, expect, it } from 'vitest';
import { addDays, nearestYear, startOfWeek, toIsoDate } from './dates';

const at = (y: number, m: number, d: number, h = 9, min = 0) => new Date(y, m - 1, d, h, min);

describe('nearestYear (AC-010)', () => {
  it('maps 26-ott to 2026 with the fake clock at 2026-10-26', () => {
    expect(toIsoDate(nearestYear({ day: 26, month: 10 }, at(2026, 10, 26)))).toBe('2026-10-26');
  });

  it('keeps 29-dic in 2026 when read on 2026-12-30', () => {
    expect(toIsoDate(nearestYear({ day: 29, month: 12 }, at(2026, 12, 30)))).toBe('2026-12-29');
  });

  it('rolls 04-gen to 2027 when read on 2026-12-30', () => {
    expect(toIsoDate(nearestYear({ day: 4, month: 1 }, at(2026, 12, 30)))).toBe('2027-01-04');
  });

  it('gives the same years when the roster is imported in January 2027', () => {
    const importedInJan = at(2027, 1, 10);
    expect(toIsoDate(nearestYear({ day: 29, month: 12 }, importedInJan))).toBe('2026-12-29');
    expect(toIsoDate(nearestYear({ day: 4, month: 1 }, importedInJan))).toBe('2027-01-04');
  });

  it('skips 29 February in a non-leap year', () => {
    expect(toIsoDate(nearestYear({ day: 29, month: 2 }, at(2027, 3, 1)))).toBe('2028-02-29');
  });

  it('rejects an impossible day-month', () => {
    expect(() => nearestYear({ day: 31, month: 4 }, at(2026, 4, 1))).toThrow(RangeError);
  });
});

describe('week helpers (AC-013)', () => {
  it('anchors a Monday-based week', () => {
    const thursday = at(2026, 11, 5); // Thursday
    expect(toIsoDate(startOfWeek(thursday))).toBe('2026-11-02');
  });

  it('keeps Monday itself and crosses month boundaries', () => {
    expect(toIsoDate(startOfWeek(at(2026, 11, 2)))).toBe('2026-11-02');
    expect(toIsoDate(addDays(at(2026, 11, 30), 2))).toBe('2026-12-02');
  });
});
