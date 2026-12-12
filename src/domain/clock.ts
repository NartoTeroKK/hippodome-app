/** Dev-only fake clock (FR-007). Production always uses the system clock. */

export type ClockEnv = { DEV?: boolean; VITE_FAKE_CLOCK?: string };

export type Clock = {
  now: () => Date;
  fake: boolean;
};

export function createClock(env: ClockEnv): Clock {
  const raw = env.DEV ? env.VITE_FAKE_CLOCK : undefined;
  if (raw) {
    const fixed = new Date(raw);
    if (!Number.isNaN(fixed.getTime())) {
      return { now: () => new Date(fixed), fake: true };
    }
  }
  return { now: () => new Date(), fake: false };
}

export const clock: Clock = createClock(import.meta.env);
