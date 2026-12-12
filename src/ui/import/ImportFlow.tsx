import { useMemo, useState } from 'react';
import { clock } from '../../domain/clock';
import { overlappedImports, type ImportRange } from '../../domain/overlap';
import { datesForWeek } from '../../domain/dates';
import { extractCells, findWeekStart, MissingDatesError, type Token } from '../../ocr/extract';
import { recognizeImage } from '../../ocr/engine';
import { storage } from '../../storage/client';
import type { Cell, Employee } from '../../storage/types';
import { employeeLabel } from '../employees';
import Banner from '../components/Banner';
import Button from '../components/Button';
import Card from '../components/Card';
import LoadingState from '../components/LoadingState';
import { cellKey, cellText, finalizeCells, parseCellInput } from './confirm';

type Props = {
  employees: Employee[];
  selectedId: string;
  onSaved: () => void | Promise<void>;
  onCancel: () => void;
};

type Stage = 'idle' | 'ocr' | 'preview' | 'saving';
const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

export default function ImportFlow({ employees, selectedId, onSaved, onCancel }: Props) {
  const [stage, setStage] = useState<Stage>('idle');
  const [error, setError] = useState<string | null>(null);
  const [dates, setDates] = useState<string[] | null>(null);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [ocrMs, setOcrMs] = useState<number | null>(null);
  const [totalMs, setTotalMs] = useState<number | null>(null);
  const [overlaps, setOverlaps] = useState<ImportRange[]>([]);

  const selected = employees.find((employee) => employee.id === selectedId);

  const cells: Cell[] = useMemo(
    () =>
      Object.entries(texts).map(([key, text]) => {
        const [employeeId, date] = key.split('|');
        return { employeeId, date, ...parseCellInput(text) };
      }),
    [texts],
  );

  const result = useMemo(() => finalizeCells(cells, selectedId), [cells, selectedId]);

  async function run(file: File) {
    const pickedAt = performance.now();
    setStage('ocr');
    setError(null);
    setTexts({});
    setDates(null);
    setOverlaps([]);
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('Immagine non leggibile'));
        image.src = url;
      });
      const recognized = await recognizeImage(image, image.naturalWidth, image.naturalHeight);
      setOcrMs(recognized.ms);

      const extraction = extractCells(
        recognized.tokens as Token[],
        employees.map(({ id, match }) => ({ id, match })),
      );
      const monday = findWeekStart(recognized.tokens as Token[], extraction.anchors.headerY, clock.now());
      const week = datesForWeek(monday);

      const next: Record<string, string> = {};
      for (const cell of extraction.cells) {
        next[cellKey(cell.employeeId, week[cell.column])] = cellText(cell);
      }
      const imports = await storage().loadImports();
      const saved = imports.filter((item): item is typeof item & { id: number } => item.id !== undefined);
      setOverlaps(overlappedImports(saved, week[0], week[6]));
      setTotalMs(Math.round(performance.now() - pickedAt));
      setDates(week);
      setTexts(next);
      setStage('preview');
    } catch (caught) {
      if (caught instanceof MissingDatesError) {
        setError('Data della settimana non leggibile: rifai la foto includendo la riga delle date.');
      } else {
        setError(caught instanceof Error ? caught.message : String(caught));
      }
      setStage('idle');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function confirm() {
    if (!dates || result.blocking.length) return;
    setStage('saving');
    setError(null);
    try {
      await storage().saveImport({
        firstDate: dates[0],
        lastDate: dates[6],
        createdAt: new Date().toISOString(),
        cells: result.cells,
      }, overlaps.map((item) => item.id).filter((id) => Number.isInteger(id)));
      await onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
      setStage('preview');
    }
  }

  function cancel() {
    setStage('idle');
    setTexts({});
    setDates(null);
    setOverlaps([]);
    setError(null);
    onCancel();
  }

  if (stage === 'ocr') {
    return <LoadingState label="Lettura in corso… Il modello gira sul telefono. Non chiudere la pagina." />;
  }

  if ((stage === 'preview' || stage === 'saving') && dates) {
    return (
      <Card title={`Anteprima · settimana ${dates[0]} → ${dates[6]}`}>
        <p className="muted">
          Controlla e correggi. I turni di {selected ? employeeLabel(selected) : selectedId} devono essere
          completi; le altre righe incomplete vengono salvate come «non letto».
          {ocrMs !== null && ` OCR ${(ocrMs / 1000).toFixed(1)} s.`}
          {totalMs !== null && ` Totale foto→anteprima ${(totalMs / 1000).toFixed(1)} s.`}
        </p>

        {overlaps.length > 0 && (
          <Banner tone="warn">
            Sostituisce {overlaps.length === 1 ? 'l\'import' : 'gli import'}{' '}
            {overlaps.map((item) => `${item.firstDate} → ${item.lastDate}`).join(', ')}.
            Le date sovrapposte vengono rimpiazzate in blocco.
          </Banner>
        )}

        <div className="import-scroll">
          <table className="import-table">
            <thead>
              <tr>
                <th />
                {dates.map((date, index) => (
                  <th key={date}>
                    {WEEKDAYS[index]}
                    <br />
                    <span className="muted">{date.slice(8)}/{date.slice(5, 7)}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {employees.map((employee) => (
                <tr key={employee.id} className={employee.id === selectedId ? 'own-row' : undefined}>
                  <th>{employeeLabel(employee)}</th>
                  {dates.map((date) => {
                    const key = cellKey(employee.id, date);
                    const text = texts[key] ?? '';
                    const parsed = parseCellInput(text);
                    const invalid = parsed.kind === 'unread' || parsed.kind === 'empty';
                    return (
                      <td key={date}>
                        <input
                          value={text}
                          onChange={(event) =>
                            setTexts((current) => ({ ...current, [key]: event.target.value }))
                          }
                          placeholder={invalid ? 'non letto' : ''}
                          className={invalid ? 'cell invalid' : 'cell'}
                          inputMode="text"
                          aria-label={`${employee.name} ${date}`}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {result.blocking.length > 0 && (
          <Banner tone="error">
            Completa i turni di {selected ? employeeLabel(selected) : selectedId} prima di salvare
            ({result.blocking.length} celle).
          </Banner>
        )}
        {result.unread > 0 && (
          <p className="muted">{result.unread} celle non lette (le altre righe si salvano così).</p>
        )}

        <div className="row">
          <Button
            variant="primary"
            onClick={() => void confirm()}
            disabled={result.blocking.length > 0 || stage === 'saving'}
          >
            {stage === 'saving' ? 'Salvataggio…' : 'Conferma import'}
          </Button>
          <Button variant="ghost" onClick={cancel}>
            Annulla
          </Button>
        </div>
        {error && <Banner tone="error">{error}</Banner>}
      </Card>
    );
  }

  return (
    <Card title="Importa turni">
      <p className="muted" style={{ marginBottom: 'var(--space-3)' }}>
        Scatta o scegli la foto del foglio turni. L'immagine non lascia il telefono.
      </p>
      <label className="file-picker">
        <span>Scegli foto</span>
        <input
          type="file"
          accept="image/*"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void run(file);
          }}
        />
      </label>
      <div className="row" style={{ marginTop: 'var(--space-3)' }}>
        <Button variant="ghost" onClick={cancel}>
          Annulla
        </Button>
      </div>
      {error && <Banner tone="error">{error}</Banner>}
    </Card>
  );
}
