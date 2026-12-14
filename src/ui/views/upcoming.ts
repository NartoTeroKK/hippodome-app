import { addDays, toIsoDate } from '../../domain/dates';
import type { ShiftCell } from '../../domain/home';
import { intervalFor } from '../../domain/time';

export type Upcoming = {
  /** First non-shift day (Riposo/Ferie/…) today or later, if loaded. */
  nextRest: ShiftCell | null;
};

/**
 * Hero sub-info (owner decision 2026-12-13, revised same day): the hero
 * names only the next rest day; the days that follow live in the rolling
 * 7-day list below the hero. Pure derivation from the selected employee's
 * cells — domain homeState() priority (current/next shift hero) unchanged.
 */
export function upcomingFrom(now: Date, cells: ShiftCell[]): Upcoming {
  const today = toIsoDate(now);
  const sorted = [...cells]
    .filter((cell) => cell.kind !== 'empty')
    .sort((a, b) => a.date.localeCompare(b.date));

  const nextRest = sorted.find((cell) => cell.date >= today && cell.kind === 'word') ?? null;

  return { nextRest };
}

/** The next 7 calendar days including today (rolling, not Mon–Sun). */
export function next7Dates(now: Date): string[] {
  return Array.from({ length: 7 }, (_, index) => toIsoDate(addDays(now, index)));
}

/**
 * A night shift that started before `date`, is still running at `now`, and
 * would otherwise leave the rolling row at "—" (AC-012).
 */
export function overnightTail(cells: ShiftCell[], date: string, now: Date): ShiftCell | null {
  const [year, month, day] = date.split('-').map(Number);
  const dayStart = new Date(year, month - 1, day);
  for (const cell of cells) {
    if (cell.kind !== 'shift' || !cell.start || !cell.end) continue;
    const interval = intervalFor(cell.date, cell.start, cell.end);
    if (interval.start < dayStart && interval.end > dayStart && now < interval.end) return cell;
  }
  return null;
}
