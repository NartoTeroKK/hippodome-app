import { describe, expect, it } from 'vitest';
import type { Employee } from '../storage/types';
import { employeeLabel } from './employees';

const fake = (index: number): Employee => ({
  id: `e${index}`,
  name: `Person ${index}`,
  match: `match${index}`,
  weeklyHours: index % 2 ? 30 : 40,
});

describe('employeeLabel (owner decision 2026-12-13)', () => {
  it('shows only the real name, no nickname.suffix', () => {
    expect(employeeLabel(fake(1))).toBe('Person 1');
    expect(employeeLabel(fake(2))).toBe('Person 2');
  });
});
