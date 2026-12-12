/**
 * Local roster (owner-supplied, never committed).
 *
 * The public bundle contains no names: the 8 entries are loaded once from a
 * JSON file on the device and kept in OPFS. `match` is the token printed on the
 * roster sheet (row anchor); `name` is what the UI shows.
 */
export type RosterEntry = {
  id: string;
  name: string;
  match: string;
  weeklyHours: number;
};

const ID = /^[a-z0-9-]{1,16}$/;
const MATCH = /^[a-z]{3,}$/;

export function validateRoster(value: unknown): { entries: RosterEntry[]; errors: string[] } {
  const errors: string[] = [];
  const raw = (value as { employees?: unknown })?.employees;
  if (!Array.isArray(raw)) return { entries: [], errors: ['missing "employees" array'] };
  if (raw.length !== 8) errors.push(`expected 8 entries, got ${raw.length}`);

  const entries: RosterEntry[] = [];
  const ids = new Set<string>();
  const matches = new Set<string>();

  for (const [index, item] of raw.entries()) {
    const entry = item as Partial<RosterEntry>;
    const where = `entry ${index + 1}`;
    if (typeof entry.id !== 'string' || !ID.test(entry.id)) errors.push(`${where}: invalid id`);
    if (typeof entry.name !== 'string' || !entry.name.trim() || entry.name.length > 60) {
      errors.push(`${where}: invalid name`);
    }
    const match = typeof entry.match === 'string' ? entry.match.trim().toLowerCase() : '';
    if (!MATCH.test(match)) errors.push(`${where}: invalid match token`);
    if (typeof entry.weeklyHours !== 'number' || !Number.isInteger(entry.weeklyHours) || entry.weeklyHours < 1 || entry.weeklyHours > 60) {
      errors.push(`${where}: invalid weeklyHours`);
    }
    if (typeof entry.id === 'string') {
      if (ids.has(entry.id)) errors.push(`${where}: duplicate id`);
      ids.add(entry.id);
    }
    if (match) {
      if (matches.has(match)) errors.push(`${where}: duplicate match token`);
      matches.add(match);
    }
    entries.push({
      id: String(entry.id ?? ''),
      name: String(entry.name ?? '').trim(),
      match,
      weeklyHours: Number(entry.weeklyHours ?? 0),
    });
  }
  return { entries: errors.length ? [] : entries, errors };
}

export async function readRosterFile(file: File): Promise<RosterEntry[]> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error('Il file non è JSON valido');
  }
  const { entries, errors } = validateRoster(parsed);
  if (errors.length) throw new Error(errors.join('; '));
  return entries;
}
