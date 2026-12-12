import type { Employee } from '../storage/types';

/** `Full name (Nickname.suffix)`, where the suffix is weekly hours (FR-001). */
export function employeeLabel(employee: Employee): string {
  const nickname = employee.match.charAt(0).toUpperCase() + employee.match.slice(1);
  return `${employee.name} (${nickname}.${employee.weeklyHours})`;
}
