/** Shift intervals: overnight rule (ASM-002) and instant adjacency (ASM-003). */
import { addDays, toIsoDate } from './dates';

export type Interval = { start: Date; end: Date };

export type ShiftLike = { employeeId: string; date: string; start: string; end: string };

const HHMM = /^(\d{1,2})[.:](\d{2})$/;

export function parseTime(value: string): { hours: number; minutes: number } {
  const match = HHMM.exec(value.trim());
  if (!match) throw new RangeError(`invalid time: ${value}`);
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) throw new RangeError(`invalid time: ${value}`);
  return { hours, minutes };
}

export function toMinutes(value: string): number {
  const { hours, minutes } = parseTime(value);
  return hours * 60 + minutes;
}

/**
 * Builds the real interval for a cell. End <= start means the shift ends the
 * next day (ASM-002), including 20:00–20:00 as a full day.
 */
export function intervalFor(date: string, start: string, end: string): Interval {
  const [year, month, day] = date.split('-').map(Number);
  if (!year || !month || !day) throw new RangeError(`invalid date: ${date}`);
  const from = parseTime(start);
  const to = parseTime(end);
  const startDate = new Date(year, month - 1, day, from.hours, from.minutes);
  const overnight = toMinutes(end) <= toMinutes(start);
  const endDate = new Date(
    year,
    month - 1,
    day + (overnight ? 1 : 0),
    to.hours,
    to.minutes,
  );
  return { start: startDate, end: endDate };
}

export function isOvernight(start: string, end: string): boolean {
  return toMinutes(end) <= toMinutes(start);
}

/**
 * Overlapping or adjacent by instant (ASM-003): endpoint contact counts.
 * `own` Mon 20:00–05:00 touches a 05:00 start on Tuesday and excludes 06:00.
 */
export function overlapsOrTouches(a: Interval, b: Interval): boolean {
  return a.start.getTime() <= b.end.getTime() && b.start.getTime() <= a.end.getTime();
}

export function colleaguesFor(
  own: ShiftLike,
  others: ShiftLike[],
): Array<{ employeeId: string; shift: ShiftLike; interval: Interval }> {
  const ownInterval = intervalFor(own.date, own.start, own.end);
  // A shift lasts <24 h (ASM-002), so only the own date ±1 day can intersect
  // or touch it: day-2 ends before own start, day+2 starts after own end.
  const [year, month, day] = own.date.split('-').map(Number);
  const anchor = new Date(year, month - 1, day);
  const from = toIsoDate(addDays(anchor, -1));
  const to = toIsoDate(addDays(anchor, 1));
  return others
    .filter((shift) => shift.employeeId !== own.employeeId && shift.date >= from && shift.date <= to)
    .map((shift) => ({
      employeeId: shift.employeeId,
      shift,
      interval: intervalFor(shift.date, shift.start, shift.end),
    }))
    .filter(({ interval }) => overlapsOrTouches(ownInterval, interval));
}
