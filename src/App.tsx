import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { clock } from './domain/clock';
import type { Employee, ImportRecord, StorageSnapshot } from './storage/types';
import { storage } from './storage/client';
import { employeeLabel } from './ui/employees';
import Onboarding from './ui/onboarding/Onboarding';
import HomeView from './ui/views/HomeView';
import { cellsFor } from './ui/views/cells';
import { shortDay } from './ui/views/format';
import { dedupeHistory } from './ui/views/history';
import { exportReminder } from './ui/export/reminder';
import Banner from './ui/components/Banner';
import Button from './ui/components/Button';
import Card from './ui/components/Card';
import LoadingState from './ui/components/LoadingState';
import LogoMark from './ui/components/LogoMark';
import SegmentedControl from './ui/components/SegmentedControl';
import TabBar, { type TabId } from './ui/components/TabBar';
import { uiErrorMessage } from './ui/errors';
import { parseThemePref, resolveTheme, THEME_STORAGE_KEY, type ThemePref } from './ui/theme';

const CalendarView = lazy(() => import('./ui/views/CalendarView'));
const ImportFlow = lazy(() => import('./ui/import/ImportFlow'));
const RosterSetup = lazy(() => import('./ui/roster/RosterSetup'));
const ExportPanel = lazy(() => import('./ui/export/ExportPanel'));

type View = 'home' | 'calendar' | 'settings' | 'import';

export default function App() {
  const [employees, setEmployees] = useState<Employee[] | undefined>(undefined);
  const [selection, setSelection] = useState<string | null | undefined>(undefined);
  const [imports, setImports] = useState<ImportRecord[]>([]);
  const [lastExportAt, setLastExportAt] = useState<string | null>(null);
  const [view, setView] = useState<View>('home');
  const [error, setError] = useState<string | null>(null);
  const [initError, setInitError] = useState<string | null>(null);
  const [importDirty, setImportDirty] = useState(false);
  const [themePref, setThemePref] = useState<ThemePref>(() => {
    try {
      return parseThemePref(localStorage.getItem(THEME_STORAGE_KEY));
    } catch {
      return 'system';
    }
  });

  // One instant per render: Home, Calendar and the export banner must agree.
  const now = clock.now();
  const selected = useMemo(
    () => employees?.find((employee) => employee.id === selection) ?? null,
    [employees, selection],
  );
  const ownCells = useMemo(
    () => (selection ? cellsFor(imports, selection) : []),
    [imports, selection],
  );
  const importedWeeks = useMemo(() => dedupeHistory(imports), [imports]);
  const importedSummary = useMemo(() => {
    if (!importedWeeks.length) return null;
    let from = importedWeeks[0].firstDate;
    let to = importedWeeks[0].lastDate;
    for (const week of importedWeeks) {
      if (week.firstDate < from) from = week.firstDate;
      if (week.lastDate > to) to = week.lastDate;
    }
    return { count: importedWeeks.length, from, to };
  }, [importedWeeks]);
  const lastExportLabel = useMemo(
    () => (lastExportAt ? new Date(lastExportAt).toLocaleDateString('it-IT') : 'mai'),
    [lastExportAt],
  );
  const exportNotice = exportReminder(lastExportAt, imports.length > 0, now);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    function apply() {
      const resolved = resolveTheme(themePref, mq.matches);
      document.documentElement.dataset.theme = resolved;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#101b2e' : '#f6f7fb');
    }
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [themePref]);

  function changeTheme(pref: ThemePref) {
    setThemePref(pref);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, pref);
    } catch {
      // storage unavailable: choice applies for this session only
    }
  }

  // Tabs are separate views in one document: start each at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  // Re-render the hero/list while the app stays open (AC-012): the clock
  // must cross midnight and a resumed PWA must not show a finished shift.
  const [, setTick] = useState(0);
  useEffect(() => {
    const tick = () => setTick((value) => value + 1);
    const timer = window.setInterval(tick, 60_000);
    const onVisibility = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  function applySnapshot(snapshot: StorageSnapshot) {
    setEmployees(snapshot.employees);
    setSelection(snapshot.selection);
    setImports(snapshot.imports);
    setLastExportAt(snapshot.lastExportAt);
  }

  async function refresh() {
    applySnapshot(await storage().getSnapshot());
  }

  /** Full reload after a restore: the backup can change roster/selection too. */
  async function reloadAll() {
    applySnapshot(await storage().getSnapshot());
    setInitError(null);
    setView('home');
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const snapshot = await storage().init();
        if (cancelled) return;
        applySnapshot(snapshot);
      } catch (caught) {
        if (cancelled) return;
        setInitError(uiErrorMessage(caught));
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
      setError(uiErrorMessage(caught));
    }
  }

  if (employees === undefined || selection === undefined) {
    return (
      <main className="shell">
        <LoadingState />
        {error && <Banner tone="error">{error}</Banner>}
      </main>
    );
  }

  if (initError) {
    return (
      <main className="shell">
        <header className="app-header splash-header">
          <LogoMark size={56} className="logo-splash" />
          <h1>Hippodome</h1>
          <p className="muted">I dati sul telefono non sono accessibili.</p>
        </header>
        <Card title="Archivio non disponibile">
          <Banner tone="error">{initError}</Banner>
          <p className="muted">
            Puoi riprovare. Se il problema continua, non cancellare i dati del sito.
          </p>
          <p className="row" style={{ marginTop: 'var(--space-3)' }}>
            <Button variant="primary" onClick={() => window.location.reload()}>
              Ricarica
            </Button>
          </p>
        </Card>
      </main>
    );
  }

  if (employees.length === 0) {
    return (
      <Suspense
        fallback={
          <main className="shell">
            <LoadingState />
          </main>
        }
      >
        <RosterSetup onLoaded={(entries) => setEmployees(entries)} onRestored={reloadAll} />
      </Suspense>
    );
  }

  if (selection === null) {
    return <Onboarding employees={employees} onSelect={choose} error={error ?? undefined} />;
  }

  const employeeName = selected ? employeeLabel(selected) : selection;

  function selectTab(id: TabId) {
    if (
      view === 'import' &&
      importDirty &&
      id !== 'import' &&
      !window.confirm('Uscire dall’import? Le foto e le correzioni non salvate andranno perse.')
    ) {
      return;
    }
    setView(id);
  }

  return (
    <>
      <main className="shell has-tabbar">
        <header className="app-header">
          <span className="brand-lockup">
            <LogoMark size={30} />
            <h1>Hippodome</h1>
          </span>
          <button
            type="button"
            className="profile-chip"
            onClick={() => selectTab('settings')}
            aria-label={`Dipendente ${employeeName}, apri Impostazioni`}
          >
            <svg
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
              aria-hidden="true"
              focusable="false"
            >
              <circle cx="12" cy="8" r="3.5" />
              <path d="M5 20c1.2-3.4 3.9-5 7-5s5.8 1.6 7 5" />
            </svg>
            <span>{employeeName}</span>
          </button>
        </header>

        {error && <Banner tone="error">{error}</Banner>}

        {view !== 'import' && view !== 'settings' && exportNotice.show && (
          <Banner tone="warn">
            <p>
              {exportNotice.reason === 'never'
                ? 'Non hai mai esportato i dati. Esporta ora: iOS può cancellarli.'
                : `Ultimo export: ${lastExportLabel}. Esporta di nuovo: iOS può cancellarli.`}
            </p>
            <p>
              <Button variant="ghost" onClick={() => setView('settings')}>
                Apri backup
              </Button>
            </p>
          </Banner>
        )}

        <Suspense fallback={<LoadingState />}>
          {view === 'import' ? (
            <ImportFlow
              employees={employees}
              selectedId={selection}
              onDirtyChange={setImportDirty}
              onCancel={() => setView('home')}
              onSaved={async () => {
                await refresh();
                setView('home');
              }}
            />
          ) : view === 'calendar' ? (
            <CalendarView employees={employees} imports={imports} selectedId={selection} now={now} />
          ) : view === 'home' ? (
            <HomeView cells={ownCells} now={now} onImport={() => setView('import')} onOpenCalendar={() => setView('calendar')} />
          ) : (
            <>
              <Card title="Chi sei">
                <select id="employee-select" aria-label="Dipendente" value={selection} onChange={(event) => void choose(event.target.value)}>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employeeLabel(employee)}
                    </option>
                  ))}
                </select>
                <p className="field-hint" style={{ marginTop: 'var(--space-2)' }}>
                  Il cambio è immediato e non richiede un nuovo import.
                </p>
              </Card>
              <Card title="Tema">
                <SegmentedControl
                  label="Tema dell'app"
                  options={[
                    { value: 'system', label: 'Sistema' },
                    { value: 'light', label: 'Chiaro' },
                    { value: 'dark', label: 'Scuro' },
                  ]}
                  value={themePref}
                  onChange={changeTheme}
                />
                <p className="field-hint" style={{ marginTop: 'var(--space-2)' }}>
                  «Sistema» segue l'impostazione del telefono.
                </p>
              </Card>
              <Card title="Settimane importate">
                {importedSummary ? (
                  <details className="history-disclosure">
                    <summary>
                      {importedSummary.count === 1
                        ? '1 settimana importata'
                        : `${importedSummary.count} settimane importate`}{' '}
                      · {shortDay(importedSummary.from)} → {shortDay(importedSummary.to)}
                    </summary>
                    <ul className="history">
                      {importedWeeks.map((item) => (
                        <li key={item.id}>
                          {shortDay(item.firstDate)} → {shortDay(item.lastDate)}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : (
                  <p className="muted">Nessun import.</p>
                )}
              </Card>
              <ExportPanel
                lastExportAt={lastExportAt}
                hasData={imports.length > 0}
                onExported={setLastExportAt}
                onRestored={reloadAll}
              />
              <footer className="muted">
                <span className="footer-brand">
                  <LogoMark size={22} />
                </span>
                Nessun dato lascia il telefono
              </footer>
            </>
          )}
        </Suspense>
      </main>
      <TabBar active={view} onSelect={selectTab} />
    </>
  );
}
