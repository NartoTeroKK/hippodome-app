import type { Employee } from '../../storage/types';
import { employeeLabel } from '../employees';
import Card from '../components/Card';
import LogoMark from '../components/LogoMark';

type Props = { employees: Employee[]; onSelect: (employeeId: string) => void };

export default function Onboarding({ employees, onSelect }: Props) {
  return (
    <main className="shell">
      <header className="app-header">
        <LogoMark size={56} className="logo-splash" />
        <h1>Hippodome</h1>
        <p className="muted">Chi sei? La scelta resta sul telefono e si può cambiare.</p>
      </header>
      <Card title="Seleziona il tuo nome">
        <ul className="employees">
          {employees.map((employee) => (
            <li key={employee.id}>
              <button type="button" className="employee" onClick={() => onSelect(employee.id)}>
                {employeeLabel(employee)}
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </main>
  );
}
