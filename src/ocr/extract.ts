/**
 * Cell extraction, ported from the spike's extract_cells.py.
 *
 * Image-processing free: day headers and employee names are the anchors, each
 * token goes to the nearest cell, and times are paired on the same text line.
 * A cell with a single time is `unread`, never a guessed shift (AC-020).
 */
import { nearestYear, parseDayMonth } from '../domain/dates';

export type Point = [number, number];
export type Token = { box: Point[]; text: string; score?: number };
export type CellKind = 'shift' | 'word' | 'unread' | 'empty';

export type ExtractedCell = {
  employeeId: string;
  column: number;
  kind: CellKind;
  value: string;
  start: string;
  end: string;
  raw: string;
  /** 0..1 OCR confidence of the chosen tokens; 1 when the cell is empty. */
  score: number;
};

export type Extraction = {
  cells: ExtractedCell[];
  rows: string[];
  dropped: Record<string, number>;
  anchors: { xs: number[]; headerY: number; rowSpacing: number; colSpacing: number };
};

export class MissingAnchorsError extends Error {
  constructor(public readonly missing: string[]) {
    super(`missing day headers: ${missing.join(', ')}`);
    this.name = 'MissingAnchorsError';
  }
}

export class TooFewRowsError extends Error {
  constructor() {
    super('fewer than 2 employee rows found');
    this.name = 'TooFewRowsError';
  }
}

export const DAY_NAMES = [
  'lunedi',
  'martedi',
  'mercoledi',
  'giovedi',
  'venerdi',
  'sabato',
  'domenica',
] as const;

type BoxMetrics = { cx: number; cy: number; width: number; height: number };

/** One pass over the four box points: centre, width and height. */
function boxMetrics(box: Point[]): BoxMetrics {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let sumX = 0;
  let sumY = 0;
  for (const [x, y] of box) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    sumX += x;
    sumY += y;
  }
  const count = box.length || 1;
  return { cx: sumX / count, cy: sumY / count, width: maxX - minX, height: maxY - minY };
}

/** Row anchor supplied by the local roster (never in the public bundle). */
export type RosterLike = { id: string; match: string };

export function buildMatcher(roster: RosterLike[]): (folded: string) => string | null {
  const entries = roster
    .map((entry) => ({ id: entry.id, match: entry.match.toLowerCase() }))
    .sort((a, b) => b.match.length - a.match.length);
  return (folded) => {
    for (const entry of entries) {
      if (folded === entry.match || folded.startsWith(entry.match)) return entry.id;
    }
    return null;
  };
}
const TIME_RE = /(\d{1,2})[.,:](\d{2})/g;
const WORD_TYPES: Record<string, string> = {
  riposo: 'Riposo',
  ferie: 'Ferie',
  rol: 'Rol',
  corso: 'Corso',
};
const STOPWORDS = new Set([
  'note', 'totale', 'tot', 'ore', 'smaltiti', 'residuo', 'data', 'foglio',
  'lunedi', 'martedi', 'mercoledi', 'giovedi', 'venerdi', 'sabato', 'domenica',
  'appunti', 'carattere', 'allineamento', 'numeri', 'celle', 'stili', 'pronto',
]);

export function fold(text: string): string {
  return text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

export function edit1(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a === b) return true;
  if (a.length === b.length) {
    let diff = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
    return diff === 1;
  }
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < short.length && j < long.length) {
    if (short[i] === long[j]) {
      i++;
      j++;
    } else if (skipped) {
      return false;
    } else {
      skipped = true;
      j++;
    }
  }
  return true;
}

const normalizeTime = (hours: string, minutes: string) =>
  `${String(Number(hours)).padStart(2, '0')}:${minutes}`;

export type Candidate = {
  kind: 'time' | 'word';
  value: string;
  x: number;
  y: number;
  area: number;
  text: string;
  score: number;
  known?: boolean;
};

/** Known codes (one OCR edit allowed) then open vocabulary (ASM-004). */
export function matchWord(text: string): { value: string; known: boolean } | null {
  const folded = text.replace(/[^a-z]/g, '');
  if (!folded || /\d/.test(text)) return null;
  for (const [word, value] of Object.entries(WORD_TYPES)) {
    if (folded === word || (folded.length >= 4 && edit1(folded, word))) {
      return { value, known: true };
    }
  }
  const stripped = text.trim();
  if (folded.length >= 4 && !STOPWORDS.has(folded) && !stripped.includes(' ')) {
    return { value: stripped.charAt(0).toUpperCase() + stripped.slice(1).toLowerCase(), known: false };
  }
  return null;
}

function tokenTimes(token: Token, metrics: BoxMetrics): Candidate[] {
  const matches = [...token.text.matchAll(TIME_RE)];
  if (!matches.length) return [];
  const startX = metrics.cx - metrics.width / 2;
  return matches.map((match, index) => ({
    kind: 'time' as const,
    value: normalizeTime(match[1], match[2]),
    x: startX + (metrics.width * (index + 0.5)) / matches.length,
    y: metrics.cy,
    area: (metrics.width * metrics.height) / matches.length,
    text: token.text,
    score: token.score ?? 0,
  }));
}

/** Day-header anchors: one x per Mon..Sun and the header row's bottom y. */
export function findColumns(tokens: Token[]): { xs: number[]; headerY: number } {
  const found = new Map<string, { y: number; x: number }>();
  for (const token of tokens) {
    const folded = fold(token.text);
    const day = DAY_NAMES.find(
      (name) =>
        folded === name ||
        folded.startsWith(name) ||
        (folded.length >= 5 && edit1(folded, name)),
    );
    if (!day) continue;
    const { cx, cy } = boxMetrics(token.box);
    const current = found.get(day);
    if (!current || cy < current.y) found.set(day, { y: cy, x: cx });
  }
  const missing = DAY_NAMES.filter((day) => !found.has(day));
  if (missing.length) throw new MissingAnchorsError([...missing]);
  const xs = DAY_NAMES.map((day) => found.get(day)!.x);
  const headerY = Math.max(...DAY_NAMES.map((day) => found.get(day)!.y));
  return { xs, headerY };
}

/** Employee-name anchors in the left label column, ordered top to bottom. */
export function findRows(
  tokens: Token[],
  leftLimit: number,
  matchOf: (folded: string) => string | null,
): { employeeId: string; y: number }[] {
  const rows = new Map<string, { y: number; score: number }>();
  for (const token of tokens) {
    const employeeId = matchOf(fold(token.text));
    if (!employeeId) continue;
    const { cx, cy } = boxMetrics(token.box);
    if (cx >= leftLimit) continue;
    const candidate = { y: cy, score: token.score ?? 0 };
    const current = rows.get(employeeId);
    if (!current || candidate.score > current.score) rows.set(employeeId, candidate);
  }
  return [...rows.entries()]
    .map(([employeeId, { y }]) => ({ employeeId, y }))
    .sort((a, b) => a.y - b.y);
}

export function collectCells(
  tokens: Token[],
  xs: number[],
  rows: { employeeId: string; y: number }[],
  headerY: number,
  rowSpacing: number,
  colSpacing = median(xs.slice(1).map((x, i) => x - xs[i])),
): { cells: Map<string, Candidate[]>; dropped: Record<string, number>; colSpacing: number } {
  const xLeft = xs[0] - 0.5 * colSpacing;
  const xRight = xs[xs.length - 1] + 0.5 * colSpacing;
  const rowYs = rows.map((row) => row.y);
  const yTop = headerY + 0.15 * rowSpacing;
  const yBottom = rowYs[rowYs.length - 1] + 0.65 * rowSpacing;

  const cells = new Map<string, Candidate[]>();
  const dropped: Record<string, number> = {};

  for (const token of tokens) {
    const text = token.text.trim();
    const word = matchWord(text);
    const metrics = boxMetrics(token.box);
    const candidates: Candidate[] = word
      ? [{
          kind: 'word',
          value: word.value,
          known: word.known,
          x: metrics.cx,
          y: metrics.cy,
          area: metrics.width * metrics.height,
          text,
          score: token.score ?? 0,
        }]
      : tokenTimes(token, metrics);
    if (!candidates.length) continue;

    if (!(metrics.cx >= xLeft && metrics.cx <= xRight && metrics.cy >= yTop && metrics.cy <= yBottom)) {
      dropped['outside roster'] = (dropped['outside roster'] ?? 0) + 1;
      continue;
    }
    const rowIndex = nearestIndex(rowYs, metrics.cy);
    const colIndex = nearestIndex(xs, metrics.cx);
    if (Math.abs(metrics.cy - rowYs[rowIndex]) > 0.72 * rowSpacing || Math.abs(metrics.cx - xs[colIndex]) > 0.72 * colSpacing) {
      dropped['too far from anchor'] = (dropped['too far from anchor'] ?? 0) + 1;
      continue;
    }
    const key = `${rows[rowIndex].employeeId}|${colIndex}`;
    const list = cells.get(key);
    if (list) list.push(...candidates);
    else cells.set(key, candidates);
  }
  return { cells, dropped, colSpacing };
}

function resolveCell(candidates: Candidate[], yTolerance: number): {
  kind: CellKind;
  value: string;
  start: string;
  end: string;
  tokens: Candidate[];
  score: number;
} {
  const known = candidates.filter((c) => c.kind === 'word' && c.known);
  if (known.length) {
    const chosen = mostCommon(known);
    return { kind: 'word', value: chosen.value, start: '', end: '', tokens: known, score: chosen.score };
  }
  const unknown = candidates.filter((c) => c.kind === 'word');
  const times = candidates.filter((c) => c.kind === 'time').sort((a, b) => a.y - b.y);
  if (!times.length) {
    if (unknown.length) {
      const chosen = mostCommon(unknown);
      return { kind: 'word', value: chosen.value, start: '', end: '', tokens: unknown, score: chosen.score };
    }
    return { kind: 'empty', value: '', start: '', end: '', tokens: [], score: 1 };
  }

  const clusters: Candidate[][] = [[times[0]]];
  for (const time of times.slice(1)) {
    const last = clusters[clusters.length - 1];
    if (Math.abs(time.y - last[last.length - 1].y) <= yTolerance) last.push(time);
    else clusters.push([time]);
  }
  const line = clusters.reduce((best, cluster) => {
    const score = cluster.length * 1e6 + cluster.reduce((sum, c) => sum + c.area, 0);
    const bestScore = best.length * 1e6 + best.reduce((sum, c) => sum + c.area, 0);
    return score > bestScore ? cluster : best;
  });

  const unique: Candidate[] = [];
  const seen = new Set<string>();
  for (const candidate of line) {
    const key = `${candidate.value}|${Math.round(candidate.x / 8)}|${Math.round(candidate.y / 8)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(candidate);
  }
  unique.sort((a, b) => a.x - b.x);

  if (unique.length < 2) {
    if (unknown.length) {
      const chosen = mostCommon(unknown);
      return { kind: 'word', value: chosen.value, start: '', end: '', tokens: unknown, score: chosen.score };
    }
    return {
      kind: 'unread',
      value: '',
      start: '',
      end: '',
      tokens: unique,
      score: unique.length ? Math.min(...unique.map((candidate) => candidate.score)) : 0,
    };
  }
  return {
    kind: 'shift',
    value: '',
    start: unique[0].value,
    end: unique[unique.length - 1].value,
    tokens: unique,
    score: Math.min(unique[0].score, unique[unique.length - 1].score),
  };
}

export function extractCells(tokens: Token[], roster: RosterLike[]): Extraction {
  const { xs, headerY } = findColumns(tokens);
  const colSpacing = median(xs.slice(1).map((x, i) => x - xs[i]));
  const rows = findRows(tokens, xs[0] - 0.5 * colSpacing, buildMatcher(roster));
  if (rows.length < 2) throw new TooFewRowsError();

  const rowSpacing = median(rows.slice(1).map((row, i) => row.y - rows[i].y));
  const { cells, dropped } = collectCells(tokens, xs, rows, headerY, rowSpacing, colSpacing);
  const rowIds = new Set(rows.map((row) => row.employeeId));

  const out: ExtractedCell[] = [];
  for (const { id: employeeId } of roster) {
    for (let column = 0; column < DAY_NAMES.length; column++) {
      if (!rowIds.has(employeeId)) {
        out.push({ employeeId, column, kind: 'unread', value: '', start: '', end: '', raw: '', score: 0 });
        continue;
      }
      const resolved = resolveCell(cells.get(`${employeeId}|${column}`) ?? [], 0.12 * rowSpacing);
      out.push({
        employeeId,
        column,
        kind: resolved.kind,
        value: resolved.value,
        start: resolved.start,
        end: resolved.end,
        raw: resolved.tokens.map((token) => `${token.text}@${Math.round(token.x)}`).join(' '),
        score: resolved.score,
      });
    }
  }
  return { cells: out, rows: rows.map((row) => row.employeeId), dropped, anchors: { xs, headerY, rowSpacing, colSpacing } };
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export { median as medianSpacing };

function nearestIndex(values: number[], target: number): number {
  let best = 0;
  for (let i = 1; i < values.length; i++) {
    if (Math.abs(values[i] - target) < Math.abs(values[best] - target)) best = i;
  }
  return best;
}

function mostCommon(candidates: Candidate[]): Candidate {
  const counts = new Map<string, { count: number; candidate: Candidate }>();
  for (const candidate of candidates) {
    const entry = counts.get(candidate.value);
    if (entry) {
      entry.count += 1;
      entry.candidate = candidate;
    } else {
      counts.set(candidate.value, { count: 1, candidate });
    }
  }
  let best: { count: number; candidate: Candidate } | null = null;
  for (const entry of counts.values()) {
    if (!best || entry.count > best.count) best = entry;
  }
  return best!.candidate;
}

export class MissingDatesError extends Error {
  constructor() {
    super('date della settimana non trovate');
    this.name = 'MissingDatesError';
  }
}

/**
 * The sheet prints a date row above the day headers (`26-ott` … `01-nov`).
 * The leftmost date above the headers is the Monday of the imported week.
 */
export function findWeekStart(tokens: Token[], headerY: number, now: Date): Date {
  const candidates: { parsed: ReturnType<typeof parseDayMonth>; x: number }[] = [];
  for (const token of tokens) {
    const { cx, cy } = boxMetrics(token.box);
    if (cy >= headerY - 5) continue;
    const parsed = parseDayMonth(token.text);
    if (parsed) candidates.push({ parsed, x: cx });
  }
  if (!candidates.length) throw new MissingDatesError();
  candidates.sort((a, b) => a.x - b.x);
  return nearestYear(candidates[0].parsed!, now);
}
