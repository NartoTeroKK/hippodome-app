import { describe, expect, it } from 'vitest';
import { colleaguesFor, intervalFor, isOvernight, overlapsOrTouches } from './time';

const MON = '2026-11-02'; // Monday
const TUE = '2026-11-03';

describe('intervalFor (ASM-002)', () => {
  it('keeps a daytime shift on the same day', () => {
    const { start, end } = intervalFor(MON, '14:00', '21:00');
    expect(start.getTime()).toBe(new Date(2026, 10, 2, 14).getTime());
    expect(end.getTime()).toBe(new Date(2026, 10, 2, 21).getTime());
  });

  it('ends a 20:00–05:00 shift the next day', () => {
    const { start, end } = intervalFor(MON, '20:00', '05:00');
    expect(start.getTime()).toBe(new Date(2026, 10, 2, 20).getTime());
    expect(end.getTime()).toBe(new Date(2026, 10, 3, 5).getTime());
  });

  it('treats end == start as a full day', () => {
    const { start, end } = intervalFor(MON, '08:00', '08:00');
    expect(end.getTime() - start.getTime()).toBe(24 * 60 * 60 * 1000);
  });

  it('flags overnight cells and rejects bad input', () => {
    expect(isOvernight('20:00', '05:00')).toBe(true);
    expect(isOvernight('09:00', '17:00')).toBe(false);
    expect(() => intervalFor(MON, '25:00', '05:00')).toThrow(RangeError);
    expect(() => intervalFor('not-a-date', '09:00', '17:00')).toThrow(RangeError);
  });
});

describe('colleagues (AC-014)', () => {
  const own = { employeeId: 'gaeta', date: MON, start: '20:00', end: '05:00' };

  it('includes a colleague starting exactly at 05:00 the next day', () => {
    const colleagues = colleaguesFor(own, [
      { employeeId: 'manu', date: TUE, start: '05:00', end: '13:00' },
    ]);
    expect(colleagues.map((c) => c.employeeId)).toEqual(['manu']);
  });

  it('excludes a colleague starting at 06:00', () => {
    const colleagues = colleaguesFor(own, [
      { employeeId: 'manu', date: TUE, start: '06:00', end: '14:00' },
    ]);
    expect(colleagues).toEqual([]);
  });

  it('includes a colleague ending exactly when the shift starts', () => {
    const colleagues = colleaguesFor(own, [
      { employeeId: 'mario', date: MON, start: '12:00', end: '20:00' },
    ]);
    expect(colleagues.map((c) => c.employeeId)).toEqual(['mario']);
  });

  it('includes a previous-day night shift ending at the own start (year boundary)', () => {
    const newYear = { employeeId: 'gaeta', date: '2027-01-01', start: '08:00', end: '16:00' };
    const previous = { employeeId: 'ale', date: '2026-12-31', start: '20:00', end: '08:00' };
    expect(colleaguesFor(newYear, [previous]).map((c) => c.employeeId)).toEqual(['ale']);
  });

  it('excludes distant colleagues and the selected employee', () => {
    const colleagues = colleaguesFor(own, [
      { employeeId: 'gaeta', date: MON, start: '20:00', end: '05:00' },
      { employeeId: 'sabri', date: MON, start: '09:00', end: '12:00' },
    ]);
    expect(colleagues).toEqual([]);
  });

  it('counts the post-midnight tail as overlap', () => {
    const tail = { employeeId: 'ale', date: TUE, start: '02:00', end: '06:00' };
    expect(overlapsOrTouches(intervalFor(own.date, own.start, own.end), intervalFor(tail.date, tail.start, tail.end))).toBe(true);
  });
});
