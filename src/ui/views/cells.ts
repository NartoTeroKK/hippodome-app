import type { Cell, ImportRecord } from '../../storage/types';

export function allCells(imports: ImportRecord[]): Cell[] {
  return imports.flatMap((item) => item.cells);
}

export function cellsFor(imports: ImportRecord[], employeeId: string): Cell[] {
  return allCells(imports).filter((cell) => cell.employeeId === employeeId);
}
