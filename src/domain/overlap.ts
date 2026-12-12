/** Import range overlap (FR-008 / AC-011). ISO dates sort lexicographically. */

export type ImportRange = { id: number; firstDate: string; lastDate: string };

export function rangesOverlap(
  aFirst: string,
  aLast: string,
  bFirst: string,
  bLast: string,
): boolean {
  return aFirst <= bLast && bFirst <= aLast;
}

/** Saved imports sharing at least one date with the new range. */
export function overlappedImports<T extends ImportRange>(
  imports: T[],
  firstDate: string,
  lastDate: string,
): T[] {
  return imports.filter((item) => rangesOverlap(item.firstDate, item.lastDate, firstDate, lastDate));
}
