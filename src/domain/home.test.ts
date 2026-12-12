import { describe, expect, it } from 'vitest';
import { homeState, type ShiftCell } from './home';

const shift = (date: string, start: string, end: string): ShiftCell => ({
  date, kind: 'shift', value: '', start, end,
});
const word = (date: string, value: string): ShiftCell => ({
  date, kind: 'word', value, start: '', end: '',
});

describe('homeState (AC-012)', () => {
  it('shows an overnight shift as current after midnight', () => {
    const now = new Date(2026, 10, 3, 1, 0); // Tue 01:00
    const state = homeState(now, [shift('2026-11-02', '20:00', '05:00')]);
    expect(state.mode).toBe('current');
    if (state.mode === 'current') expect(state.cell.date).toBe('2026-11-02');
  });

  it('picks the next work shift and lists loaded rest days before it', () => {
    const now = new Date(2026, 10, 2, 9, 0); // Mon 09:00
    const state = homeState(now, [word('2026-11-02', 'Riposo'), shift('2026-11-03', '14:00', '21:00')]);
    expect(state.mode).toBe('next');
    if (state.mode === 'next') {
      expect(state.cell.date).toBe('2026-11-03');
      expect(state.before.map((c) => c.value)).toEqual(['Riposo']);
    }
  });

  it('falls back to upcoming rest/leave days plus CTA when no future shift exists', () => {
    const now = new Date(2026, 10, 4, 9, 0); // Wed 09:00
    const state = homeState(now, [
      shift('2026-11-02', '14:00', '21:00'),
      word('2026-11-04', 'Riposo'),
      word('2026-11-06', 'Ferie'),
    ]);
    expect(state.mode).toBe('days');
    if (state.mode === 'days') expect(state.days.map((d) => d.value)).toEqual(['Riposo', 'Ferie']);
  });

  it('shows CTA only when no data covers today or later', () => {
    const now = new Date(2026, 10, 10, 9, 0);
    expect(homeState(now, [shift('2026-11-02', '14:00', '21:00')]).mode).toBe('cta');
  });

  it('ignores rest days after the next shift when building the prefix', () => {
    const now = new Date(2026, 10, 2, 9, 0);
    const state = homeState(now, [
      shift('2026-11-03', '14:00', '21:00'),
      word('2026-11-04', 'Riposo'),
    ]);
    expect(state.mode).toBe('next');
    if (state.mode === 'next') expect(state.before).toEqual([]);
  });
});
