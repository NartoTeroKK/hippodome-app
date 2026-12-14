import { describe, expect, it } from 'vitest';
import type { Cell } from '../../storage/types';
import { cellsFromTexts, cellText, countBlocking, finalizeCells, isValidCell, parseCellInput } from './confirm';

const cell = (over: Partial<Cell> = {}): Cell => ({
  employeeId: 'e1',
  date: '2026-10-26',
  kind: 'shift',
  value: '',
  start: '14:00',
  end: '21:00',
  ...over,
});

describe('parseCellInput', () => {
  it('parses a shift range', () => {
    expect(parseCellInput('14:00-21:00')).toEqual({ kind: 'shift', value: '', start: '14:00', end: '21:00' });
    expect(parseCellInput('9.00 – 5.00')).toMatchObject({ kind: 'shift', start: '09:00', end: '05:00' });
  });

  it('keeps a single time unread (AC-020)', () => {
    expect(parseCellInput('08:00')).toEqual({ kind: 'unread', value: '', start: '', end: '' });
    expect(parseCellInput('25:00-26:00').kind).toBe('unread');
  });

  it('stores words verbatim and treats empty as empty', () => {
    expect(parseCellInput('Riposo')).toEqual({ kind: 'word', value: 'Riposo', start: '', end: '' });
    expect(parseCellInput('  ').kind).toBe('empty');
  });

  it('round-trips through cellText', () => {
    for (const text of ['14:00-21:00', 'Riposo', '']) {
      expect(cellText(parseCellInput(text))).toBe(text === '' ? '' : text.replace(' ', ''));
    }
  });
});

describe('cellsFromTexts', () => {
  it('rebuilds cells from editable texts with the same parse rules', () => {
    const cells = cellsFromTexts({
      'e1|2026-10-26': '14:00-21:00',
      'e2|2026-10-26': 'Riposo',
      'e1|2026-10-27': '08:00',
      'e2|2026-10-27': '',
    });
    expect(cells).toEqual([
      { employeeId: 'e1', date: '2026-10-26', kind: 'shift', value: '', start: '14:00', end: '21:00' },
      { employeeId: 'e2', date: '2026-10-26', kind: 'word', value: 'Riposo', start: '', end: '' },
      { employeeId: 'e1', date: '2026-10-27', kind: 'unread', value: '', start: '', end: '' },
      { employeeId: 'e2', date: '2026-10-27', kind: 'empty', value: '', start: '', end: '' },
    ]);
  });
});

describe('countBlocking (AC-008)', () => {
  const texts = {
    'e1|2026-10-26': '14:00-21:00',
    'e1|2026-10-27': '08:00',
    'e1|2026-10-28': '',
    'e2|2026-10-26': 'Riposo',
    'e2|2026-10-27': '08:00-16:00',
  };

  it('counts only invalid selected-row cells, matching finalizeCells', () => {
    expect(countBlocking(texts, 'e1')).toBe(2);
    expect(countBlocking(texts, 'e2')).toBe(0);
    expect(finalizeCells(cellsFromTexts(texts), 'e1').blocking).toHaveLength(2);
  });

  it('ignores employee ids that are prefixes of another id', () => {
    expect(countBlocking({ 'e1|2026-10-26': '', 'e10|2026-10-26': '08:00' }, 'e1')).toBe(1);
  });

  it('matches finalizeCells for mixed invalid cells on both rows', () => {
    const mixed = {
      'e1|2026-10-26': '14:00-21:00',
      'e1|2026-10-27': '08:00',
      'e1|2026-10-28': '',
      'e1|2026-10-29': '25:00-26:00',
      'e2|2026-10-26': 'Riposo',
      'e2|2026-10-27': '08:00',
      'e2|2026-10-28': '',
    };
    expect(countBlocking(mixed, 'e1')).toBe(3);
    expect(countBlocking(mixed, 'e2')).toBe(2);
    expect(finalizeCells(cellsFromTexts(mixed), 'e1').blocking).toEqual([
      '2026-10-27',
      '2026-10-28',
      '2026-10-29',
    ]);
    expect(finalizeCells(cellsFromTexts(mixed), 'e2').blocking).toEqual([
      '2026-10-27',
      '2026-10-28',
    ]);
  });
});

describe('finalizeCells (AC-008)', () => {
  it('blocks on an invalid selected-row cell', () => {
    const result = finalizeCells([cell({ kind: 'unread', start: '', end: '' })], 'e1');
    expect(result.blocking).toEqual(['2026-10-26']);
    expect(result.cells[0].kind).toBe('unread');
  });

  it('stores invalid cells on other rows as non letto', () => {
    const result = finalizeCells([cell({ employeeId: 'e2', kind: 'empty', start: '', end: '' })], 'e1');
    expect(result.blocking).toEqual([]);
    expect(result.cells[0]).toMatchObject({ kind: 'unread', value: '', start: '', end: '' });
    expect(result.unread).toBe(1);
  });

  it('keeps valid cells untouched', () => {
    const valid = cell();
    expect(isValidCell(valid)).toBe(true);
    expect(finalizeCells([valid], 'e1').cells[0]).toEqual(valid);
  });
});
