import { useMemo } from 'react';
import { toIsoDate } from '../../domain/dates';
import { homeState, type ShiftCell } from '../../domain/home';
import Banner from '../components/Banner';
import Button from '../components/Button';
import Card from '../components/Card';
import { cellLine, shortDay } from './format';
import { next7Dates, overnightTail, upcomingFrom } from './upcoming';

type Props = {
  cells: ShiftCell[];
  now: Date;
  onImport?: () => void;
  onOpenCalendar?: () => void;
};

function CellValue({ cell }: { cell: ShiftCell }) {
  if (cell.kind === 'word') {
    return <span className="chip chip-rest">{cell.value}</span>;
  }
  return <>{cellLine(cell)}</>;
}

export default function HomeView({ cells, now, onImport, onOpenCalendar }: Props) {
  const state = useMemo(() => homeState(now, cells), [now, cells]);
  const upcoming = useMemo(() => upcomingFrom(now, cells), [now, cells]);
  const today = toIsoDate(now);

  const byDate = useMemo(() => new Map(cells.map((cell) => [cell.date, cell])), [cells]);
  const next7 = useMemo(() => next7Dates(now), [now]);
  const next7Rows = useMemo(
    () =>
      next7.map((date) => ({
        date,
        cell: byDate.get(date) ?? overnightTail(cells, date, now),
      })),
    [next7, byDate, cells, now],
  );
  const hasWeekData = useMemo(() => next7Rows.some((row) => row.cell), [next7Rows]);

  const weekCard = (state.mode === 'current' || state.mode === 'next') && hasWeekData && (
    <Card title="Prossimi 7 giorni">
      <ul className="week-home-list">
        {next7Rows.map(({ date, cell }) => {
          const isToday = date === today;
          const isTail = Boolean(cell && cell.date !== date);
          return (
            <li key={date} className={isToday ? 'week-home-row is-today' : 'week-home-row'}>
              <span className="wh-date">
                {shortDay(date)}
                {isToday && <span aria-hidden="true">· Oggi</span>}
              </span>
              <span className="wh-value">
                {cell ? (
                  isTail ? (
                    <span className="wh-tail">fino alle {cell.end}</span>
                  ) : (
                    <CellValue cell={cell} />
                  )
                ) : (
                  '—'
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {onOpenCalendar && (
        <p className="row" style={{ marginTop: 'var(--space-3)' }}>
          <Button variant="ghost" onClick={onOpenCalendar}>
            Apri calendario
          </Button>
        </p>
      )}
    </Card>
  );

  if (state.mode === 'current' || state.mode === 'next') {
    return (
      <>
        <Card className="hero-card">
          <p className="hero-kicker">{state.mode === 'current' ? 'Turno in corso' : 'Prossimo turno'}</p>
          <p className="big">{cellLine(state.cell)}</p>
          <p className="hero-day">
            {shortDay(state.cell.date)}
            {state.mode === 'current' ? ' · in corso' : ''}
          </p>

          {upcoming.nextRest && (
            <p className="hero-rest">
              Prossimo giorno non lavorativo: {shortDay(upcoming.nextRest.date)} · <CellValue cell={upcoming.nextRest} />
            </p>
          )}
        </Card>
        {weekCard}
      </>
    );
  }

  if (state.mode === 'days') {
    const shownDays = state.days.slice(0, 7);
    const hiddenDays = state.days.length - shownDays.length;
    return (
      <Card title="Prossimi giorni">
        <ul className="rest">
          {shownDays.map((cell) => (
            <li key={`${cell.date}-${cell.value}`}>
              <span className="upcoming-date">{shortDay(cell.date)}</span>
              <CellValue cell={cell} />
            </li>
          ))}
        </ul>
        {hiddenDays > 0 && <p className="muted">+{hiddenDays} altre giornate.</p>}
        <p className="muted">Nessun turno futuro salvato: importa un nuovo foglio.</p>
        <div className="row" style={{ marginTop: 'var(--space-3)' }}>
          {onImport && (
            <Button variant="primary" onClick={onImport}>
              Importa turni
            </Button>
          )}
          {onOpenCalendar && (
            <Button variant="ghost" onClick={onOpenCalendar}>
              Apri calendario
            </Button>
          )}
        </div>
      </Card>
    );
  }

  return (
    <Card title="Prossimo turno">
      <Banner tone="info">Nessun dato per oggi o i prossimi giorni. Importa il foglio turni.</Banner>
      {onImport && (
        <p className="row" style={{ marginTop: 'var(--space-3)' }}>
          <Button variant="primary" onClick={onImport}>
            Importa turni
          </Button>
        </p>
      )}
    </Card>
  );
}
