import type { Employee } from '../../storage/types';
import { employeeLabel } from '../employees';
import { cellKey, parseCellInput } from './confirm';
import { LOW_CONFIDENCE, WEEKDAYS } from './limits';

type Props = {
  dates: string[];
  texts: Record<string, string>;
  scores: Record<string, number>;
  employees: Employee[];
  selectedId: string;
  onChange: (key: string, value: string) => void;
};

/**
 * Editable week table. One component per draft keeps every other week
 * untouched while the selected one is corrected.
 */
export default function DraftTable({
  dates,
  texts,
  scores,
  employees,
  selectedId,
  onChange,
}: Props) {
  return (
    <div className="import-scroll">
      <table className="import-table">
        <thead>
          <tr>
            <th />
            {dates.map((date, index) => (
              <th key={date}>
                {WEEKDAYS[index]}
                <br />
                <span className="muted">{date.slice(8)}/{date.slice(5, 7)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {employees.map((employee) => (
            <tr key={employee.id} className={employee.id === selectedId ? 'own-row' : undefined}>
              <th>{employeeLabel(employee)}</th>
              {dates.map((date) => {
                const key = cellKey(employee.id, date);
                const text = texts[key] ?? '';
                const parsed = parseCellInput(text);
                const invalid = parsed.kind === 'unread' || parsed.kind === 'empty';
                const score = scores[key];
                const low = !invalid && score !== undefined && score < LOW_CONFIDENCE;
                const classes = ['cell', invalid ? 'invalid' : low ? 'low-confidence' : '']
                  .filter(Boolean)
                  .join(' ');
                return (
                  <td key={date}>
                    <input
                      value={text}
                      onChange={(event) => onChange(key, event.target.value)}
                      placeholder={invalid ? 'non letto' : ''}
                      className={classes}
                      inputMode="text"
                      aria-label={`${employee.name} ${date}${low ? ', lettura incerta' : ''}`}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
