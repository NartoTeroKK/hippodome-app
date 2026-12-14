import { describe, expect, it } from 'vitest';
import type { Cell } from '../../storage/types';
import { addMonths, miniLabel, monthGrid, monthTitle } from './calendar';

describe('monthGrid', () => {
  it('lays out December 2026 Monday-first with null padding', () => {
    const grid = monthGrid(new Date(2026, 11, 15));
    // 2026-12-01 is a Tuesday -> one leading blank, 31 days, pad to Sunday.
    expect(grid[0]).toBeNull();
    expect(grid[1]).toBe('2026-12-01');
    expect(grid.filter(Boolean)).toHaveLength(31);
    expect(grid.length % 7).toBe(0);
    expect(grid.at(-4)).toBe('2026-12-31');
    expect(grid.at(-1)).toBeNull();
  });

  it('handles a month starting on Monday with no leading blanks', () => {
    const grid = monthGrid(new Date(2027, 1, 10)); // Feb 2027 starts Monday, 28 days
    expect(grid).toHaveLength(28);
    expect(grid[0]).toBe('2027-02-01');
    expect(grid.at(-1)).toBe('2027-02-28');
  });
});

describe('addMonths / monthTitle', () => {
  it('moves across year boundaries', () => {
    expect(monthTitle(addMonths(new Date(2026, 11, 15), 1))).toBe('Gennaio 2027');
    expect(monthTitle(addMonths(new Date(2026, 0, 15), -1))).toBe('Dicembre 2025');
  });
});

describe('miniLabel', () => {
  const base = { employeeId: 'e1', date: '2026-12-14' };
  it('shortens shifts and passes words through', () => {
    expect(miniLabel({ ...base, kind: 'shift', value: '', start: '07:00', end: '14:00' } as Cell)).toBe('7–14');
    expect(miniLabel({ ...base, kind: 'shift', value: '', start: '22:00', end: '06:00' } as Cell)).toBe('22–6');
    expect(miniLabel({ ...base, kind: 'shift', value: '', start: '14:30', end: '21:00' } as Cell)).toBe('14:30–21');
    expect(miniLabel({ ...base, kind: 'shift', value: '', start: '09:05', end: '17:45' } as Cell)).toBe('09:05–17:45');
    expect(miniLabel({ ...base, kind: 'word', value: 'Riposo', start: '', end: '' } as Cell)).toBe('Riposo');
    expect(miniLabel({ ...base, kind: 'unread', value: '', start: '', end: '' } as Cell)).toBe('?');
    expect(miniLabel(undefined)).toBe('');
  });
});
