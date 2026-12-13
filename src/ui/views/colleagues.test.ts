import { describe, expect, it } from 'vitest';
import { intervalFor, type Interval } from '../../domain/time';
import { annotateColleagues } from './colleagues';

const ownDay: Interval = intervalFor('2026-12-11', '07:00', '12:00'); // Ven 07:00–12:00

function annotate(
  own: Interval,
  entries: Array<[string, Interval]>,
): ReturnType<typeof annotateColleagues> {
  return annotateColleagues(
    own,
    entries.map(([employeeId, interval]) => ({ employeeId, interval })),
    (id) => `Name-${id}`,
  );
}

describe('annotateColleagues', () => {
  it('ends during mine (started before) -> "fino alle" end time', () => {
    const [note] = annotate(ownDay, [['e1', intervalFor('2026-12-11', '05:00', '09:00')]]);
    expect(note.kind).toBe('ends-during');
    expect(note.text).toBe('con Name-e1 · fino alle 09:00');
  });

  it('starts during mine (ends after) -> "dalle" start time', () => {
    const [note] = annotate(ownDay, [['e2', intervalFor('2026-12-11', '10:00', '18:00')]]);
    expect(note.kind).toBe('starts-during');
    expect(note.text).toBe('con Name-e2 · dalle 10:00');
  });

  it('same start, ends inside -> "fino alle"; starts inside, same end -> "dalle"', () => {
    const [sameStart] = annotate(ownDay, [['e1', intervalFor('2026-12-11', '07:00', '09:00')]]);
    expect(sameStart.text).toBe('con Name-e1 · fino alle 09:00');
    const [sameEnd] = annotate(ownDay, [['e2', intervalFor('2026-12-11', '10:00', '12:00')]]);
    expect(sameEnd.text).toBe('con Name-e2 · dalle 10:00');
  });

  it('adjacent after mine -> "Cambio con" at my end', () => {
    const [note] = annotate(ownDay, [['e3', intervalFor('2026-12-11', '12:00', '19:00')]]);
    expect(note.kind).toBe('adjacent');
    expect(note.text).toBe('Cambio con Name-e3 · 12:00');
  });

  it('adjacent before mine -> "Cambio con" at my start', () => {
    const [note] = annotate(ownDay, [['e4', intervalFor('2026-12-11', '00:00', '07:00')]]);
    expect(note.kind).toBe('adjacent');
    expect(note.text).toBe('Cambio con Name-e4 · 07:00');
  });

  it('contained, covering and equal shifts -> full range', () => {
    const [contained] = annotate(ownDay, [['e1', intervalFor('2026-12-11', '08:00', '10:00')]]);
    expect(contained.kind).toBe('full');
    expect(contained.text).toBe('con Name-e1 · 08:00–10:00');

    const [covering] = annotate(ownDay, [['e2', intervalFor('2026-12-11', '05:00', '15:00')]]);
    expect(covering.text).toBe('con Name-e2 · 05:00–15:00');

    const [equal] = annotate(ownDay, [['e3', intervalFor('2026-12-11', '07:00', '12:00')]]);
    expect(equal.kind).toBe('full');
    expect(equal.text).toBe('con Name-e3 · 07:00–12:00');
  });

  it('overnight anchor (AC-014): own 20:00–05:00, next-day 05:00 start is adjacent', () => {
    const ownNight = intervalFor('2026-12-07', '20:00', '05:00');
    const [note] = annotate(ownNight, [['e1', intervalFor('2026-12-08', '05:00', '11:00')]]);
    expect(note.kind).toBe('adjacent');
    expect(note.text).toBe('Cambio con Name-e1 · 05:00');
  });

  it('sorts notes by shift start instant', () => {
    const notes = annotate(ownDay, [
      ['e2', intervalFor('2026-12-11', '10:00', '18:00')],
      ['e1', intervalFor('2026-12-11', '05:00', '09:00')],
      ['e3', intervalFor('2026-12-11', '12:00', '19:00')],
    ]);
    expect(notes.map((n) => n.employeeId)).toEqual(['e1', 'e2', 'e3']);
  });
});
