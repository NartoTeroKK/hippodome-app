import { homeState, type ShiftCell } from '../../domain/home';
import { cellLine, shortDay } from './format';

export default function HomeView({ cells, now }: { cells: ShiftCell[]; now: Date }) {
  const state = homeState(now, cells);

  return (
    <section className="card">
      <h2>Prossimo turno</h2>

      {state.mode === 'current' && (
        <>
          <p className="big">{cellLine(state.cell)}</p>
          <p className="muted">In corso · {shortDay(state.cell.date)}</p>
        </>
      )}

      {state.mode === 'next' && (
        <>
          <p className="big">{cellLine(state.cell)}</p>
          <p className="muted">{shortDay(state.cell.date)}</p>
          {state.before.length > 0 && (
            <ul className="rest">
              {state.before.map((cell) => (
                <li key={`${cell.date}-${cell.value}`}>
                  {shortDay(cell.date)} · {cell.value}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {state.mode === 'days' && (
        <>
          <ul className="rest">
            {state.days.map((cell) => (
              <li key={`${cell.date}-${cell.value}`}>
                {shortDay(cell.date)} · {cell.value}
              </li>
            ))}
          </ul>
          <p className="muted">Nessun turno futuro salvato: importa un nuovo foglio.</p>
        </>
      )}

      {state.mode === 'cta' && (
        <p className="placeholder">Nessun dato per oggi o i prossimi giorni. Importa il foglio turni.</p>
      )}
    </section>
  );
}
