import { toIsoDate } from '../../domain/dates';
import { homeState, type ShiftCell } from '../../domain/home';
import { weekDates } from '../../domain/week';
import Banner from '../components/Banner';
import Button from '../components/Button';
import Card from '../components/Card';
import { cellLine, shortDay } from './format';
import { upcomingFrom } from './upcoming';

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
  const state = homeState(now, cells);
  const upcoming = upcomingFrom(now, cells);
  const today = toIsoDate(now);
  const restAlreadyListed = upcoming.nextRest
    ? upcoming.nextDays.some((cell) => cell.date === upcoming.nextRest?.date)
    : false;

  const byDate = new Map(cells.map((cell) => [cell.date, cell]));
  const thisWeek = weekDates(now);
  const hasWeekData = thisWeek.some((date) => byDate.has(date));

  const weekCard = (state.mode === 'current' || state.mode === 'next') && hasWeekData && (
    <Card title="Questa settimana">
      <ul className="week-home-list">
        {thisWeek.map((date) => {
          const cell = byDate.get(date);
          const isToday = date === today;
          return (
            <li key={date} className={isToday ? 'week-home-row is-today' : 'week-home-row'}>
              <span className="wh-date">
                {isToday && <span className="today-dot" aria-hidden="true" />}
                {shortDay(date)}
                {isToday && <span aria-hidden="true">· Oggi</span>}
              </span>
              <span className="wh-value">{cell ? <CellValue cell={cell} /> : '—'}</span>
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
          <p className="muted" style={{ fontSize: '1.0625rem' }}>
            {shortDay(state.cell.date)}
            {state.mode === 'current' ? ' · in corso' : ''}
          </p>

          {upcoming.nextDays.length > 0 && (
            <>
              <p className="hero-subhead">Prossimi giorni</p>
              <ul className="rest">
                {upcoming.nextDays.map((cell) => (
                  <li key={`${cell.date}-${cell.value}`}>
                    <span className="upcoming-date">{shortDay(cell.date)}</span>
                    <CellValue cell={cell} />
                  </li>
                ))}
              </ul>
            </>
          )}
          {upcoming.nextRest && !restAlreadyListed && (
            <p className="hero-rest">
              Prossimo riposo: {shortDay(upcoming.nextRest.date)} · <CellValue cell={upcoming.nextRest} />
            </p>
          )}
        </Card>
        {weekCard}
      </>
    );
  }

  if (state.mode === 'days') {
    return (
      <Card title="Prossimi giorni">
        <ul className="rest">
          {state.days.map((cell) => (
            <li key={`${cell.date}-${cell.value}`}>
              <span className="upcoming-date">{shortDay(cell.date)}</span>
              <CellValue cell={cell} />
            </li>
          ))}
        </ul>
        <p className="muted">Nessun turno futuro salvato: importa un nuovo foglio.</p>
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
