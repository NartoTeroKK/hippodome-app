import { useEffect, useMemo, useRef, useState } from 'react';
import { clock } from '../../domain/clock';
import { overlappedImports, type ImportRange } from '../../domain/overlap';
import { datesForWeek } from '../../domain/dates';
import { checkImageMeta, checkTokensCompat, type CompatVerdict } from '../../ocr/compat';
import { extractCells, findWeekStart, type Token } from '../../ocr/extract';
import { recognizeImage } from '../../ocr/engine';
import { storage } from '../../storage/client';
import type { Cell, Employee } from '../../storage/types';
import { employeeLabel } from '../employees';
import Banner from '../components/Banner';
import Button from '../components/Button';
import Card from '../components/Card';
import LoadingState from '../components/LoadingState';
import { uiErrorMessage } from '../errors';
import { shortDay } from '../views/format';
import { dedupeDrafts } from './batch';
import { cellKey, cellText, finalizeCells, parseCellInput } from './confirm';

type Props = {
  employees: Employee[];
  selectedId: string;
  onSaved: () => void | Promise<void>;
  onCancel: () => void;
  onDirtyChange?: (dirty: boolean) => void;
};

const MAX_PHOTOS = 6;
const LOW_CONFIDENCE = 0.75;
const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

type PickStatus = 'checking' | 'ready' | 'rejected';
type PickedFile = {
  id: string;
  file: File;
  name: string;
  status: PickStatus;
  verdict: CompatVerdict | null;
};

type Draft = {
  id: string;
  sourceName: string;
  dates: string[];
  texts: Record<string, string>;
  overlaps: ImportRange[];
  warnings: string[];
  saved: boolean;
  /** Original photo for the correction preview (revoked on unmount/skip). */
  imageUrl: string;
  /** OCR confidence per cell key; editing a cell clears its score. */
  scores: Record<string, number>;
  /** OCR inference only; `totalMs` is the whole photo→draft path (AC-017). */
  ms: number;
  totalMs: number;
};

type ProcessRejection = { name: string; reasons: string[] };
type Rejection = ProcessRejection & { pickId: string };

let seq = 0;
const nextId = () => `f${++seq}`;

async function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Immagine non leggibile'));
      image.src = url;
    });
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function cellsOf(draft: Draft): Cell[] {
  return Object.entries(draft.texts).map(([key, text]) => {
    const [employeeId, date] = key.split('|');
    return { employeeId, date, ...parseCellInput(text) };
  });
}

const cellCount = (count: number) => `${count} ${count === 1 ? 'cella' : 'celle'}`;
const seconds = (ms: number) => (ms / 1000).toFixed(1);

export default function ImportFlow({ employees, selectedId, onSaved, onCancel, onDirtyChange }: Props) {
  const [stage, setStage] = useState<'pick' | 'processing' | 'preview' | 'saving'>('pick');
  const [picks, setPicks] = useState<PickedFile[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [rejections, setRejections] = useState<Rejection[]>([]);
  const [notices, setNotices] = useState<string[]>([]);
  const [progress, setProgress] = useState<{ current: number; total: number; name: string } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pickNotice, setPickNotice] = useState<string | null>(null);

  const selected = employees.find((employee) => employee.id === selectedId);
  const readyCount = picks.filter((p) => p.status === 'ready').length;
  const checkingCount = picks.filter((p) => p.status === 'checking').length;
  const urls = useRef<Set<string>>(new Set());

  useEffect(
    () => () => {
      for (const url of urls.current) URL.revokeObjectURL(url);
      urls.current.clear();
    },
    [],
  );

  const results = useMemo(
    () => drafts.map((draft) => ({ draft, result: finalizeCells(cellsOf(draft), selectedId) })),
    [drafts, selectedId],
  );
  const totalBlocking = results.reduce((sum, r) => sum + r.result.blocking.length, 0);
  const hasLowConfidence = results.some(({ draft }) =>
    Object.values(draft.scores).some((score) => score < LOW_CONFIDENCE),
  );
  const isSaving = stage === 'saving';
  const dirty =
    stage === 'processing' ||
    stage === 'saving' ||
    stage === 'preview' ||
    (stage === 'pick' && picks.length > 0);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  async function addFiles(list: FileList | File[]) {
    const incoming = [...list];
    if (!incoming.length) return;

    const room = Math.max(0, MAX_PHOTOS - picks.length);
    const accepted = incoming.slice(0, room);
    const addedNote = room === 1 ? 'solo la prima' : `solo le prime ${room}`;
    setPickNotice(
      incoming.length > room
        ? room === 0
          ? `Hai già ${MAX_PHOTOS} foto: rimuovine una per aggiungerne altre.`
          : `Massimo ${MAX_PHOTOS} foto per import: aggiunte ${addedNote}.`
        : null,
    );
    if (!accepted.length) return;
    setRejections([]);

    const items: PickedFile[] = accepted.map((file) => ({
      id: nextId(),
      file,
      name: file.name || 'foto',
      status: 'checking',
      verdict: null,
    }));
    setPicks((current) => [...current, ...items]);

    for (const item of items) {
      let verdict: CompatVerdict;
      try {
        const image = await loadImage(item.file);
        verdict = checkImageMeta({
          name: item.name,
          width: image.naturalWidth,
          height: image.naturalHeight,
          sizeBytes: item.file.size,
          decodable: true,
        });
      } catch {
        verdict = { ok: false, reasons: ['Immagine non leggibile'], warnings: [] };
      }
      setPicks((current) =>
        current.map((p) =>
          p.id === item.id ? { ...p, status: verdict.ok ? 'ready' : 'rejected', verdict } : p,
        ),
      );
    }
  }

  function removePick(id: string) {
    setPicks((current) => current.filter((p) => p.id !== id));
    setRejections((current) => current.filter((r) => r.pickId !== id));
  }

  async function processOne(file: File, imageUrl: string): Promise<Draft | ProcessRejection> {
    const startedAt = performance.now();
    const image = await loadImage(file);
    const recognized = await recognizeImage(image, image.naturalWidth, image.naturalHeight);
    const tokens = recognized.tokens as Token[];
    const roster = employees.map(({ id, match }) => ({ id, match }));

    // Stage B: token compatibility gate before extraction.
    const compat = checkTokensCompat(tokens, roster, clock.now());
    if (!compat.ok) {
      return { name: file.name || 'foto', reasons: compat.reasons };
    }

    const extraction = extractCells(tokens, roster);
    const monday = findWeekStart(tokens, extraction.anchors.headerY, clock.now());
    const week = datesForWeek(monday);

    const texts: Record<string, string> = {};
    const scores: Record<string, number> = {};
    for (const cell of extraction.cells) {
      const key = cellKey(cell.employeeId, week[cell.column]);
      texts[key] = cellText(cell);
      scores[key] = cell.score;
    }

    const imports = await storage().loadImports();
    const saved = imports.filter((item): item is typeof item & { id: number } => item.id !== undefined);
    const overlaps = overlappedImports(saved, week[0], week[6]);

    return {
      id: nextId(),
      sourceName: file.name || 'foto',
      dates: week,
      texts,
      overlaps,
      warnings: compat.warnings,
      saved: false,
      imageUrl,
      scores,
      ms: recognized.ms,
      totalMs: Math.round(performance.now() - startedAt),
    };
  }

  async function processAll() {
    const ready = picks.filter((p) => p.status === 'ready');
    if (!ready.length) return;
    setStage('processing');
    setSaveError(null);

    const found: Draft[] = [];
    // Stage-A rejections travel with the batch so the preview explains every photo.
    const rejected: Rejection[] = picks
      .filter((p) => p.status === 'rejected')
      .map((p) => ({
        pickId: p.id,
        name: p.name,
        reasons: p.verdict?.reasons ?? ['Immagine non leggibile'],
      }));
    for (let i = 0; i < ready.length; i++) {
      const item = ready[i];
      setProgress({ current: i + 1, total: ready.length, name: item.name });
      const imageUrl = URL.createObjectURL(item.file);
      urls.current.add(imageUrl);
      try {
        const outcome = await processOne(item.file, imageUrl);
        if ('texts' in outcome) found.push(outcome);
        else {
          URL.revokeObjectURL(imageUrl);
          urls.current.delete(imageUrl);
          rejected.push({ ...outcome, pickId: item.id });
        }
      } catch (caught) {
        URL.revokeObjectURL(imageUrl);
        urls.current.delete(imageUrl);
        rejected.push({
          pickId: item.id,
          name: item.name,
          reasons: [uiErrorMessage(caught)],
        });
      }
    }

    // A photo rejected after OCR must stop saying "Pronta".
    setPicks((current) =>
      current.map((pick) => {
        const rejection = rejected.find((item) => item.pickId === pick.id);
        return rejection
          ? {
              ...pick,
              status: 'rejected',
              verdict: { ok: false, reasons: rejection.reasons, warnings: pick.verdict?.warnings ?? [] },
            }
          : pick;
      }),
    );

    // Duplicate/overlapping week in batch: last photo wins, earlier draft dropped.
    const { kept: deduped, notices: dupNotices } = dedupeDrafts(found);
    const keptIds = new Set(deduped.map((draft) => draft.id));
    for (const draft of found) {
      if (!keptIds.has(draft.id)) {
        URL.revokeObjectURL(draft.imageUrl);
        urls.current.delete(draft.imageUrl);
      }
    }

    setRejections(rejected);
    setNotices(dupNotices);
    setProgress(null);
    if (deduped.length) {
      setDrafts(deduped);
      setStage('preview');
    } else {
      setStage('pick');
    }
  }

  function updateDraftText(draftId: string, key: string, value: string) {
    setDrafts((current) =>
      current.map((d) => {
        if (d.id !== draftId) return d;
        const scores = { ...d.scores };
        delete scores[key];
        return { ...d, texts: { ...d.texts, [key]: value }, scores };
      }),
    );
  }

  function skipDraft(draftId: string) {
    if (isSaving) return;
    const draft = drafts.find((item) => item.id === draftId);
    if (!draft || draft.saved) return;
    if (!window.confirm(`Scartare la settimana ${shortDay(draft.dates[0])}? Non verrà salvata.`)) {
      return;
    }
    URL.revokeObjectURL(draft.imageUrl);
    urls.current.delete(draft.imageUrl);
    const remaining = drafts.filter((item) => item.id !== draftId);
    setDrafts(remaining);
    if (!remaining.length) {
      setStage('pick');
      setPickNotice('Nessuna settimana selezionata: rielabora le foto o annulla.');
    }
  }

  async function confirmAll() {
    if (totalBlocking > 0) return;
    setStage('saving');
    setSaveError(null);
    const failed: string[] = [];
    let savedCount = 0;

    for (const { draft, result } of results) {
      if (draft.saved) continue;
      try {
        // Re-read at save time: catches a previous draft in this batch and a
        // retry after a timed-out but committed save.
        const fresh = await storage().loadImports();
        const freshSaved = fresh.filter(
          (item): item is typeof item & { id: number } => item.id !== undefined,
        );
        const overlaps = overlappedImports(freshSaved, draft.dates[0], draft.dates[6]);
        await storage().saveImport(
          {
            firstDate: draft.dates[0],
            lastDate: draft.dates[6],
            createdAt: new Date().toISOString(),
            cells: result.cells,
          },
          overlaps.map((item) => item.id).filter((id) => Number.isInteger(id)),
        );
        savedCount += 1;
        setDrafts((current) => current.map((d) => (d.id === draft.id ? { ...d, saved: true } : d)));
      } catch (caught) {
        failed.push(`${shortDay(draft.dates[0])}: ${uiErrorMessage(caught)}`);
      }
    }

    if (failed.length) {
      setSaveError(
        `Salvate ${savedCount} ${savedCount === 1 ? 'settimana' : 'settimane'}; non salvate: ${failed.join('; ')}. Puoi riprovare.`,
      );
      setStage('preview');
      return;
    }
    await onSaved();
  }

  function cancel() {
    if (dirty && !window.confirm('Uscire dall’import? Le foto e le correzioni non salvate andranno perse.')) {
      return;
    }
    setPicks([]);
    setDrafts([]);
    setRejections([]);
    setNotices([]);
    setSaveError(null);
    setStage('pick');
    onCancel();
  }

  if (stage === 'processing') {
    return (
      <LoadingState
        label={`Elaborazione foto ${progress?.current ?? 1} di ${progress?.total ?? 1}${progress ? ` · ${progress.name}` : ''}. Il modello gira sul telefono: non chiudere la pagina.`}
      />
    );
  }

  if (stage === 'preview' || stage === 'saving') {
    return (
      <>
        {rejections.map((r) => (
          <Banner key={r.pickId} tone="error">
            {r.name}: {r.reasons.join('; ')}
          </Banner>
        ))}
        {notices.map((n) => (
          <Banner key={n} tone="warn">
            {n}
          </Banner>
        ))}
        {hasLowConfidence && (
          <p className="muted">Bordo dorato: lettura OCR incerta, controlla la cella.</p>
        )}

        {results.map(({ draft, result }) => (
          <Card
            key={draft.id}
            title={`Anteprima · settimana ${shortDay(draft.dates[0])} → ${shortDay(draft.dates[6])}`}
          >
            <p className="muted">
              Foto: {draft.sourceName}. Controlla e correggi. I turni di{' '}
              {selected ? employeeLabel(selected) : selectedId} devono essere completi; le altre
              righe incomplete vengono salvate come «non letto».
            </p>
            <p className="muted">
              OCR {seconds(draft.ms)} s · Totale foto→anteprima {seconds(draft.totalMs)} s.
            </p>
            <p className="row" style={{ marginTop: 'var(--space-2)' }}>
              <Button
                variant="ghost"
                onClick={() => skipDraft(draft.id)}
                disabled={isSaving || draft.saved}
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
            {draft.warnings.map((w) => (
              <Banner key={w} tone="warn">
                {w}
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
            <div className="import-scroll">
              <table className="import-table">
                <thead>
                  <tr>
                    <th />
                    {draft.dates.map((date, index) => (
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
                      {draft.dates.map((date) => {
                        const key = cellKey(employee.id, date);
                        const text = draft.texts[key] ?? '';
                        const parsed = parseCellInput(text);
                        const invalid = parsed.kind === 'unread' || parsed.kind === 'empty';
                        const score = draft.scores[key];
                        const low = !invalid && score !== undefined && score < LOW_CONFIDENCE;
                        const classes = ['cell', invalid ? 'invalid' : low ? 'low-confidence' : '']
                          .filter(Boolean)
                          .join(' ');
                        return (
                          <td key={date}>
                            <input
                              value={text}
                              onChange={(event) => updateDraftText(draft.id, key, event.target.value)}
                              placeholder={invalid ? 'non letto' : ''}
                              className={classes}
                              inputMode="text"
                              aria-label={`${employee.name} ${date}${low ? ', lettura incerta' : ''}`}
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
                Completa i turni di {selected ? employeeLabel(selected) : selectedId} prima di salvare (
                {cellCount(result.blocking.length)} in questa settimana).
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
        ))}

        {totalBlocking > 0 && (
          <Banner tone="error">
            Completa i turni di {selected ? employeeLabel(selected) : selectedId} in tutte le settimane prima di salvare
            ({cellCount(totalBlocking)}).
          </Banner>
        )}
        <div className="row">
          <Button variant="primary" onClick={() => void confirmAll()} disabled={totalBlocking > 0 || isSaving}>
            {isSaving
              ? 'Salvataggio…'
              : `Conferma import${results.length > 1 ? ` (${results.length} settimane)` : ''}`}
          </Button>
          <Button variant="ghost" onClick={cancel} disabled={isSaving}>
            Annulla
          </Button>
        </div>
        {saveError && <Banner tone="error">{saveError}</Banner>}
      </>
    );
  }

  return (
    <Card title="Importa turni">
      <p className="muted" style={{ marginBottom: 'var(--space-3)' }}>
        Scatta o scegli le foto del foglio turni (massimo {MAX_PHOTOS}). Le immagini non lasciano il telefono.
        Ogni foto viene prima verificata: quelle incompatibili vengono scartate con il motivo.
      </p>
      <label className="file-picker">
        <span>Scegli foto</span>
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={(event) => {
            void addFiles(event.target.files ?? []);
            event.target.value = '';
          }}
        />
      </label>

      {pickNotice && <Banner tone="warn">{pickNotice}</Banner>}
      {rejections.map((r) => (
        <Banner key={r.pickId} tone="error">
          {r.name}: {r.reasons.join('; ')}
        </Banner>
      ))}

      {picks.length > 0 && (
        <ul className="pick-list">
          {picks.map((pick) => (
            <li key={pick.id} className="pick-item">
              <span className="pick-name">{pick.name}</span>
              {pick.status === 'checking' && <span className="muted">Verifica…</span>}
              {pick.status === 'ready' && (
                <span className="pick-ok">
                  Pronta
                  {pick.verdict?.warnings.length ? ` · ${pick.verdict.warnings.join('; ')}` : ''}
                </span>
              )}
              {pick.status === 'rejected' && (
                <span className="pick-bad">{pick.verdict?.reasons.join('; ')}</span>
              )}
              <Button variant="secondary" aria-label={`Rimuovi ${pick.name}`} onClick={() => removePick(pick.id)}>
                Rimuovi
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="row" style={{ marginTop: 'var(--space-3)' }}>
        <Button
          variant="primary"
          onClick={() => void processAll()}
          disabled={readyCount === 0 || checkingCount > 0}
        >
          Elabora{readyCount > 0 ? ` ${readyCount} foto` : ''}
        </Button>
        <Button variant="ghost" onClick={cancel}>
          Annulla
        </Button>
      </div>
    </Card>
  );
}
