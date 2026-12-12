import { useState } from 'react';
import { decryptRoster, type EncryptedRoster } from '../../roster/crypto';
import { storage } from '../../storage/client';
import type { RosterEntry } from '../../roster/roster';

type Props = { onLoaded: (entries: RosterEntry[]) => void };

/**
 * First-run unlock. The roster ships encrypted in the bundle; the password is
 * entered once, never stored, and the decrypted entries go to OPFS.
 */
export default function RosterSetup({ onLoaded }: Props) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function unlock(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const url = new URL(`${import.meta.env.BASE_URL}roster.enc.json`, document.baseURI);
      const response = await fetch(url);
      if (!response.ok) throw new Error('roster cifrato non trovato');
      const blob = (await response.json()) as EncryptedRoster;
      const entries = await decryptRoster(blob, password);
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
        <p className="muted">Sblocca l'elenco del personale. La password si inserisce una sola volta.</p>
      </header>
      <section className="card">
        <form onSubmit={unlock} className="file">
          <label htmlFor="roster-password">Password</label>
          <input
            id="roster-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            disabled={busy}
            required
          />
          <button type="submit" className="primary" disabled={busy || !password}>
            {busy ? 'Sblocco…' : 'Sblocca'}
          </button>
        </form>
        <p className="muted">
          L'elenco è cifrato nel bundle: senza password non è leggibile. La password non viene salvata.
        </p>
        {error && <p className="error">{error}</p>}
      </section>
      <footer className="muted">Nessun dato lascia il telefono</footer>
    </main>
  );
}
