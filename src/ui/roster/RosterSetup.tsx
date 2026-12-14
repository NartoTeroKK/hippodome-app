import { useState } from 'react';
import { decryptRoster, type EncryptedRoster } from '../../roster/crypto';
import { storage } from '../../storage/client';
import type { RosterEntry } from '../../roster/roster';
import Banner from '../components/Banner';
import Button from '../components/Button';
import Card from '../components/Card';
import Field from '../components/Field';
import LogoMark from '../components/LogoMark';
import RestoreControl from '../export/RestoreControl';

type Props = {
  onLoaded: (entries: RosterEntry[]) => void;
  onRestored: () => void | Promise<void>;
};

/**
 * First-run unlock. The roster ships encrypted in the bundle; the password is
 * entered once, never stored, and the decrypted entries go to OPFS.
 */
export default function RosterSetup({ onLoaded, onRestored }: Props) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
      <header className="app-header splash-header">
        <LogoMark size={56} className="logo-splash" />
        <h1>Hippodome</h1>
        <p className="muted">Sblocca l'elenco del personale. La password si inserisce una sola volta.</p>
      </header>
      <Card>
        <form onSubmit={unlock} className="file">
          <Field label="Password elenco" htmlFor="roster-password">
            <div className="password-row">
              <input
                id="roster-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                disabled={busy}
                required
              />
              <Button
                variant="ghost"
                onClick={() => setShowPassword((value) => !value)}
                aria-pressed={showPassword}
                disabled={busy}
              >
                {showPassword ? 'Nascondi' : 'Mostra'}
              </Button>
            </div>
          </Field>
          <Button type="submit" variant="primary" block disabled={busy || !password}>
            {busy ? 'Sblocco…' : 'Sblocca'}
          </Button>
        </form>
        <p className="muted">
          L'elenco è cifrato nel bundle: senza password non è leggibile. La password non viene salvata.
        </p>
        {error && <Banner tone="error">{error}</Banner>}
      </Card>
      <Card title="Hai già un backup?">
        <p className="muted">
          Ripristina il file .sqlite esportato da Hippodome: elenco, selezione e turni tornano sul
          telefono senza password.
        </p>
        <RestoreControl label="Ripristina un backup .sqlite" onRestored={onRestored} />
      </Card>
    </main>
  );
}
