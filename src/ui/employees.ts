import type { Employee } from '../storage/types';

/** `Full name (Nickname.suffix)`, where the suffix is weekly hours (FR-001). */
export function employeeLabel(employee: Employee): string {
  return `${employee.name} (${employee.match}.${employee.weeklyHours})`;
}
