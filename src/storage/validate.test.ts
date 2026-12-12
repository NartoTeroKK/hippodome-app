import { describe, expect, it } from 'vitest';
import { validateCell, validateImport } from './validate';
import type { Cell } from './types';

const shift = (over: Partial<Cell> = {}): Cell => ({
  employeeId: 'gaeta',
  date: '2026-10-26',
  kind: 'shift',
  value: '',
  start: '14:00',
  end: '21:00',
  ...over,
});

describe('validateCell (AC-020)', () => {
  it('accepts a complete shift', () => {
    expect(validateCell(shift())).toEqual([]);
  });

  it('rejects a shift without an end (single time)', () => {
    expect(validateCell(shift({ end: '' }))).toEqual(['gaeta/2026-10-26: shift missing end']);
  });

  it('rejects a shift without a start', () => {
    expect(validateCell(shift({ start: '' }))).toEqual(['gaeta/2026-10-26: shift missing start']);
  });

  it('accepts a word cell stored verbatim and rejects times on it', () => {
    expect(validateCell(shift({ kind: 'word', value: 'Rol', start: '', end: '' }))).toEqual([]);
    expect(validateCell(shift({ kind: 'word', value: 'Rol' }))).toContain(
      'gaeta/2026-10-26: non-shift cell carries times',
    );
  });

  it('accepts unread without a value', () => {
    expect(validateCell(shift({ kind: 'unread', start: '', end: '' }))).toEqual([]);
  });
});

describe('validateImport', () => {
  it('accepts a well-formed import', () => {
    expect(
      validateImport({
        firstDate: '2026-10-26',
        lastDate: '2026-11-01',
        createdAt: '2026-12-12T00:00:00.000Z',
        cells: [shift()],
      }),
    ).toEqual([]);
  });

  it('rejects reversed ranges and duplicate cells', () => {
    const errors = validateImport({
      firstDate: '2026-11-01',
      lastDate: '2026-10-26',
      createdAt: '2026-12-12T00:00:00.000Z',
      cells: [shift(), shift({ start: '09:00', end: '17:00' })],
    });
    expect(errors).toContain('import range is reversed');
    expect(errors).toContain('duplicate cell gaeta/2026-10-26');
  });
});
