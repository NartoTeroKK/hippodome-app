import type { ShiftCell } from '../../domain/home';

const DAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

export function shortDay(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const index = (new Date(year, month - 1, day).getDay() + 6) % 7;
  return `${DAYS[index]} ${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`;
}

export function cellLine(cell: ShiftCell): string {
  if (cell.kind === 'shift') return `${cell.start} – ${cell.end}`;
  if (cell.kind === 'word') return cell.value;
  if (cell.kind === 'unread') return 'non letto';
  return '—';
}

export function cellCount(count: number): string {
  return `${count} ${count === 1 ? 'cella' : 'celle'}`;
}
