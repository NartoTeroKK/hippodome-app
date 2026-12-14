import { describe, expect, it } from 'vitest';
import { toIsoDate } from '../domain/dates';
import {
  extractCells,
  findWeekStart,
  fold,
  MissingAnchorsError,
  MissingDatesError,
  type Point,
  type RosterLike,
  type Token,
} from './extract';

const HEADER_X = [200, 300, 400, 500, 600, 700, 800];
const HEADER_Y = 100;
const ROW_X = 100;
const ROW_Y = [150, 200, 250, 300, 350, 400, 450, 500];
const DAYS = ['Lunedi', 'Martedi', 'Mercoledi', 'Giovedi', 'Venerdi', 'Sabato', 'Domenica'];
const NAMES = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel'];
const ROSTER: RosterLike[] = NAMES.map((name, index) => ({
  id: `e${index + 1}`,
  match: name.toLowerCase(),
}));

const box = (x: number, y: number, w = 40, h = 12): Point[] => [
  [x - w / 2, y - h / 2],
  [x + w / 2, y - h / 2],
  [x + w / 2, y + h / 2],
  [x - w / 2, y + h / 2],
];
const token = (text: string, x: number, y: number, score = 0.99): Token => ({
  text,
  box: box(x, y),
  score,
});

function baseTokens(): Token[] {
  const tokens: Token[] = [];
  DAYS.forEach((day, index) => tokens.push(token(day, HEADER_X[index], HEADER_Y)));
  NAMES.forEach((name, index) => tokens.push(token(name, ROW_X, ROW_Y[index])));
  return tokens;
}

const cellOf = (cells: ReturnType<typeof extractCells>['cells'], id: string, column: number) =>
  cells.find((cell) => cell.employeeId === id && cell.column === column)!;

describe('fold and header anchors', () => {
  it('folds accents', () => {
    expect(fold('Mercoledì')).toBe('mercoledi');
    expect(fold('  Venerdì ')).toBe('venerdi');
  });

  it('tolerates one typo in a day header', () => {
    const tokens = baseTokens().filter((t) => t.text !== 'Domenica');
    tokens.push(token('Dormenica', HEADER_X[6], HEADER_Y));
    expect(() => extractCells(tokens, ROSTER)).not.toThrow();
  });

  it('throws when a day header is missing', () => {
    const tokens = baseTokens().filter((t) => t.text !== 'Mercoledi');
    expect(() => extractCells(tokens, ROSTER)).toThrow(MissingAnchorsError);
  });
});

describe('extractCells (FR-003)', () => {
  it('returns 56 cells for an 8-entry roster', () => {
    expect(extractCells(baseTokens(), ROSTER).cells).toHaveLength(56);
  });

  it('reports the column anchors and row order', () => {
    const extraction = extractCells(baseTokens(), ROSTER);
    expect(extraction.anchors).toEqual({
      xs: HEADER_X,
      headerY: HEADER_Y,
      rowSpacing: 50,
      colSpacing: 100,
    });
    expect(extraction.rows).toEqual(ROSTER.map((entry) => entry.id));
  });

  it('pairs two times into a shift, including overnight', () => {
    const tokens = baseTokens();
    tokens.push(token('14,00', 190, ROW_Y[0]), token('21,00', 210, ROW_Y[0]));
    tokens.push(token('20,00', 290, ROW_Y[0]), token('05,00', 310, ROW_Y[0]));
    const cells = extractCells(tokens, ROSTER).cells;
    expect(cellOf(cells, 'e1', 0)).toMatchObject({ kind: 'shift', start: '14:00', end: '21:00' });
    expect(cellOf(cells, 'e1', 1)).toMatchObject({ kind: 'shift', start: '20:00', end: '05:00' });
  });

  it('exposes the minimum OCR score of the chosen tokens (C2)', () => {
    const tokens = baseTokens();
    tokens.push(token('14,00', 190, ROW_Y[0], 0.42), token('21,00', 210, ROW_Y[0], 0.93));
    const cell = cellOf(extractCells(tokens, ROSTER).cells, 'e1', 0);
    expect(cell.score).toBeCloseTo(0.42, 5);
    expect(cellOf(extractCells(baseTokens(), ROSTER).cells, 'e1', 0).score).toBe(1);
  });

  it('stores a non-shift word verbatim', () => {
    const tokens = baseTokens();
    tokens.push(token('Riposo', 400, ROW_Y[0]));
    tokens.push(token('Corso', 600, ROW_Y[1]));
    const cells = extractCells(tokens, ROSTER).cells;
    expect(cellOf(cells, 'e1', 2)).toMatchObject({ kind: 'word', value: 'Riposo', start: '', end: '' });
    expect(cellOf(cells, 'e2', 4)).toMatchObject({ kind: 'word', value: 'Corso' });
  });

  it('keeps an unknown alphabetic code instead of coercing it', () => {
    const tokens = baseTokens();
    tokens.push(token('Permesso', 500, ROW_Y[2]));
    expect(cellOf(extractCells(tokens, ROSTER).cells, 'e3', 3)).toMatchObject({
      kind: 'word',
      value: 'Permesso',
    });
  });

  it('reports a single time as unread, never a shift (AC-020)', () => {
    const tokens = baseTokens();
    tokens.push(token('08,00', 500, ROW_Y[3]));
    const cell = cellOf(extractCells(tokens, ROSTER).cells, 'e4', 3);
    expect(cell.kind).toBe('unread');
    expect(cell.start).toBe('');
    expect(cell.end).toBe('');
  });

  it('prefers a word next to a single time', () => {
    const tokens = baseTokens();
    tokens.push(token('Ferie', 500, ROW_Y[4]), token('08,00', 510, ROW_Y[4]));
    expect(cellOf(extractCells(tokens, ROSTER).cells, 'e5', 3)).toMatchObject({ kind: 'word', value: 'Ferie' });
  });

  it('ignores header/footer stopwords', () => {
    const tokens = baseTokens();
    tokens.push(token('Note', 500, ROW_Y[6]));
    expect(cellOf(extractCells(tokens, ROSTER).cells, 'e7', 3).kind).toBe('empty');
  });

  it('emits unread rows for missing employees (56-cell floor)', () => {
    const tokens = baseTokens().filter((t) => t.text !== 'Foxtrot');
    const cells = extractCells(tokens, ROSTER).cells;
    expect(cells).toHaveLength(56);
    expect(cells.filter((cell) => cell.employeeId === 'e6').every((cell) => cell.kind === 'unread')).toBe(true);
  });

  it('chooses the majority word when a cell has several word tokens', () => {
    const tokens = baseTokens();
    tokens.push(token('Riposo', 400, ROW_Y[0]), token('Riposo', 410, ROW_Y[0]), token('Ferie', 408, ROW_Y[0]));
    expect(cellOf(extractCells(tokens, ROSTER).cells, 'e1', 2)).toMatchObject({
      kind: 'word',
      value: 'Riposo',
    });
  });
});

describe('findWeekStart (FR-007)', () => {
  it('takes the leftmost date above the headers and ignores the boundary row', () => {
    const tokens = baseTokens();
    tokens.push(token('01-nov', 800, 60), token('26-ott', 200, 60), token('15-dic', 100, 95));
    expect(toIsoDate(findWeekStart(tokens, HEADER_Y, new Date(2026, 11, 13)))).toBe('2026-10-26');
  });

  it('throws when no date is above the headers', () => {
    const tokens = baseTokens();
    tokens.push(token('26-ott', 200, 95));
    expect(() => findWeekStart(tokens, HEADER_Y, new Date(2026, 11, 13))).toThrow(MissingDatesError);
  });
});
