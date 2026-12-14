import { describe, expect, it } from 'vitest';
import type { ShiftCell } from '../../domain/home';
import { next7Dates, overnightTail, upcomingFrom } from './upcoming';

const cell = (date: string, kind: ShiftCell['kind'], value = ''): ShiftCell => ({
  date,
  kind,
  value,
  start: kind === 'shift' ? '07:00' : '',
  end: kind === 'shift' ? '14:00' : '',
});

const now = new Date(2026, 11, 13, 9, 0); // Sun 2026-12-13

describe('upcomingFrom', () => {
  it('finds the next rest day today or later', () => {
    const cells = [cell('2026-12-14', 'shift'), cell('2026-12-20', 'word', 'Riposo')];
    expect(upcomingFrom(now, cells).nextRest?.date).toBe('2026-12-20');
  });

  it('ignores past days and empty cells', () => {
    const cells = [cell('2026-12-12', 'word', 'Riposo'), cell('2026-12-14', 'empty')];
    expect(upcomingFrom(now, cells).nextRest).toBeNull();
  });

  it('returns the earliest rest regardless of input order', () => {
    const cells = [
      cell('2026-12-20', 'word', 'Ferie'),
      cell('2026-12-15', 'word', 'Riposo'),
      cell('2026-12-14', 'shift'),
    ];
    expect(upcomingFrom(now, cells).nextRest?.date).toBe('2026-12-15');
  });

  it('includes a rest day that is today', () => {
    expect(upcomingFrom(now, [cell('2026-12-13', 'word', 'Riposo')]).nextRest?.date).toBe(
      '2026-12-13',
    );
  });
});

describe('next7Dates', () => {
  it('returns today plus the next 6 days (rolling, not Mon–Sun)', () => {
    expect(next7Dates(now)).toEqual([
      '2026-12-13',
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
    ]);
  });

  it('crosses month and year boundaries', () => {
    expect(next7Dates(new Date(2026, 11, 30)).slice(-2)).toEqual(['2027-01-04', '2027-01-05']);
  });
});

describe('overnightTail (AC-012)', () => {
  const night: ShiftCell = {
    date: '2026-12-13',
    kind: 'shift',
    value: '',
    start: '20:00',
    end: '05:00',
  };
  const at = (hour: number) => new Date(2026, 11, 14, hour, 0);

  it('returns the shift still running on the following day', () => {
    expect(overnightTail([night], '2026-12-14', at(1))).toBe(night);
  });

  it('does not leak into a later day, a same-day shift or after the end', () => {
    expect(overnightTail([night], '2026-12-15', at(1))).toBeNull();
    const day: ShiftCell = { date: '2026-12-14', kind: 'shift', value: '', start: '08:00', end: '16:00' };
    expect(overnightTail([day], '2026-12-14', at(9))).toBeNull();
    expect(overnightTail([night], '2026-12-14', at(10))).toBeNull();
  });

  it('ignores non-shift and unread cells', () => {
    expect(overnightTail([cell('2026-12-13', 'word', 'Riposo')], '2026-12-14', at(1))).toBeNull();
    expect(overnightTail([cell('2026-12-13', 'unread')], '2026-12-14', at(1))).toBeNull();
  });
});
