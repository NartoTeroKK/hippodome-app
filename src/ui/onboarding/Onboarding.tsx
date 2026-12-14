import type { Employee } from '../../storage/types';
import { employeeLabel } from '../employees';
import Banner from '../components/Banner';
import Card from '../components/Card';
import LogoMark from '../components/LogoMark';

type Props = {
  employees: Employee[];
  onSelect: (employeeId: string) => void;
  error?: string;
};

export default function Onboarding({ employees, onSelect, error }: Props) {
  return (
    <main className="shell">
      <header className="app-header splash-header">
        <LogoMark size={56} className="logo-splash" />
        <h1>Hippodome</h1>
        <p className="muted">Chi sei? La scelta resta sul telefono e si può cambiare.</p>
      </header>
      <Card title="Seleziona il tuo nome">
        {error && <Banner tone="error">{error}</Banner>}
        <ul className="employees">
          {employees.map((employee) => (
            <li key={employee.id}>
              <button type="button" className="employee" onClick={() => onSelect(employee.id)}>
                <span>{employeeLabel(employee)}</span>
                <span className="employee-chevron" aria-hidden="true">
                  ›
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </main>
  );
}
