import { useState } from 'react';
import { clock } from '../../domain/clock';
import { toIsoDate } from '../../domain/dates';
import { storage } from '../../storage/client';
import Banner from '../components/Banner';
import Button from '../components/Button';
import Card from '../components/Card';
import { uiErrorMessage } from '../errors';
import { exportReminder } from './reminder';
import RestoreControl from './RestoreControl';

type Props = {
  lastExportAt: string | null;
  hasData: boolean;
  onExported: (at: string) => void;
  onRestored: () => void | Promise<void>;
};

export default function ExportPanel({ lastExportAt, hasData, onExported, onRestored }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reminder = exportReminder(lastExportAt, hasData, clock.now());

  async function download() {
    setBusy(true);
    setError(null);
    try {
      // Write the export timestamp before reading the DB so the backup file
      // carries its own last-export date (AC-018 restore).
      const at = new Date().toISOString();
      await storage().touchExportedAt(at);
      const bytes = await storage().exportDb();
      // The buffer is transferred from the worker, so it already owns its
      // bytes: re-view it as an ArrayBuffer-backed view (no copy) for Blob.
      const buffer = bytes.buffer as ArrayBuffer;
      const blob = new Blob([new Uint8Array(buffer, bytes.byteOffset, bytes.byteLength)], {
        type: 'application/vnd.sqlite3',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `hippodome-${toIsoDate(new Date())}.sqlite`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      onExported(at);
    } catch (caught) {
      setError(uiErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Backup">
      {reminder.show && (
        <Banner tone="warn">
          {reminder.reason === 'never'
            ? 'Non hai mai esportato i dati. Esporta ora: iOS può cancellarli.'
            : 'Ultimo export da più di 30 giorni. Esporta di nuovo: iOS può cancellarli.'}
        </Banner>
      )}
      <p className="muted">
        Ultimo export:{' '}
        {lastExportAt ? new Date(lastExportAt).toLocaleString('it-IT') : 'mai'}
      </p>
      <div className="row" style={{ marginTop: 'var(--space-3)' }}>
        <Button variant="primary" onClick={download} disabled={busy || !hasData}>
          {busy ? 'Esportazione…' : 'Esporta .sqlite'}
        </Button>
      </div>
      {!hasData && <p className="muted">Nessun dato da esportare.</p>}
      {error && <Banner tone="error">{error}</Banner>}

      <p className="field-label" style={{ marginTop: 'var(--space-4)' }}>
        Ripristino
      </p>
      <RestoreControl onRestored={onRestored} />
    </Card>
  );
}
