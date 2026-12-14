import { rangesOverlap } from '../../domain/overlap';
import { shortDay } from '../views/format';

export type DatedDraft = { dates: string[]; sourceName: string };

/**
 * Batch rule (FR-005/FR-008): the last photo wins for any overlap, not only
 * for an identical Monday. Prevents duplicate employee/day values when two
 * photos of the same week infer slightly different ranges.
 */
export function dedupeDrafts<T extends DatedDraft>(drafts: T[]): { kept: T[]; notices: string[] } {
  const kept: T[] = [];
  const notices: string[] = [];

  for (const draft of drafts) {
    const clash = kept.findIndex((other) =>
      rangesOverlap(other.dates[0], other.dates[6], draft.dates[0], draft.dates[6]),
    );
    if (clash >= 0) {
      const dropped = kept[clash];
      notices.push(
        `Settimana ${shortDay(draft.dates[0])}: usata l'ultima foto (${draft.sourceName}), scartata ${dropped.sourceName}.`,
      );
      kept.splice(clash, 1);
    }
    kept.push(draft);
  }

  kept.sort((a, b) => a.dates[0].localeCompare(b.dates[0]));
  return { kept, notices };
}
