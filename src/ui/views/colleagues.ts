import type { Interval } from '../../domain/time';

export type ColleagueKind = 'ends-during' | 'starts-during' | 'adjacent' | 'full';

export type ColleagueNote = {
  employeeId: string;
  label: string;
  kind: ColleagueKind;
  /** Boundary clock time (HH:MM) for ends/starts/adjacent notes; null for full-range notes. */
  boundary: string | null;
  start: Date;
  end: Date;
  /** Ready-to-render Italian line, e.g. "con Margen · fino alle 09:00". */
  text: string;
};

/** HH:MM local clock label for an instant. */
export function clockLabel(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * Annotates colleagues already selected by domain colleaguesFor()
 * (intersecting or endpoint-touching, ASM-003) against the own interval:
 * - adjacent (touches an own endpoint)      -> "Cambio con Y · HH:MM"
 * - ends inside mine only                    -> "con X · fino alle HH:MM"
 * - starts inside mine only                  -> "con X · dalle HH:MM"
 * - contained / covering / equal to mine     -> "con X · HH:MM–HH:MM"
 * Pure presentation derivation; the colleague set/semantics stay in domain.
 */
export function annotateColleagues(
  own: Interval,
  found: ReadonlyArray<{ employeeId: string; interval: Interval }>,
  labelOf: (employeeId: string) => string,
): ColleagueNote[] {
  const ownStart = own.start.getTime();
  const ownEnd = own.end.getTime();

  const notes = found.map(({ employeeId, interval }) => {
    const label = labelOf(employeeId);
    const start = interval.start.getTime();
    const end = interval.end.getTime();
    const range = `${clockLabel(interval.start)}–${clockLabel(interval.end)}`;

    let kind: ColleagueKind;
    let boundary: string | null;
    let text: string;

    if (end === ownStart || start === ownEnd) {
      kind = 'adjacent';
      boundary = clockLabel(end === ownStart ? interval.end : interval.start);
      text = `Cambio con ${label} · ${boundary}`;
    } else {
      const startsInside = start > ownStart && start < ownEnd;
      const endsInside = end > ownStart && end < ownEnd;
      if (endsInside && !startsInside) {
        kind = 'ends-during';
        boundary = clockLabel(interval.end);
        text = `con ${label} · fino alle ${boundary}`;
      } else if (startsInside && !endsInside) {
        kind = 'starts-during';
        boundary = clockLabel(interval.start);
        text = `con ${label} · dalle ${boundary}`;
      } else {
        kind = 'full';
        boundary = null;
        text = `con ${label} · ${range}`;
      }
    }

    return { employeeId, label, kind, boundary, start: interval.start, end: interval.end, text };
  });

  return notes.sort(
    (a, b) =>
      a.start.getTime() - b.start.getTime() ||
      a.end.getTime() - b.end.getTime() ||
      a.label.localeCompare(b.label),
  );
}
