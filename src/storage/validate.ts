import type { Cell, CellKind, ImportRecord } from './types';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]?\d|2[0-3])[.:][0-5]\d$/;
const KINDS: readonly CellKind[] = ['shift', 'word', 'unread', 'empty'];

/**
 * AC-020: no saved shift may lack a start or an end. A single-time cell must
 * arrive as `unread`, never as a shift.
 */
export function validateCell(cell: Cell): string[] {
  const errors: string[] = [];
  const where = `${cell.employeeId}/${cell.date}`;

  if (!DATE.test(cell.date)) errors.push(`${where}: invalid date`);
  if (!KINDS.includes(cell.kind)) errors.push(`${where}: invalid kind`);

  if (cell.kind === 'shift') {
    if (!TIME.test(cell.start)) errors.push(`${where}: shift missing start`);
    if (!TIME.test(cell.end)) errors.push(`${where}: shift missing end`);
  } else if (cell.start || cell.end) {
    errors.push(`${where}: non-shift cell carries times`);
  }

  if (cell.kind === 'word' && !cell.value.trim()) {
    errors.push(`${where}: word cell without a value`);
  }
  if ((cell.kind === 'unread' || cell.kind === 'empty') && cell.value) {
    errors.push(`${where}: ${cell.kind} cell carries a value`);
  }

  return errors;
}

export function validateImport(record: ImportRecord): string[] {
  const errors: string[] = [];
  if (!DATE.test(record.firstDate) || !DATE.test(record.lastDate)) {
    errors.push('invalid import date range');
  }
  if (record.firstDate > record.lastDate) errors.push('import range is reversed');

  const seen = new Set<string>();
  for (const cell of record.cells) {
    errors.push(...validateCell(cell));
    const key = `${cell.employeeId}/${cell.date}`;
    if (seen.has(key)) errors.push(`duplicate cell ${key}`);
    seen.add(key);
  }
  return errors;
}
