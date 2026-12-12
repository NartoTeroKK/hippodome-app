import { describe, expect, it } from 'vitest';
import { exportReminder } from './reminder';

const now = new Date(2026, 11, 12, 12, 0, 0);
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();

describe('exportReminder (AC-018)', () => {
  it('prompts when data exists and no export was ever made', () => {
    expect(exportReminder(null, true, now)).toEqual({ show: true, reason: 'never' });
  });

  it('prompts after 30 days', () => {
    expect(exportReminder(daysAgo(31), true, now)).toEqual({ show: true, reason: 'stale' });
  });

  it('does not prompt at exactly 30 days', () => {
    expect(exportReminder(daysAgo(30), true, now)).toEqual({ show: false, reason: null });
  });

  it('does not prompt for a recent export', () => {
    expect(exportReminder(daysAgo(3), true, now)).toEqual({ show: false, reason: null });
  });

  it('never prompts without data', () => {
    expect(exportReminder(null, false, now)).toEqual({ show: false, reason: null });
    expect(exportReminder(daysAgo(90), false, now)).toEqual({ show: false, reason: null });
  });

  it('treats an unparsable date as never exported', () => {
    expect(exportReminder('nope', true, now)).toEqual({ show: true, reason: 'never' });
  });
});
