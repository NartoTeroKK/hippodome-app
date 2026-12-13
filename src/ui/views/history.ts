import type { ImportRecord } from '../../storage/types';

/**
 * Imported-weeks list (Settings): newest first, identical ranges shown once.
 * Pure presentation helper (F5) — storage may hold repeated imports of the
 * same week (e.g. dev-profile test saves); the list should not repeat them.
 */
export function dedupeHistory(imports: ImportRecord[]): ImportRecord[] {
  return [...imports]
    .sort((a, b) => b.firstDate.localeCompare(a.firstDate))
    .filter(
      (item, index, arr) =>
        arr.findIndex((o) => o.firstDate === item.firstDate && o.lastDate === item.lastDate) === index,
    );
}
