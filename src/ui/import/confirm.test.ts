import { describe, expect, it } from 'vitest';
import type { Cell } from '../../storage/types';
import { cellText, finalizeCells, isValidCell, parseCellInput } from './confirm';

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
