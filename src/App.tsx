import { useEffect, useState } from 'react';
import { clock } from './domain/clock';
import type { Employee, ImportRecord } from './storage/types';
import { storage } from './storage/client';
import { employeeLabel } from './ui/employees';
import Onboarding from './ui/onboarding/Onboarding';
import RosterSetup from './ui/roster/RosterSetup';
import ExportPanel from './ui/export/ExportPanel';
import ImportFlow from './ui/import/ImportFlow';
import HomeView from './ui/views/HomeView';
import WeekView from './ui/views/WeekView';
import { cellsFor } from './ui/views/cells';

type View = 'home' | 'week' | 'settings' | 'import';

export default function App() {
  const [employees, setEmployees] = useState<Employee[] | undefined>(undefined);
  const [selection, setSelection] = useState<string | null | undefined>(undefined);
  const [imports, setImports] = useState<ImportRecord[]>([]);
  const [lastExportAt, setLastExportAt] = useState<string | null>(null);
  const [view, setView] = useState<View>('home');
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const snapshot = await storage().getSnapshot();
    setEmployees(snapshot.employees);
    setImports(snapshot.imports);
    setLastExportAt(snapshot.lastExportAt);
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        await storage().init();
        const snapshot = await storage().getSnapshot();
        if (cancelled) return;
        setEmployees(snapshot.employees);
        setSelection(snapshot.selection);
        setImports(snapshot.imports);
        setLastExportAt(snapshot.lastExportAt);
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
  const ownCells = cellsFor(imports, selection);

  return (
    <main className="shell">
      <header>
        <h1>Hippodome</h1>
        <p className="muted">{selected ? employeeLabel(selected) : selection}</p>
      </header>

      {error && <p className="error">{error}</p>}

      {view === 'import' ? (
        <ImportFlow
          employees={employees}
          selectedId={selection}
          onCancel={() => setView('home')}
          onSaved={async () => {
            await refresh();
            setView('home');
          }}
        />
      ) : view === 'week' ? (
        <>
          <WeekView employees={employees} imports={imports} selectedId={selection} now={clock.now()} />
          <nav className="row">
            <button type="button" onClick={() => setView('home')}>
              Torna ai turni
            </button>
          </nav>
        </>
      ) : view === 'home' ? (
        <>
          <HomeView cells={ownCells} now={clock.now()} />
          <nav className="row">
            <button type="button" className="primary" onClick={() => setView('import')}>
              Importa turni
            </button>
            <button type="button" onClick={() => setView('week')}>
              Settimana
            </button>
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
            hasData={imports.length > 0}
            onExported={setLastExportAt}
          />
          <nav className="row">
            <button type="button" onClick={() => setView('home')}>
              Torna ai turni
            </button>
          </nav>
        </>
      )}

      <footer className="muted">T-09/T-10/T-11 · offline-ready</footer>
    </main>
  );
}
