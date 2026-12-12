import { useState } from 'react';
import { toIsoDate } from '../../domain/dates';
import { storage } from '../../storage/client';
import { exportReminder } from './reminder';

type Props = {
  lastExportAt: string | null;
  hasData: boolean;
  onExported: (at: string) => void;
};

export default function ExportPanel({ lastExportAt, hasData, onExported }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reminder = exportReminder(lastExportAt, hasData, new Date());

  async function download() {
    setBusy(true);
    setError(null);
    try {
      const bytes = await storage().exportDb();
      const copy = bytes.slice();
      const blob = new Blob([copy.buffer as ArrayBuffer], { type: 'application/vnd.sqlite3' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `hippodome-${toIsoDate(new Date())}.sqlite`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      const at = new Date().toISOString();
      await storage().touchExportedAt(at);
      onExported(at);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2>Backup</h2>
      {reminder.show && (
        <p className="notice">
          {reminder.reason === 'never'
            ? 'Non hai mai esportato i dati. Esporta ora: iOS può cancellarli.'
            : 'Ultimo export da più di 30 giorni. Esporta di nuovo: iOS può cancellarli.'}
        </p>
      )}
      <p className="muted">
        Ultimo export:{' '}
        {lastExportAt ? new Date(lastExportAt).toLocaleString('it-IT') : 'mai'}
      </p>
      <button type="button" className="primary" onClick={download} disabled={busy || !hasData}>
        {busy ? 'Esportazione…' : 'Esporta .sqlite'}
      </button>
      {!hasData && <p className="muted">Nessun dato da esportare.</p>}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
