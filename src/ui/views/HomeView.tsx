import { homeState, type ShiftCell } from '../../domain/home';
import Banner from '../components/Banner';
import Button from '../components/Button';
import Card from '../components/Card';
import { cellLine, shortDay } from './format';
import { upcomingFrom } from './upcoming';

type Props = {
  cells: ShiftCell[];
  now: Date;
  onImport?: () => void;
};

function CellValue({ cell }: { cell: ShiftCell }) {
  if (cell.kind === 'word') {
    return <span className="chip chip-rest">{cell.value}</span>;
  }
  return <>{cellLine(cell)}</>;
}

export default function HomeView({ cells, now, onImport }: Props) {
  const state = homeState(now, cells);
  const upcoming = upcomingFrom(now, cells);
  const restAlreadyListed = upcoming.nextRest
    ? upcoming.nextDays.some((cell) => cell.date === upcoming.nextRest?.date)
    : false;

  if (state.mode === 'current' || state.mode === 'next') {
    return (
      <Card className="hero-card">
        <p className="hero-kicker">{state.mode === 'current' ? 'Turno in corso' : 'Prossimo turno'}</p>
        <p className="big">{cellLine(state.cell)}</p>
        <p className="muted">
          {shortDay(state.cell.date)}
          {state.mode === 'current' ? ' · in corso' : ''}
        </p>

        {upcoming.nextDays.length > 0 && (
          <>
            <p className="hero-subhead">Prossimi giorni</p>
            <ul className="rest">
              {upcoming.nextDays.map((cell) => (
                <li key={`${cell.date}-${cell.value}`}>
                  {shortDay(cell.date)} · <CellValue cell={cell} />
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
    );
  }

  if (state.mode === 'days') {
    return (
      <Card title="Prossimi giorni">
        <ul className="rest">
          {state.days.map((cell) => (
            <li key={`${cell.date}-${cell.value}`}>
              {shortDay(cell.date)} · <CellValue cell={cell} />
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
