import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ShiftCell } from '../../domain/home';
import HomeView from './HomeView';

const night: ShiftCell = {
  date: '2026-12-13',
  kind: 'shift',
  value: '',
  start: '20:00',
  end: '05:00',
};
const next: ShiftCell = {
  date: '2026-12-15',
  kind: 'shift',
  value: '',
  start: '08:00',
  end: '16:00',
};

describe('HomeView (AC-012)', () => {
  it('shows the overnight tail on today\'s rolling row', () => {
    const html = renderToString(
      <HomeView cells={[night, next]} now={new Date(2026, 11, 14, 1, 0)} />,
    );
    expect(html).toContain('Turno in corso');
    expect(html.replace(/<!-- -->/g, '')).toContain('fino alle 05:00');
  });

  it('labels the non-shift line without calling every word "riposo"', () => {
    const corso: ShiftCell = {
      date: '2026-12-15',
      kind: 'word',
      value: 'Corso',
      start: '',
      end: '',
    };
    const later: ShiftCell = {
      date: '2026-12-16',
      kind: 'shift',
      value: '',
      start: '08:00',
      end: '16:00',
    };
    const html = renderToString(
      <HomeView cells={[corso, later]} now={new Date(2026, 11, 14, 9, 0)} />,
    );
    expect(html).toContain('Prossimo turno');
    expect(html).toContain('Prossimo giorno non lavorativo');
    expect(html).toContain('Corso');
    expect(html).not.toContain('Prossimo riposo');
  });
});
