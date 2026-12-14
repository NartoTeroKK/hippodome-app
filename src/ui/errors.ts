/**
 * User-facing Italian for infrastructure errors (Batch A).
 * Storage/worker errors are technical English; the UI must not leak them raw.
 */
const ITALIAN_REASON =
  /password|roster|Immagine|Foto|Risoluzione|Righe|Data|Settimana|Mancano|Trovate|Nessun testo|turno|Dipendente/i;

export function uiErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);

  if (/storage timeout/i.test(raw)) return 'Il telefono non ha risposto in tempo. Riprova.';
  if (/storage worker/i.test(raw)) return 'Archivio locale non disponibile. Ricarica l’app.';
  if (/quota/i.test(raw)) return 'Spazio locale esaurito. Esporta i dati e libera spazio.';
  if (/invalid import/i.test(raw)) return 'Dati di import non validi.';
  if (/roster locked/i.test(raw)) return 'L’elenco è bloccato: ci sono già import salvati.';
  if (ITALIAN_REASON.test(raw)) return raw;

  return 'Si è verificato un errore. Riprova.';
}
