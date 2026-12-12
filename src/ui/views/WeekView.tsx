import { useState } from 'react';
import { colleaguesFor } from '../../domain/time';
import { fortnightDates, moveWeeks, weekDates } from '../../domain/week';
import type { Employee, ImportRecord } from '../../storage/types';
import { employeeLabel } from '../employees';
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
  const own = new Map(cellsFor(imports, selectedId).map((cell) => [cell.date, cell]));
  const others = allCells(imports)
    .filter((cell) => cell.employeeId !== selectedId && cell.kind === 'shift' && cell.start && cell.end)
    .map((cell) => ({ employeeId: cell.employeeId, date: cell.date, start: cell.start, end: cell.end }));
  const labelOf = (id: string) => {
    const employee = employees.find((item) => item.id === id);
    return employee ? employeeLabel(employee) : id;
  };

  return (
    <section className="card">
      <div className="row week-head">
        <button type="button" onClick={() => setAnchor(moveWeeks(anchor, -1))}>
          ←
        </button>
        <strong>
          {shortDay(dates[0])} → {shortDay(dates[dates.length - 1])}
        </strong>
        <button type="button" onClick={() => setAnchor(moveWeeks(anchor, 1))}>
          →
        </button>
      </div>
      <div className="row">
        <button type="button" className={mode === 'week' ? 'primary' : ''} onClick={() => setMode('week')}>
          Settimana
        </button>
        <button type="button" className={mode === 'fortnight' ? 'primary' : ''} onClick={() => setMode('fortnight')}>
          Quindicina
        </button>
      </div>

      <ul className="week-list">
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
            <li key={date}>
              <span className="week-day">{shortDay(date)}</span>
              <span>{cell ? cellLine(cell) : '—'}</span>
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
          .map((item) => (
            <li key={item.id}>
              {shortDay(item.firstDate)} → {shortDay(item.lastDate)}
            </li>
          ))}
      </ul>
    </section>
  );
}
