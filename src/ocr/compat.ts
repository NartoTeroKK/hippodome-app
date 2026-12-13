/**
 * Image compatibility pre-checks (owner feature, 2026-12-13), in two stages:
 *  A. Metadata gate before OCR (decode, size, resolution, orientation) —
 *     rejects hopeless photos instantly with a specific reason.
 *  B. Token gate after OCR but before extraction — weekday headers, roster
 *     rows and the date row must be present; verdicts reuse the same anchors
 *     extraction relies on (findColumns/findRows/findWeekStart).
 * Pure and unit-tested; the import flow only renders the verdicts.
 */
import { MissingDatesError, MissingAnchorsError, buildMatcher, findColumns, findRows, findWeekStart, medianSpacing, type RosterLike, type Token } from './extract';

export type ImageMeta = {
  name: string;
  width: number;
  height: number;
  sizeBytes: number;
  decodable: boolean;
};

export type CompatVerdict = {
  ok: boolean;
  reasons: string[];
  warnings: string[];
};

export const MAX_FILE_BYTES = 30 * 1024 * 1024;
export const MIN_LONG_SIDE = 640;
export const WARN_LONG_SIDE = 1000;

export function checkImageMeta(meta: ImageMeta): CompatVerdict {
  const reasons: string[] = [];
  const warnings: string[] = [];

  if (!meta.decodable) {
    return { ok: false, reasons: ['Immagine non leggibile'], warnings };
  }
  if (meta.sizeBytes > MAX_FILE_BYTES) {
    reasons.push('File troppo grande (oltre 30 MB)');
  }
  if (meta.width < meta.height) {
    reasons.push('Foto verticale: ruota il telefono in orizzontale');
  }
  const longSide = Math.max(meta.width, meta.height);
  if (longSide < MIN_LONG_SIDE) {
    reasons.push(`Risoluzione troppo bassa (minimo ${MIN_LONG_SIDE} px sul lato lungo)`);
  } else if (longSide < WARN_LONG_SIDE) {
    warnings.push('Risoluzione bassa: la lettura potrebbe essere incerta');
  }

  return { ok: reasons.length === 0, reasons, warnings };
}

export type TokenCompat = CompatVerdict & {
  missingDays: string[];
  matchedRows: number;
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function checkTokensCompat(tokens: Token[], roster: RosterLike[], now: Date): TokenCompat {
  const reasons: string[] = [];
  const warnings: string[] = [];

  if (tokens.length < 10) {
    return { ok: false, reasons: ['Nessun testo rilevato nella foto'], warnings, missingDays: [], matchedRows: 0 };
  }

  let missingDays: string[] = [];
  let matchedRows = 0;
  let headerY: number | null = null;

  try {
    const { xs, headerY: y } = findColumns(tokens);
    headerY = y;
    const colSpacing = medianSpacing(xs.slice(1).map((x, i) => x - xs[i]));
    matchedRows = findRows(tokens, xs[0] - 0.5 * colSpacing, buildMatcher(roster)).length;
    if (matchedRows < 2) {
      reasons.push('Righe dipendenti non trovate: foto di un altro foglio o inquadratura incompleta');
    } else if (matchedRows < 4) {
      warnings.push(`Trovate solo ${matchedRows} righe dipendenti`);
    }
  } catch (caught) {
    if (caught instanceof MissingAnchorsError) {
      missingDays = caught.missing;
      reasons.push(`Mancano le colonne: ${missingDays.map(capitalize).join(', ')}. Rifai la foto includendo tutta l'intestazione`);
    } else {
      throw caught;
    }
  }

  if (headerY !== null) {
    try {
      findWeekStart(tokens, headerY, now);
    } catch (caught) {
      if (caught instanceof MissingDatesError) {
        reasons.push('Data della settimana non leggibile: rifai la foto includendo la riga delle date');
      } else {
        throw caught;
      }
    }
  }

  return { ok: reasons.length === 0, reasons, warnings, missingDays, matchedRows };
}
