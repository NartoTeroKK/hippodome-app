/** Home current/next priority (FR-009 / AC-012). */
import { toIsoDate } from './dates';
import { intervalFor, type Interval } from './time';

export type ShiftCell = {
  date: string;
  kind: 'shift' | 'word' | 'unread' | 'empty';
  value: string;
  start: string;
  end: string;
};

export type HomeState =
  | { mode: 'current'; cell: ShiftCell }
  | { mode: 'next'; cell: ShiftCell; before: ShiftCell[] }
  | { mode: 'days'; days: ShiftCell[] }
  | { mode: 'cta' };

const isWorkShift = (cell: ShiftCell): cell is ShiftCell & { start: string; end: string } =>
  cell.kind === 'shift' && Boolean(cell.start && cell.end);

const withInterval = (cell: ShiftCell): { cell: ShiftCell; interval: Interval } => ({
  cell,
  interval: intervalFor(cell.date, cell.start, cell.end),
});

/**
 * 1. now inside a shift (overnight included) → current.
 * 2. else the next future work shift, with loaded non-shift days before it.
 * 3. else, if today/future is covered, those days (rest/leave) + CTA.
 * 4. else CTA only.
 */
export function homeState(now: Date, cells: ShiftCell[]): HomeState {
  const shifts = cells.filter(isWorkShift).map(withInterval);

  const current = shifts.find(
    ({ interval }) => interval.start.getTime() <= now.getTime() && now.getTime() <= interval.end.getTime(),
  );
  if (current) return { mode: 'current', cell: current.cell };

  const future = shifts
    .filter(({ interval }) => interval.start.getTime() > now.getTime())
    .sort((a, b) => a.interval.start.getTime() - b.interval.start.getTime());
  if (future.length) {
    const next = future[0];
    const today = toIsoDate(now);
    const before = cells
      .filter(
        (cell) =>
          cell.kind === 'word' &&
          cell.date >= today &&
          cell.date < next.cell.date,
      )
      .sort((a, b) => a.date.localeCompare(b.date));
    return { mode: 'next', cell: next.cell, before };
  }

  const today = toIsoDate(now);
  const upcoming = cells
    .filter((cell) => cell.date >= today && cell.kind !== 'empty')
    .sort((a, b) => a.date.localeCompare(b.date));
  if (upcoming.length) return { mode: 'days', days: upcoming };

  return { mode: 'cta' };
}
