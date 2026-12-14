import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Employee } from '../../storage/types';
import type { Draft } from './draft';
import PreviewCard from './PreviewCard';

const employees: Employee[] = [
  { id: 'e1', name: 'Test Uno', match: 'uno', weeklyHours: 40 },
  { id: 'e2', name: 'Test Due', match: 'due', weeklyHours: 40 },
  { id: 'e3', name: 'Test Tre', match: 'tre', weeklyHours: 40 },
];

const dates = [
  '2026-12-14',
  '2026-12-15',
  '2026-12-16',
  '2026-12-17',
  '2026-12-18',
  '2026-12-19',
  '2026-12-20',
];

const draft: Draft = {
  id: 'd1',
  sourceName: 'foto.jpeg',
  dates,
  texts: {
    'e1|2026-12-14': '',
    'e2|2026-12-14': '08:00',
    'e3|2026-12-14': '',
  },
  overlaps: [],
  warnings: [],
  saved: false,
  imageUrl: 'blob:test',
  scores: {},
  ms: 1234,
  totalMs: 2345,
};

const render = () =>
  renderToString(
    <PreviewCard
      draft={draft}
      employees={employees}
      selectedId="e1"
      selectedLabel="Test Uno"
      disabled={false}
      onChange={() => {}}
      onSkip={() => {}}
    />,
  ).replace(/<!-- -->/g, '');

describe('PreviewCard (AC-008)', () => {
  it('renders the week title and per-draft blocking/unread counts', () => {
    const html = render();
    expect(html).toContain('Anteprima · settimana Lun 14/12 → Dom 20/12');
    expect(html).toContain('1 cella in questa settimana');
    expect(html).toContain('2 celle non lette');
    expect(html).toContain('Test Uno');
  });
});
