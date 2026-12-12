import { useState } from 'react';
import { colleaguesFor } from '../../domain/time';
import { toIsoDate } from '../../domain/dates';
import { fortnightDates, moveWeeks, weekDates } from '../../domain/week';
import type { Employee, ImportRecord } from '../../storage/types';
import { employeeLabel } from '../employees';
import Button from '../components/Button';
import Card from '../components/Card';
import SegmentedControl from '../components/SegmentedControl';
import { allCells, cellsFor } from './cells';
import { cellLine, shortDay } from './format';

type Props = {
  employees: Employee[];
  imports: ImportRecord[];
  selectedId: string;
  now: Date;
};

export default function WeekView({ employees, imports, selectedId, now }: Props) {
  const [anchor, setAnchor] = useState(() => now);
  const [mode, setMode] = useState<'week' | 'fortnight'>('week');

  const dates = mode === 'week' ? weekDates(anchor) : fortnightDates(anchor);
  const today = toIsoDate(now);
  const own = new Map(cellsFor(imports, selectedId).map((cell) => [cell.date, cell]));
  const others = allCells(imports)
    .filter((cell) => cell.employeeId !== selectedId && cell.kind === 'shift' && cell.start && cell.end)
    .map((cell) => ({ employeeId: cell.employeeId, date: cell.date, start: cell.start, end: cell.end }));
  const labelOf = (id: string) => {
    const employee = employees.find((item) => item.id === id);
    return employee ? employeeLabel(employee) : id;
  };

  return (
    <Card>
      <div className="row week-head">
        <Button variant="ghost" aria-label="Settimana precedente" onClick={() => setAnchor(moveWeeks(anchor, -1))}>
          ‹
        </Button>
        <strong>
          {shortDay(dates[0])} → {shortDay(dates[dates.length - 1])}
        </strong>
        <Button variant="ghost" aria-label="Settimana successiva" onClick={() => setAnchor(moveWeeks(anchor, 1))}>
          ›
        </Button>
      </div>
      <div className="row" style={{ marginTop: 'var(--space-2)' }}>
        <SegmentedControl
          label="Periodo"
          options={[
            { value: 'week', label: 'Settimana' },
            { value: 'fortnight', label: 'Quindicina' },
          ]}
          value={mode}
          onChange={setMode}
        />
      </div>

      <ul className="week-list week-grid">
        {dates.map((date) => {
          const cell = own.get(date);
          const colleagues =
            cell?.kind === 'shift' && cell.start && cell.end
              ? colleaguesFor(
                  { employeeId: selectedId, date, start: cell.start, end: cell.end },
                  others,
                ).map((item) => labelOf(item.employeeId))
              : [];
          return (
            <li key={date} className={date === today ? 'day-card day-card-today' : 'day-card'}>
              <span className="week-day">{shortDay(date)}</span>
              <span>{cell ? (cell.kind === 'shift' ? <strong>{cellLine(cell)}</strong> : cellLine(cell)) : '—'}</span>
              {colleagues.length > 0 && (
                <span className="colleagues">con {colleagues.join(', ')}</span>
              )}
            </li>
          );
        })}
      </ul>

      <h3>Storico</h3>
      <ul className="history">
        {imports.length === 0 && <li className="muted">Nessun import</li>}
        {[...imports]
          .sort((a, b) => b.firstDate.localeCompare(a.firstDate))
          .filter((item, index, arr) => arr.findIndex((o) => o.firstDate === item.firstDate && o.lastDate === item.lastDate) === index)
          .map((item) => (
            <li key={item.id}>
              {shortDay(item.firstDate)} → {shortDay(item.lastDate)}
            </li>
          ))}
      </ul>
    </Card>
  );
}
