import { describe, expect, it } from 'vitest';
import { validateRoster } from './roster';

const entry = (over: Record<string, unknown> = {}) => ({
  id: 'e1',
  name: 'Alpha One',
  match: 'alpha',
  weeklyHours: 40,
  ...over,
});

const roster = (entries: unknown[]) => ({ employees: entries });

const MATCHES = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel'];

const eight = () =>
  Array.from({ length: 8 }, (_, index) =>
    entry({
      id: `e${index + 1}`,
      name: `Person ${index + 1}`,
      match: MATCHES[index],
    }),
  );

describe('validateRoster', () => {
  it('accepts exactly 8 well-formed entries', () => {
    const result = validateRoster(roster(eight()));
    expect(result.errors).toEqual([]);
    expect(result.entries).toHaveLength(8);
    expect(result.entries[0]).toEqual({ id: 'e1', name: 'Person 1', match: 'alpha', weeklyHours: 40 });
  });

  it('rejects a wrong count', () => {
    expect(validateRoster(roster(eight().slice(0, 7))).errors).toContain('expected 8 entries, got 7');
  });

  it('rejects duplicates and empty names', () => {
    const entries = eight();
    entries[1] = entry({ id: 'e1', name: ' ', match: 'alpha' });
    const { errors } = validateRoster(roster(entries));
    expect(errors).toContain('entry 2: duplicate id');
    expect(errors).toContain('entry 2: duplicate match token');
    expect(errors).toContain('entry 2: invalid name');
  });

  it('rejects bad match tokens and hours', () => {
    const entries = eight();
    entries[0] = entry({ match: 'M1', weeklyHours: 0 });
    const { errors } = validateRoster(roster(entries));
    expect(errors).toContain('entry 1: invalid match token');
    expect(errors).toContain('entry 1: invalid weeklyHours');
  });

  it('rejects a non-object payload', () => {
    expect(validateRoster(null).errors).toEqual(['missing "employees" array']);
  });
});
