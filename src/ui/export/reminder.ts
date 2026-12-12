/** Stale-export prompt rule (FR-006 / AC-018). */

const STALE_DAYS = 30;
const DAY_MS = 86_400_000;

export type ExportReminder = { show: boolean; reason: 'never' | 'stale' | null };

export function exportReminder(
  lastExportAt: string | null,
  hasData: boolean,
  now: Date,
): ExportReminder {
  if (!hasData) return { show: false, reason: null };
  if (!lastExportAt) return { show: true, reason: 'never' };
  const last = new Date(lastExportAt);
  if (Number.isNaN(last.getTime())) return { show: true, reason: 'never' };
  const age = (now.getTime() - last.getTime()) / DAY_MS;
  return age > STALE_DAYS ? { show: true, reason: 'stale' } : { show: false, reason: null };
}
