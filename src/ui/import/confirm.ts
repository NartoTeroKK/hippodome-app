import type { Cell, CellKind } from '../../storage/types';

const RANGE = /^(\d{1,2})[.:](\d{2})\s*[-–]\s*(\d{1,2})[.:](\d{2})$/;
const SINGLE = /^(\d{1,2})[.:](\d{2})$/;

export const cellKey = (employeeId: string, date: string) => `${employeeId}|${date}`;

const pad = (value: string) => String(Number(value)).padStart(2, '0');

const validTime = (hours: string, minutes: string) =>
  Number(hours) <= 23 && Number(minutes) <= 59;

/**
 * One text field per cell: `14:00-21:00` is a shift, a single time stays
 * unread (AC-020), a word is stored verbatim, empty stays empty.
 */
export function parseCellInput(text: string): {
  kind: CellKind;
  value: string;
  start: string;
  end: string;
} {
  const trimmed = text.trim();
  const range = RANGE.exec(trimmed);
  if (range) {
    const [, h1, m1, h2, m2] = range;
    if (validTime(h1, m1) && validTime(h2, m2)) {
      return { kind: 'shift', value: '', start: `${pad(h1)}:${m1}`, end: `${pad(h2)}:${m2}` };
    }
    return { kind: 'unread', value: '', start: '', end: '' };
  }
  if (SINGLE.test(trimmed)) return { kind: 'unread', value: '', start: '', end: '' };
  if (!trimmed) return { kind: 'empty', value: '', start: '', end: '' };
  return { kind: 'word', value: trimmed, start: '', end: '' };
}

export function cellText(cell: Pick<Cell, 'kind' | 'value' | 'start' | 'end'>): string {
  if (cell.kind === 'shift') return `${cell.start}-${cell.end}`;
  if (cell.kind === 'word') return cell.value;
  return '';
}

export function cellsFromTexts(texts: Record<string, string>): Cell[] {
  return Object.entries(texts).map(([key, text]) => {
    const [employeeId, date] = key.split('|');
    return { employeeId, date, ...parseCellInput(text) };
  });
}

export function isValidCell(cell: Pick<Cell, 'kind' | 'value' | 'start' | 'end'>): boolean {
  if (cell.kind === 'shift') return Boolean(cell.start && cell.end);
  if (cell.kind === 'word') return Boolean(cell.value.trim());
  return false;
}

/** Selected-row blocking count from the editable texts (AC-008). */
export function countBlocking(texts: Record<string, string>, employeeId: string): number {
  const prefix = `${employeeId}|`;
  let count = 0;
  for (const [key, text] of Object.entries(texts)) {
    if (key.startsWith(prefix) && !isValidCell(parseCellInput(text))) count += 1;
  }
  return count;
}

/**
 * Confirm rules (AC-008): invalid cells on the selected employee's row block
 * the save; on other rows they are stored as `non letto` (unread).
 */
export function finalizeCells(
  cells: Cell[],
  selectedId: string,
): { cells: Cell[]; blocking: string[]; unread: number } {
  const blocking: string[] = [];
  const out = cells.map((cell) => {
    if (isValidCell(cell)) return cell;
    if (cell.employeeId === selectedId) {
      blocking.push(cell.date);
      return cell;
    }
    return { ...cell, kind: 'unread' as const, value: '', start: '', end: '' };
  });
  return { cells: out, blocking, unread: out.filter((cell) => cell.kind === 'unread').length };
}
