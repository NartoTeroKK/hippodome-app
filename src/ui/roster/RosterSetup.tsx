import { useState } from 'react';
import { readRosterFile, type RosterEntry } from '../../roster/roster';
import { storage } from '../../storage/client';

type Props = { onLoaded: (entries: RosterEntry[]) => void };

/**
 * First-run roster load. Names are never in the bundle: the owner picks the
 * local JSON once and it is stored in OPFS.
 */
export default function RosterSetup({ onLoaded }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const entries = await readRosterFile(file);
      const stored = await storage().setRoster(entries);
      onLoaded(stored);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <header>
        <h1>Hippodome</h1>
        <p className="muted">Carica una volta l'elenco del personale. Resta sul telefono.</p>
      </header>
      <section className="card">
        <label className="file">
          <span>{busy ? 'Caricamento…' : 'Scegli elenco JSON'}</span>
          <input
            type="file"
            accept="application/json,.json"
            disabled={busy}
            onChange={(event) => void load(event.target.files?.[0])}
          />
        </label>
        <p className="muted">
          Formato: 8 voci con <code>id</code>, <code>name</code>, <code>match</code>,{' '}
          <code>weeklyHours</code>. Il file non viene mai caricato online.
        </p>
        {error && <p className="error">{error}</p>}
      </section>
      <footer className="muted">Nessun dato lascia il telefono</footer>
    </main>
  );
}
