import { describe, expect, it } from 'vitest';
import { checkImageMeta, checkTokensCompat } from './compat';
import type { RosterLike, Token } from './extract';

const tok = (text: string, cx: number, cy: number, w = 60, h = 16): Token => ({
  text,
  box: [
    [cx - w / 2, cy - h / 2],
    [cx + w / 2, cy - h / 2],
    [cx + w / 2, cy + h / 2],
    [cx - w / 2, cy + h / 2],
  ],
});

const DAYS = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];
const headers = (count = 7): Token[] => DAYS.slice(0, count).map((d, i) => tok(d, 150 + i * 110, 100, 80));
const dateTok = () => tok('07-dic', 150, 60, 50);

const ROSTER: RosterLike[] = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'eta', 'theta'].map(
  (match, i) => ({ id: `e${i + 1}`, match }),
);
const rowToks = (count: number): Token[] =>
  ROSTER.slice(0, count).map((r, i) => tok(r.match, 40, 160 + i * 40, 60));

const NOW = new Date(2026, 11, 13);

describe('checkImageMeta (stage A)', () => {
  const base = { name: 'foto.jpeg', sizeBytes: 2_000_000, decodable: true };

  it('accepts a corpus-like landscape photo', () => {
    const v = checkImageMeta({ ...base, width: 1280, height: 960 });
    expect(v.ok).toBe(true);
    expect(v.reasons).toEqual([]);
    expect(v.warnings).toEqual([]);
  });

  it('rejects undecodable, portrait, tiny and oversize images', () => {
    expect(checkImageMeta({ ...base, decodable: false, width: 1280, height: 960 }).reasons).toContain('Immagine non leggibile');
    expect(checkImageMeta({ ...base, width: 960, height: 1280 }).reasons.join()).toContain('verticale');
    expect(checkImageMeta({ ...base, width: 500, height: 400 }).reasons.join()).toContain('Risoluzione troppo bassa');
    expect(checkImageMeta({ ...base, width: 4000, height: 3000, sizeBytes: 31 * 1024 * 1024 }).reasons.join()).toContain('troppo grande');
  });

  it('warns (but accepts) low-but-usable resolution', () => {
    const v = checkImageMeta({ ...base, width: 800, height: 600 });
    expect(v.ok).toBe(true);
    expect(v.warnings.join()).toContain('Risoluzione bassa');
  });
});

describe('checkTokensCompat (stage B)', () => {
  it('accepts a full sheet: headers + date row + 8 rows', () => {
    const v = checkTokensCompat([...headers(), dateTok(), ...rowToks(8)], ROSTER, NOW);
    expect(v.ok).toBe(true);
    expect(v.matchedRows).toBe(8);
    expect(v.missingDays).toEqual([]);
  });

  it('rejects when weekday headers are missing', () => {
    const v = checkTokensCompat([...headers(5), dateTok(), ...rowToks(8)], ROSTER, NOW);
    expect(v.ok).toBe(false);
    expect(v.missingDays).toEqual(['sabato', 'domenica']);
    expect(v.reasons.join()).toContain('Sabato');
  });

  it('rejects when the date row is missing', () => {
    const v = checkTokensCompat([...headers(), ...rowToks(8)], ROSTER, NOW);
    expect(v.ok).toBe(false);
    expect(v.reasons.join()).toContain('Data della settimana');
  });

  it('rejects <2 rows and warns on 2-3 rows', () => {
    const filler = [tok('foo', 700, 300), tok('bar', 720, 340)];
    const few = checkTokensCompat([...headers(), dateTok(), ...rowToks(1), ...filler], ROSTER, NOW);
    expect(few.ok).toBe(false);
    expect(few.matchedRows).toBe(1);

    const warn = checkTokensCompat([...headers(), dateTok(), ...rowToks(3)], ROSTER, NOW);
    expect(warn.ok).toBe(true);
    expect(warn.warnings.join()).toContain('solo 3 righe');
  });

  it('rejects token-less images', () => {
    const v = checkTokensCompat([tok('ciao', 10, 10)], ROSTER, NOW);
    expect(v.ok).toBe(false);
    expect(v.reasons.join()).toContain('Nessun testo');
  });
});
