import type { ImportRange } from '../../domain/overlap';
import type { CompatVerdict } from '../../ocr/compat';

export type PickStatus = 'checking' | 'ready' | 'rejected';

export type PickedFile = {
  id: string;
  file: File;
  name: string;
  status: PickStatus;
  verdict: CompatVerdict | null;
};

export type Draft = {
  id: string;
  sourceName: string;
  dates: string[];
  texts: Record<string, string>;
  overlaps: ImportRange[];
  warnings: string[];
  saved: boolean;
  /** Original photo for the correction preview (revoked on unmount/skip). */
  imageUrl: string;
  /** OCR confidence per cell key; editing a cell clears its score. */
  scores: Record<string, number>;
  /** OCR inference only; `totalMs` is the whole photo→draft path (AC-017). */
  ms: number;
  totalMs: number;
};

export type ProcessRejection = { name: string; reasons: string[] };

export type Rejection = ProcessRejection & { pickId: string };

/** Structural update: siblings keep their identity so memoized cards skip. */
export function updateDraftText(
  drafts: Draft[],
  draftId: string,
  key: string,
  value: string,
): Draft[] {
  return drafts.map((draft) => {
    if (draft.id !== draftId) return draft;
    const scores = { ...draft.scores };
    delete scores[key];
    return { ...draft, texts: { ...draft.texts, [key]: value }, scores };
  });
}
