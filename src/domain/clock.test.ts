import { describe, expect, it } from 'vitest';
import { createClock } from './clock';
import { toIsoDate } from './dates';

describe('fake clock (FR-007)', () => {
  it('uses VITE_FAKE_CLOCK in dev', () => {
    const clock = createClock({ DEV: true, VITE_FAKE_CLOCK: '2026-10-26T09:00:00' });
    expect(clock.fake).toBe(true);
    expect(clock.now().getTime()).toBe(new Date(2026, 9, 26, 9).getTime());
    expect(toIsoDate(clock.now())).toBe('2026-10-26');
  });

  it('ignores the fake clock in production', () => {
    const clock = createClock({ DEV: false, VITE_FAKE_CLOCK: '2026-10-26T09:00:00' });
    expect(clock.fake).toBe(false);
    expect(Math.abs(clock.now().getTime() - Date.now())).toBeLessThan(5_000);
  });

  it('falls back to the system clock on an invalid value', () => {
    const clock = createClock({ DEV: true, VITE_FAKE_CLOCK: 'not-a-date' });
    expect(clock.fake).toBe(false);
  });
});
