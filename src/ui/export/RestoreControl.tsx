import { useState } from 'react';
import { storage } from '../../storage/client';
import Banner from '../components/Banner';
import { uiErrorMessage } from '../errors';
import { isSqliteFile } from './restore';

type Props = {
  label?: string;
  hint?: string;
  onRestored: () => void | Promise<void>;
};

/** Shared restore control: Settings (after unlock) and first-run recovery. */
export default function RestoreControl({
  label = 'Ripristina .sqlite',
  hint = 'Sostituisce elenco, selezione e turni con il contenuto del backup. Il file non viene caricato.',
  onRestored,
}: Props) {
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function restore(file: File) {
    setError(null);
    let bytes: Uint8Array;
    try {
      bytes = new Uint8Array(await file.arrayBuffer());
    } catch {
      setError('Impossibile leggere il file selezionato.');
      return;
    }
    if (bytes.length > 32 * 1024 * 1024) {
      setError('Il backup supera 32 MB: non è un backup Hippodome valido.');
      return;
    }
    if (!isSqliteFile(bytes)) {
      setError('Il file selezionato non è un backup SQLite valido.');
      return;
    }
    if (
      !window.confirm(
        'Sostituire tutti i dati attuali con il backup? L’operazione non si può annullare.',
      )
    ) {
      return;
    }
    setRestoring(true);
    try {
      await storage().importDb(bytes);
      await onRestored();
    } catch (caught) {
      setError(uiErrorMessage(caught));
    } finally {
      setRestoring(false);
    }
  }

  return (
    <div>
      <label className="file-picker file-picker-secondary">
        <span>{restoring ? 'Ripristino…' : label}</span>
        <input
          type="file"
          // No `accept` filter: iOS greys out `.sqlite` (unknown UTI), so the
          // backup cannot be selected. `isSqliteFile` rejects wrong files.
          disabled={restoring}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void restore(file);
            event.target.value = '';
          }}
        />
      </label>
      <p className="field-hint" style={{ marginTop: 'var(--space-2)' }}>
        {hint}
      </p>
      {error && <Banner tone="error">{error}</Banner>}
    </div>
  );
}
