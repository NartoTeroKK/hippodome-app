import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Employee, ImportRecord } from '../../storage/types';
import CalendarView from './CalendarView';

const employees: Employee[] = [
  { id: 'e1', name: 'Test Uno', match: 'uno', weeklyHours: 40 },
  { id: 'e2', name: 'Test Due', match: 'due', weeklyHours: 40 },
  { id: 'e3', name: 'Test Tre', match: 'tre', weeklyHours: 40 },
];

const imports: ImportRecord[] = [
  {
    id: 1,
    firstDate: '2026-12-14',
    lastDate: '2026-12-20',
    createdAt: '2026-12-13T10:00:00.000Z',
    cells: [
      { employeeId: 'e1', date: '2026-12-14', kind: 'shift', value: '', start: '08:00', end: '16:00' },
      { employeeId: 'e1', date: '2026-12-15', kind: 'word', value: 'Riposo', start: '', end: '' },
      { employeeId: 'e2', date: '2026-12-14', kind: 'shift', value: '', start: '14:00', end: '22:00' },
      { employeeId: 'e3', date: '2026-12-14', kind: 'shift', value: '', start: '16:00', end: '22:00' },
    ],
  },
];

describe('CalendarView (AC-013/AC-014)', () => {
  it('renders the week, the own shift and the colleague notes', () => {
    const html = renderToString(
      <CalendarView
        employees={employees}
        imports={imports}
        selectedId="e1"
        now={new Date(2026, 11, 14, 9, 0)}
      />,
    ).replace(/<!-- -->/g, '');

    expect(html).toContain('Lun 14/12 → Dom 20/12');
    expect(html).toContain('08:00 – 16:00');
    expect(html).toContain('con Test Due · dalle 14:00');
    expect(html).toContain('Cambio con Test Tre · 16:00');
  });
});
