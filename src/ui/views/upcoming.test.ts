import { describe, expect, it } from 'vitest';
import type { ShiftCell } from '../../domain/home';
import { upcomingFrom } from './upcoming';

const cell = (date: string, kind: ShiftCell['kind'], value = ''): ShiftCell => ({
  date,
  kind,
  value,
  start: kind === 'shift' ? '07:00' : '',
  end: kind === 'shift' ? '14:00' : '',
});

const now = new Date(2026, 11, 13, 9, 0); // Sun 2026-12-13

describe('upcomingFrom', () => {
  it('returns the next two calendar days after today', () => {
    const cells = [
      cell('2026-12-14', 'shift'),
      cell('2026-12-15', 'word', 'Riposo'),
      cell('2026-12-16', 'shift'),
      cell('2026-12-13', 'shift'),
    ];
    const { nextDays } = upcomingFrom(now, cells);
    expect(nextDays.map((c) => c.date)).toEqual(['2026-12-14', '2026-12-15']);
  });

  it('finds the next rest day today or later', () => {
    const cells = [cell('2026-12-14', 'shift'), cell('2026-12-20', 'word', 'Riposo')];
    expect(upcomingFrom(now, cells).nextRest?.date).toBe('2026-12-20');
  });

  it('ignores past days and empty cells', () => {
    const cells = [cell('2026-12-12', 'word', 'Riposo'), cell('2026-12-14', 'empty')];
    const { nextDays, nextRest } = upcomingFrom(now, cells);
    expect(nextDays).toEqual([]);
    expect(nextRest).toBeNull();
  });
});
