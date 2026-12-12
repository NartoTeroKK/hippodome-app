import { useEffect, useState } from 'react';
import type { Employee } from './storage/types';
import { storage } from './storage/client';
import { employeeLabel } from './ui/employees';
import Onboarding from './ui/onboarding/Onboarding';
import RosterSetup from './ui/roster/RosterSetup';
import ExportPanel from './ui/export/ExportPanel';

type View = 'home' | 'settings';

export default function App() {
  const [employees, setEmployees] = useState<Employee[] | undefined>(undefined);
  const [selection, setSelection] = useState<string | null | undefined>(undefined);
  const [lastExportAt, setLastExportAt] = useState<string | null>(null);
  const [importsCount, setImportsCount] = useState(0);
  const [view, setView] = useState<View>('home');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        await storage().init();
        const snapshot = await storage().getSnapshot();
        if (cancelled) return;
        setEmployees(snapshot.employees);
        setSelection(snapshot.selection);
        setLastExportAt(snapshot.lastExportAt);
        setImportsCount(snapshot.imports.length);
      } catch (caught) {
        if (cancelled) return;
        setError(caught instanceof Error ? caught.message : String(caught));
        setEmployees([]);
        setSelection(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function choose(employeeId: string) {
    try {
      await storage().setSelection(employeeId);
      setSelection(employeeId);
      setView('home');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  }

  if (employees === undefined || selection === undefined) {
    return (
      <main className="shell">
        <p className="muted">Caricamento…</p>
        {error && <p className="error">{error}</p>}
      </main>
    );
  }

  if (employees.length === 0) {
    return <RosterSetup onLoaded={(entries) => setEmployees(entries)} />;
  }

  if (selection === null) {
    return <Onboarding employees={employees} onSelect={choose} />;
  }

  const selected = employees.find((employee) => employee.id === selection);

  return (
    <main className="shell">
      <header>
        <h1>Hippodome</h1>
        <p className="muted">{selected ? employeeLabel(selected) : selection}</p>
      </header>

      {error && <p className="error">{error}</p>}

      {view === 'home' ? (
        <>
          <section className="card">
            <h2>Prossimo turno</h2>
            <p className="placeholder">
              {importsCount ? 'Turni salvati · vista in arrivo' : 'Nessun turno importato'}
            </p>
            <button type="button" className="primary" disabled>
              Importa turni
            </button>
            <p className="muted">L'import arriva con il flusso T-08.</p>
          </section>
          <nav className="row">
            <button type="button" onClick={() => setView('settings')}>
              Impostazioni
            </button>
          </nav>
        </>
      ) : (
        <>
          <section className="card">
            <h2>Chi sei</h2>
            <select value={selection} onChange={(event) => void choose(event.target.value)}>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employeeLabel(employee)}
                </option>
              ))}
            </select>
            <p className="muted">Il cambio è immediato e non richiede un nuovo import.</p>
          </section>
          <ExportPanel
            lastExportAt={lastExportAt}
            hasData={importsCount > 0}
            onExported={setLastExportAt}
          />
          <nav className="row">
            <button type="button" onClick={() => setView('home')}>
              Torna ai turni
            </button>
          </nav>
        </>
      )}

      <footer className="muted">Scaffold T-05/T-07/T-12 · offline-ready</footer>
    </main>
  );
}
