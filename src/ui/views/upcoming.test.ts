import { describe, expect, it } from 'vitest';
import type { ShiftCell } from '../../domain/home';
import { next7Dates, upcomingFrom } from './upcoming';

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
