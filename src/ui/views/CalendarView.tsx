import { useState } from 'react';
import { colleaguesFor, intervalFor, type Interval } from '../../domain/time';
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
import { annotateColleagues, clockLabel, type ColleagueNote } from './colleagues';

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

/**
 * Duration blocks for the tapped day on a [earliest-start, latest-end]
 * window. Decorative (aria-hidden): the colleague lines above carry the
 * same information in text, so meaning never relies on colour/position.
 */
function DayTimeline({
  ownLabel,
  ownInterval,
  notes,
}: {
  ownLabel: string;
  ownInterval: Interval;
  notes: ColleagueNote[];
}) {
  const rows = [
    { key: 'own', label: ownLabel, start: ownInterval.start, end: ownInterval.end, own: true },
    ...notes.map((note) => ({
      key: note.employeeId,
      label: note.label,
      start: note.start,
      end: note.end,
      own: false,
    })),
  ];
  const windowStart = Math.min(...rows.map((row) => row.start.getTime()));
  const windowEnd = Math.max(...rows.map((row) => row.end.getTime()));
  const span = Math.max(windowEnd - windowStart, 1);
  const pct = (ms: number) => ((ms - windowStart) / span) * 100;

  return (
    <div className="day-timeline" aria-hidden="true">
      {rows.map((row) => (
        <div key={row.key} className="tl-row">
          <span className="tl-name">{row.label}</span>
          <span className="tl-track">
            <span
              className={row.own ? 'tl-bar tl-own' : 'tl-bar'}
              style={{
                left: `${pct(row.start.getTime()).toFixed(2)}%`,
                width: `${(((row.end.getTime() - row.start.getTime()) / span) * 100).toFixed(2)}%`,
              }}
            />
          </span>
        </div>
      ))}
      <div className="tl-axis">
        <span />
        <span className="tl-axis-times">
          <span>{clockLabel(new Date(windowStart))}</span>
          <span>{clockLabel(new Date(windowEnd))}</span>
        </span>
      </div>
    </div>
  );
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
  const ownInterval =
    selectedCell?.kind === 'shift' && selectedCell.start && selectedCell.end
      ? intervalFor(selected, selectedCell.start, selectedCell.end)
      : null;
  const colleagueNotes: ColleagueNote[] =
    ownInterval && selectedCell?.kind === 'shift' && selectedCell.start && selectedCell.end
      ? annotateColleagues(
          ownInterval,
          colleaguesFor(
            { employeeId: selectedId, date: selected, start: selectedCell.start, end: selectedCell.end },
            others,
          ),
          labelOf,
        )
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
        aria-current={date === today ? 'date' : undefined}
        aria-label={`${shortDay(date)}: ${daySummary(cell)}`}
        onClick={() => setSelected(date)}
      >
        {mode === 'week' && <span className="cal-weekday">{WEEKDAYS_IT[weekdayIndex]}</span>}
        <span className="cal-daynum">{Number(date.slice(8))}</span>
        {mini && (
          <span className={cell?.kind === 'word' ? 'cal-mini cal-mini-rest' : 'cal-mini'}>{mini}</span>
        )}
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
        {colleagueNotes.length > 0 && ownInterval && (
          <>
            <ul className="colleague-lines">
              {colleagueNotes.map((note) => (
                <li key={note.employeeId} className="muted">
                  {note.text}
                </li>
              ))}
            </ul>
            <DayTimeline
              ownLabel={labelOf(selectedId)}
              ownInterval={ownInterval}
              notes={colleagueNotes}
            />
          </>
        )}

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
