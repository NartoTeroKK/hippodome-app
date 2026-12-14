import { memo, useMemo } from 'react';
import type { Employee } from '../../storage/types';
import Banner from '../components/Banner';
import Button from '../components/Button';
import Card from '../components/Card';
import { cellCount, shortDay } from '../views/format';
import { cellsFromTexts, finalizeCells } from './confirm';
import type { Draft } from './draft';
import DraftTable from './DraftTable';

type Props = {
  draft: Draft;
  employees: Employee[];
  selectedId: string;
  selectedLabel: string;
  disabled: boolean;
  onChange: (draftId: string, key: string, value: string) => void;
  onSkip: (draftId: string) => void;
};

const seconds = (ms: number) => (ms / 1000).toFixed(1);

function PreviewCard({
  draft,
  employees,
  selectedId,
  selectedLabel,
  disabled,
  onChange,
  onSkip,
}: Props) {
  const result = useMemo(
    () => finalizeCells(cellsFromTexts(draft.texts), selectedId),
    [draft.texts, selectedId],
  );

  return (
    <Card title={`Anteprima · settimana ${shortDay(draft.dates[0])} → ${shortDay(draft.dates[6])}`}>
      <p className="muted">
        Foto: {draft.sourceName}. Controlla e correggi. I turni di {selectedLabel} devono essere
        completi; le altre righe incomplete vengono salvate come «non letto».
      </p>
      <p className="muted">
        OCR {seconds(draft.ms)} s · Totale foto→anteprima {seconds(draft.totalMs)} s.
      </p>
      <p className="row" style={{ marginTop: 'var(--space-2)' }}>
        <Button
          variant="ghost"
          onClick={() => onSkip(draft.id)}
          disabled={disabled || draft.saved}
        >
          Scarta questa settimana
        </Button>
      </p>
      <details className="import-photo-disclosure">
        <summary>Foto originale · {draft.sourceName}</summary>
        <img
          className="import-photo"
          src={draft.imageUrl}
          alt={`Foglio turni: ${draft.sourceName}`}
        />
      </details>
      {draft.warnings.map((warning) => (
        <Banner key={warning} tone="warn">
          {warning}
        </Banner>
      ))}
      {draft.overlaps.length > 0 && (
        <Banner tone="warn">
          Sostituisce {draft.overlaps.length === 1 ? 'l\'import' : 'gli import'}{' '}
          {draft.overlaps.map((item) => `${shortDay(item.firstDate)} → ${shortDay(item.lastDate)}`).join(', ')}. Le date
          sovrapposte vengono rimpiazzate in blocco.
        </Banner>
      )}

      <p className="muted import-hint">Scorri la tabella per vedere tutti i giorni.</p>
      <DraftTable
        dates={draft.dates}
        texts={draft.texts}
        scores={draft.scores}
        employees={employees}
        selectedId={selectedId}
        onChange={(key, value) => onChange(draft.id, key, value)}
      />

      {result.blocking.length > 0 && (
        <Banner tone="error">
          Completa i turni di {selectedLabel} prima di salvare ({cellCount(result.blocking.length)} in
          questa settimana).
        </Banner>
      )}
      {result.unread > 0 && (
        <p className="muted">
          {result.unread === 1 ? '1 cella non letta' : `${result.unread} celle non lette`} (le altre
          righe si salvano così).
        </p>
      )}
      {draft.saved && <Banner tone="info">Settimana salvata.</Banner>}
    </Card>
  );
}

/** Memoized by draft identity: editing one week never re-renders the others. */
export default memo(PreviewCard);
