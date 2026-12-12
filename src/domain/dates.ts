/** Calendar helpers: the roster prints day–month, never a year (FR-007). */

export type DayMonth = { day: number; month: number }; // month 1..12

const DAY_MS = 86_400_000;

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** YYYY-MM-DD in local time (the roster has no timezone). */
export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Nearest year to `now` for a day–month pair (FR-007): Dec 29 seen on
 * 2026-12-30 is 2026, Jan 4 is 2027. Invalid dates (Feb 29 in a non-leap
 * year) are skipped.
 */
export function nearestYear(dayMonth: DayMonth, now: Date): Date {
  const years = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];
  const candidates = years
    .map((year) => new Date(year, dayMonth.month - 1, dayMonth.day))
    .filter(
      (date) =>
        date.getMonth() === dayMonth.month - 1 && date.getDate() === dayMonth.day,
    );
  if (candidates.length === 0) {
    throw new RangeError(`invalid day-month: ${dayMonth.day}/${dayMonth.month}`);
  }

  const target = startOfDay(now).getTime();
  let best = candidates[0];
  let bestDistance = Math.abs(best.getTime() - target);
  for (const candidate of candidates.slice(1)) {
    const distance = Math.abs(candidate.getTime() - target);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

export function daysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY_MS);
}

/** Monday-based week start (FR-010). */
export function startOfWeek(date: Date): Date {
  const day = startOfDay(date);
  const offset = (day.getDay() + 6) % 7;
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() - offset);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

const MONTHS: Record<string, number> = {
  gen: 1, feb: 2, mar: 3, apr: 4, mag: 5, giu: 6,
  lug: 7, ago: 8, set: 9, ott: 10, nov: 11, dic: 12,
};

/** `26-ott`, `26 ott`, `26/10`, `01-nov`, `26Ott-01Nov` → day/month. */
export function parseDayMonth(text: string): DayMonth | null {
  const folded = text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  const numeric = /^(\d{1,2})\s*[/.]\s*(\d{1,2})$/.exec(folded);
  if (numeric) {
    const day = Number(numeric[1]);
    const month = Number(numeric[2]);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) return { day, month };
    return null;
  }

  const named = /^(\d{1,2})\s*[-.]?\s*([a-z]{3})/.exec(folded);
  if (named && MONTHS[named[2]]) {
    const day = Number(named[1]);
    if (day >= 1 && day <= 31) return { day, month: MONTHS[named[2]] };
  }
  return null;
}

/** The seven ISO dates of a Mon–Sun week. */
export function datesForWeek(monday: Date): string[] {
  return Array.from({ length: 7 }, (_, index) => toIsoDate(addDays(monday, index)));
}
