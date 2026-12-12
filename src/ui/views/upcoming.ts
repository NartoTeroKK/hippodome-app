import { toIsoDate } from '../../domain/dates';
import type { ShiftCell } from '../../domain/home';

export type Upcoming = {
  /** The two calendar days after today that have a loaded value (any kind except empty). */
  nextDays: ShiftCell[];
  /** First non-shift day (Riposo/Ferie/…) today or later, if loaded. */
  nextRest: ShiftCell | null;
};

/**
 * Hero sub-info (owner decision 2026-12-13): the next 2 days from today plus
 * the next rest day. Pure derivation from the selected employee's cells —
 * domain homeState() priority (current/next shift hero) is unchanged.
 */
export function upcomingFrom(now: Date, cells: ShiftCell[]): Upcoming {
  const today = toIsoDate(now);
  const sorted = [...cells]
    .filter((cell) => cell.kind !== 'empty')
    .sort((a, b) => a.date.localeCompare(b.date));

  const nextDays = sorted.filter((cell) => cell.date > today).slice(0, 2);
  const nextRest = sorted.find((cell) => cell.date >= today && cell.kind === 'word') ?? null;

  return { nextDays, nextRest };
}
