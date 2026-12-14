import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { clock } from '../../domain/clock';
import { overlappedImports, type ImportRange } from '../../domain/overlap';
import { datesForWeek } from '../../domain/dates';
import { checkImageMeta, checkTokensCompat, type CompatVerdict } from '../../ocr/compat';
import { extractCells, findWeekStart, type Token } from '../../ocr/extract';
import { recognizeImage } from '../../ocr/engine';
import { storage } from '../../storage/client';
import type { Employee } from '../../storage/types';
import { employeeLabel } from '../employees';
import Banner from '../components/Banner';
import Button from '../components/Button';
import Card from '../components/Card';
import LoadingState from '../components/LoadingState';
import { uiErrorMessage } from '../errors';
import { cellCount, shortDay } from '../views/format';
import { dedupeDrafts } from './batch';
import { cellKey, cellsFromTexts, cellText, countBlocking, finalizeCells } from './confirm';
import { updateDraftText, type Draft, type PickedFile, type ProcessRejection, type Rejection } from './draft';
import { LOW_CONFIDENCE, MAX_PHOTOS } from './limits';
import PreviewCard from './PreviewCard';

type Props = {
  employees: Employee[];
  selectedId: string;
  onSaved: () => void | Promise<void>;
  onCancel: () => void;
  onDirtyChange?: (dirty: boolean) => void;
};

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
  const selectedLabel = selected ? employeeLabel(selected) : selectedId;
  const readyCount = picks.filter((p) => p.status === 'ready').length;
  const checkingCount = picks.filter((p) => p.status === 'checking').length;
  const urls = useRef<Set<string>>(new Set());
  const draftsRef = useRef<Draft[]>(drafts);
  const alive = useRef(true);

  useLayoutEffect(() => {
    draftsRef.current = drafts;
  }, [drafts]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      for (const url of urls.current) URL.revokeObjectURL(url);
      urls.current.clear();
    };
  }, []);

  const totalBlocking = useMemo(
    () => drafts.reduce((sum, draft) => sum + countBlocking(draft.texts, selectedId), 0),
    [drafts, selectedId],
  );
  const hasLowConfidence = useMemo(
    () =>
      drafts.some((draft) =>
        Object.values(draft.scores).some((score) => score < LOW_CONFIDENCE),
      ),
    [drafts],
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

  async function processOne(
    file: File,
    imageUrl: string,
    savedRanges: ImportRange[],
  ): Promise<Draft | ProcessRejection> {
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

    const overlaps = overlappedImports(savedRanges, week[0], week[6]);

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
    let existingRanges: ImportRange[] | null = null;
    for (let i = 0; i < ready.length; i++) {
      if (!alive.current) break;
      const item = ready[i];
      setProgress({ current: i + 1, total: ready.length, name: item.name });
      const imageUrl = URL.createObjectURL(item.file);
      urls.current.add(imageUrl);
      try {
        // Saved ranges cannot change while OCR runs: fetch them once per batch.
        if (!existingRanges) existingRanges = await storage().getImportRanges();
        if (!alive.current) {
          URL.revokeObjectURL(imageUrl);
          urls.current.delete(imageUrl);
          break;
        }
        const outcome = await processOne(item.file, imageUrl, existingRanges);
        if (!alive.current) {
          URL.revokeObjectURL(imageUrl);
          urls.current.delete(imageUrl);
          break;
        }
        if ('texts' in outcome) found.push(outcome);
        else {
          URL.revokeObjectURL(imageUrl);
          urls.current.delete(imageUrl);
          rejected.push({ ...outcome, pickId: item.id });
        }
      } catch (caught) {
        URL.revokeObjectURL(imageUrl);
        urls.current.delete(imageUrl);
        if (!alive.current) break;
        rejected.push({
          pickId: item.id,
          name: item.name,
          reasons: [uiErrorMessage(caught)],
        });
      }
    }

    // The tab was left during OCR: stop before touching React state. The
    // unmount cleanup already revoked every URL created so far.
    if (!alive.current) return;

    // A photo rejected after OCR must stop saying "Pronta".
    const rejectionByPick = new Map(rejected.map((item) => [item.pickId, item]));
    setPicks((current) =>
      current.map((pick) => {
        const rejection = rejectionByPick.get(pick.id);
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

  const updateDraft = useCallback((draftId: string, key: string, value: string) => {
    setDrafts((current) => updateDraftText(current, draftId, key, value));
  }, []);

  const skipDraft = useCallback(
    (draftId: string) => {
      if (isSaving) return;
      const draft = draftsRef.current.find((item) => item.id === draftId);
      if (!draft || draft.saved) return;
      if (!window.confirm(`Scartare la settimana ${shortDay(draft.dates[0])}? Non verrà salvata.`)) {
        return;
      }
      URL.revokeObjectURL(draft.imageUrl);
      urls.current.delete(draft.imageUrl);
      const remaining = draftsRef.current.filter((item) => item.id !== draftId);
      setDrafts((current) => current.filter((item) => item.id !== draftId));
      if (!remaining.length) {
        setStage('pick');
        setPickNotice('Nessuna settimana selezionata: rielabora le foto o annulla.');
      }
    },
    [isSaving],
  );

  async function confirmAll() {
    if (totalBlocking > 0) return;
    setStage('saving');
    setSaveError(null);
    const failed: string[] = [];
    let savedCount = 0;

    for (const draft of drafts) {
      if (draft.saved) continue;
      try {
        // Re-read at save time: catches a previous draft in this batch and a
        // retry after a timed-out but committed save.
        const fresh = await storage().getImportRanges();
        const overlaps = overlappedImports(fresh, draft.dates[0], draft.dates[6]);
        const result = finalizeCells(cellsFromTexts(draft.texts), selectedId);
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

        {drafts.map((draft) => (
          <PreviewCard
            key={draft.id}
            draft={draft}
            employees={employees}
            selectedId={selectedId}
            selectedLabel={selectedLabel}
            disabled={isSaving}
            onChange={updateDraft}
            onSkip={skipDraft}
          />
        ))}

        {totalBlocking > 0 && (
          <Banner tone="error">
            Completa i turni di {selectedLabel} in tutte le settimane prima di salvare
            ({cellCount(totalBlocking)}).
          </Banner>
        )}
        <div className="row">
          <Button variant="primary" onClick={() => void confirmAll()} disabled={totalBlocking > 0 || isSaving}>
            {isSaving
              ? 'Salvataggio…'
              : `Conferma import${drafts.length > 1 ? ` (${drafts.length} settimane)` : ''}`}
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
