/** Storage contract types (SPEC FR-001/FR-006, PLAN T-04). */

/**
 * Roster entry. The public bundle ships no names: entries come from the
 * owner's local roster file and live in OPFS. `match` is the token printed on
 * the sheet, used as the row anchor.
 */
export type Employee = {
  id: string;
  name: string;
  match: string;
  weeklyHours: number;
};

export type CellKind = 'shift' | 'word' | 'unread' | 'empty';

export type Cell = {
  employeeId: string;
  date: string; // YYYY-MM-DD
  kind: CellKind;
  value: string; // non-shift word, stored verbatim (ASM-004)
  start: string; // HH:MM for shifts
  end: string; // HH:MM for shifts
};

export type ImportRecord = {
  id?: number;
  firstDate: string;
  lastDate: string;
  createdAt: string;
  cells: Cell[];
};

export type StorageSnapshot = {
  employees: Employee[];
  selection: string | null;
  imports: ImportRecord[];
  lastExportAt: string | null;
};
