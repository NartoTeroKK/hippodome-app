import { useCallback, useMemo, useState } from 'react';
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

  const own = useMemo(
    () => new Map(cellsFor(imports, selectedId).map((cell) => [cell.date, cell])),
    [imports, selectedId],
  );
  const others = useMemo(
    () =>
      allCells(imports)
        .filter(
          (cell) =>
            cell.employeeId !== selectedId && cell.kind === 'shift' && cell.start && cell.end,
        )
        .map((cell) => ({ employeeId: cell.employeeId, date: cell.date, start: cell.start, end: cell.end })),
    [imports, selectedId],
  );
  const employeeById = useMemo(
    () => new Map(employees.map((employee) => [employee.id, employee])),
    [employees],
  );
  const labelOf = useCallback(
    (id: string) => {
      const employee = employeeById.get(id);
      return employee ? employeeLabel(employee) : id;
    },
    [employeeById],
  );

  const week = useMemo(() => weekDates(anchor), [anchor]);
  const grid = useMemo(() => monthGrid(anchor), [anchor]);
  const visibleDates = useMemo(
    () => (mode === 'week' ? week : grid.filter((d): d is string => d !== null)),
    [mode, week, grid],
  );
  const hasMissing = useMemo(
    () => visibleDates.some((date) => !own.has(date)),
    [visibleDates, own],
  );

  function goToday() {
    setAnchor(now);
    setSelected(today);
  }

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
  const ownInterval = useMemo(
    () =>
      selectedCell?.kind === 'shift' && selectedCell.start && selectedCell.end
        ? intervalFor(selected, selectedCell.start, selectedCell.end)
        : null,
    [selected, selectedCell],
  );
  const colleagueNotes = useMemo<ColleagueNote[]>(
    () =>
      ownInterval && selectedCell?.kind === 'shift' && selectedCell.start && selectedCell.end
        ? annotateColleagues(
            ownInterval,
            colleaguesFor(
              { employeeId: selectedId, date: selected, start: selectedCell.start, end: selectedCell.end },
              others,
            ),
            labelOf,
          )
        : [],
    [ownInterval, selectedCell, selectedId, selected, others, labelOf],
  );

  const title =
    mode === 'week' ? `${shortDay(week[0])} → ${shortDay(week[week.length - 1])}` : monthTitle(anchor);
  const moveLabel = mode === 'week' ? 'Settimana' : 'Mese';

  function renderCell(date: string, weekdayIndex: number) {
    const cell = own.get(date);
    const mini = miniLabel(cell);
    const summary = daySummary(cell);
    const weekday = WEEKDAYS_IT[weekdayIndex];
    const day = Number(date.slice(8));
    const classes = [
      'cal-cell',
      date === today ? 'cal-today' : '',
      date === selected ? 'cal-selected' : '',
      cell ? '' : 'cal-missing',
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
        onClick={() => setSelected(date)}
      >
        {mode === 'week' && <span className="cal-weekday">{weekday}</span>}
        {' '}
        <span className="cal-daynum">{day}</span>
        {cell ? (
          mini && (
            <>
              {' '}
              {cell.kind === 'shift' && mini.includes(':') ? (
                <span className="cal-mini cal-mini-long">
                  {mini.split('–').map((part, index) => (
                    <span key={`${part}-${index}`}>{part}</span>
                  ))}
                </span>
              ) : (
                <span className={cell.kind === 'word' ? 'cal-mini cal-mini-rest' : 'cal-mini'}>
                  {mini}
                </span>
              )}
            </>
          )
        ) : (
          <>
            {' '}
            <span className="cal-mini cal-mini-missing">–</span>
          </>
        )}
        {/* Visible text stays the accessible-name source; full times are hidden text. */}
        <span className="sr-only">{mini === summary ? '' : `: ${summary}`}</span>
      </button>
    );
  }

  return (
    <>
      <Card className="cal-card">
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
          <Button variant="ghost" onClick={goToday}>
            Oggi
          </Button>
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
        {hasMissing && <p className="muted cal-legend">– giorno non importato</p>}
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
      </Card>
    </>
  );
}
