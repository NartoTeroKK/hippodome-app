import { describe, expect, it } from 'vitest';
import type { Employee } from '../storage/types';
import { employeeLabel } from './employees';

const fake = (index: number): Employee => ({
  id: `e${index}`,
  name: `Person ${index}`,
  match: `match${index}`,
  weeklyHours: index % 2 ? 30 : 40,
});

describe('employeeLabel (FR-001)', () => {
  it('formats as Full name (match.hours)', () => {
    expect(employeeLabel(fake(1))).toBe('Person 1 (match1.30)');
    expect(employeeLabel(fake(2))).toBe('Person 2 (match2.40)');
  });
});
