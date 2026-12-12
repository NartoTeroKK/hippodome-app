/** Week / fortnight ranges anchored on a Monday (FR-010 / AC-013). */
import { addDays, datesForWeek, startOfWeek, toIsoDate } from './dates';

export function weekDates(anchor: Date): string[] {
  return datesForWeek(startOfWeek(anchor));
}

export function fortnightDates(anchor: Date): string[] {
  const monday = startOfWeek(anchor);
  return Array.from({ length: 14 }, (_, index) => toIsoDate(addDays(monday, index)));
}

export function moveWeeks(anchor: Date, delta: number): Date {
  return addDays(startOfWeek(anchor), delta * 7);
}
