import { toIsoDate } from '../../domain/dates';
import type { Cell } from '../../storage/types';

export const WEEKDAYS_IT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

export const MONTHS_IT = [
  'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
  'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre',
];

/** Monday-first month grid; `null` pads outside-month blanks. Length ends on Sunday. */
export function monthGrid(anchor: Date): (string | null)[] {
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (string | null)[] = Array.from({ length: offset }, () => null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(toIsoDate(new Date(year, month, day)));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function addMonths(anchor: Date, delta: number): Date {
  return new Date(anchor.getFullYear(), anchor.getMonth() + delta, 1);
}

export function monthTitle(anchor: Date): string {
  return `${MONTHS_IT[anchor.getMonth()]} ${anchor.getFullYear()}`;
}

const compactTime = (time: string) =>
  time.endsWith(':00') ? String(Number(time.slice(0, 2))) : time.slice(0, 5);

/** Compact cell caption for strip/grid cells (full times in detail/aria). */
export function miniLabel(cell: Cell | undefined): string {
  if (!cell) return '';
  if (cell.kind === 'shift') return `${compactTime(cell.start)}–${compactTime(cell.end)}`;
  if (cell.kind === 'word') return cell.value;
  if (cell.kind === 'unread') return '?';
  return '';
}
