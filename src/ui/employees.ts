import type { Employee } from '../storage/types';

/** Display name only (owner decision 2026-12-13, supersedes nickname.suffix format). */
export function employeeLabel(employee: Employee): string {
  return employee.name;
}
