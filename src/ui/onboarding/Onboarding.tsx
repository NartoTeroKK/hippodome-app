import type { Employee } from '../../storage/types';
import { employeeLabel } from '../employees';
import Card from '../components/Card';

type Props = { employees: Employee[]; onSelect: (employeeId: string) => void };

export default function Onboarding({ employees, onSelect }: Props) {
  return (
    <main className="shell">
      <header className="app-header">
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
      <footer className="muted">Nessun dato lascia il telefono</footer>
    </main>
  );
}
