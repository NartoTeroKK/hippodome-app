import { useState } from 'react';
import { colleaguesFor } from '../../domain/time';
import { toIsoDate } from '../../domain/dates';
import { moveWeeks, weekDates } from '../../domain/week';
import type { Cell, Employee, ImportRecord } from '../../storage/types';
import { employeeLabel } from '../employees';
import Button from '../components/Button';
import Card from '../components/Card';
import SegmentedControl from '../components/SegmentedControl';
import { addMonths, miniLabel, monthGrid, monthTitle, WEEKDAYS_IT } from './calendar';
import { allCells, cellsFor } from './cells';
import { cellLine, shortDay } from './format';
import { dedupeHistory } from './history';

type Props = {
  employees: Employee[];
  imports: ImportRecord[];
  selectedId: string;
  now: Date;
};

type Mode = 'week' | 'month';

function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function daySummary(cell: Cell | undefined): string {
  if (!cell) return 'nessun dato';
  if (cell.kind === 'shift') return cellLine(cell);
  if (cell.kind === 'word') return cell.value;
  return 'non letto';
}

export default function CalendarView({ employees, imports, selectedId, now }: Props) {
  const today = toIsoDate(now);
  const [anchor, setAnchor] = useState(() => now);
  const [mode, setMode] = useState<Mode>('week');
  const [selected, setSelected] = useState(today);

  const own = new Map(cellsFor(imports, selectedId).map((cell) => [cell.date, cell]));
  const others = allCells(imports)
    .filter((cell) => cell.employeeId !== selectedId && cell.kind === 'shift' && cell.start && cell.end)
    .map((cell) => ({ employeeId: cell.employeeId, date: cell.date, start: cell.start, end: cell.end }));
  const labelOf = (id: string) => {
    const employee = employees.find((item) => item.id === id);
    return employee ? employeeLabel(employee) : id;
  };

  const week = weekDates(anchor);
  const grid = monthGrid(anchor);
  const visibleDates = mode === 'week' ? week : grid.filter((d): d is string => d !== null);

  function move(delta: number) {
    const next = mode === 'week' ? moveWeeks(anchor, delta) : addMonths(anchor, delta);
    setAnchor(next);
    const dates = mode === 'week' ? weekDates(next) : monthGrid(next).filter((d): d is string => d !== null);
    setSelected(dates.includes(today) ? today : dates[0]);
  }

  function changeMode(next: Mode) {
    setMode(next);
    setAnchor(parseDate(selected));
  }

  const selectedCell = own.get(selected);
  const colleagues =
    selectedCell?.kind === 'shift' && selectedCell.start && selectedCell.end
      ? colleaguesFor(
          { employeeId: selectedId, date: selected, start: selectedCell.start, end: selectedCell.end },
          others,
        ).map((item) => labelOf(item.employeeId))
      : [];

  const title =
    mode === 'week' ? `${shortDay(week[0])} → ${shortDay(week[week.length - 1])}` : monthTitle(anchor);
  const moveLabel = mode === 'week' ? 'Settimana' : 'Mese';

  function renderCell(date: string, weekdayIndex: number) {
    const cell = own.get(date);
    const mini = miniLabel(cell);
    const classes = [
      'cal-cell',
      date === today ? 'cal-today' : '',
      date === selected ? 'cal-selected' : '',
    ]
      .filter(Boolean)
      .join(' ');
    return (
      <button
        key={date}
        type="button"
        className={classes}
        aria-pressed={date === selected}
        aria-label={`${shortDay(date)}: ${daySummary(cell)}`}
        onClick={() => setSelected(date)}
      >
        {mode === 'week' && <span className="cal-weekday">{WEEKDAYS_IT[weekdayIndex]}</span>}
        <span className="cal-daynum">{Number(date.slice(8))}</span>
        {mini && (
          <span className={cell?.kind === 'word' ? 'cal-mini cal-mini-rest' : 'cal-mini'}>{mini}</span>
        )}
        {date === today && <span className="cal-today-dot" aria-hidden="true" />}
      </button>
    );
  }

  return (
    <>
      <Card>
        <div className="row week-head">
          <Button variant="ghost" aria-label={`${moveLabel} precedente`} onClick={() => move(-1)}>
            ‹
          </Button>
          <strong>{title}</strong>
          <Button variant="ghost" aria-label={`${moveLabel} successiva`} onClick={() => move(1)}>
            ›
          </Button>
        </div>
        <div className="row" style={{ marginTop: 'var(--space-2)' }}>
          <SegmentedControl
            label="Vista calendario"
            options={[
              { value: 'week', label: 'Settimana' },
              { value: 'month', label: 'Mese' },
            ]}
            value={mode}
            onChange={changeMode}
          />
        </div>

        {mode === 'month' && (
          <div className="cal-weekdays" aria-hidden="true">
            {WEEKDAYS_IT.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>
        )}

        <div className={mode === 'week' ? 'cal-strip' : 'cal-grid'} role="group" aria-label={title}>
          {mode === 'month'
            ? grid.map((date, i) =>
                date ? renderCell(date, i % 7) : <span key={`blank-${i}`} className="cal-blank" aria-hidden="true" />,
              )
            : week.map((date, i) => renderCell(date, i))}
        </div>
      </Card>

      <Card>
        <h2>{shortDay(selected)}{selected === today ? ' · Oggi' : ''}</h2>
        {selectedCell ? (
          selectedCell.kind === 'word' ? (
            <p className="detail-value">
              <span className="chip chip-rest">{selectedCell.value}</span>
            </p>
          ) : (
            <p className="detail-value">{cellLine(selectedCell)}</p>
          )
        ) : (
          <p className="muted">Nessun dato per questo giorno.</p>
        )}
        {colleagues.length > 0 && <p className="muted">con {colleagues.join(', ')}</p>}

        <h3>Storico</h3>
        <ul className="history">
          {imports.length === 0 && <li className="muted">Nessun import</li>}
          {dedupeHistory(imports).map((item) => (
            <li key={item.id}>
              {shortDay(item.firstDate)} → {shortDay(item.lastDate)}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
