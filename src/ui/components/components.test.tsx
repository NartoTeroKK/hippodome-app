import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import Banner from './Banner';
import Button from './Button';
import Card from './Card';
import Field from './Field';
import LoadingState from './LoadingState';
import SegmentedControl from './SegmentedControl';
import TabBar from './TabBar';

// Zero-dep SSR tests (F5 option A): primitives are presentational, so
// server-rendered markup assertions cover classes/aria/disabled contracts
// without a DOM test environment or new dependencies.

describe('Button', () => {
  it('renders primary variant and type', () => {
    const html = renderToString(<Button variant="primary" type="submit">Vai</Button>);
    expect(html).toContain('btn-primary');
    expect(html).toContain('type="submit"');
    expect(html).toContain('Vai');
  });

  it('renders disabled and block states', () => {
    const html = renderToString(
      <Button block disabled>
        Stop
      </Button>,
    );
    expect(html).toContain('btn-block');
    expect(html).toContain('disabled=""');
  });
});

describe('Banner', () => {
  it('error tone uses role alert, warn uses role status', () => {
    expect(renderToString(<Banner tone="error">Boom</Banner>)).toContain('role="alert"');
    expect(renderToString(<Banner tone="warn">Attenzione</Banner>)).toContain('role="status"');
    expect(renderToString(<Banner tone="warn">Attenzione</Banner>)).toContain('banner-warn');
  });
});

describe('Card and Field', () => {
  it('Card renders its title as h2 inside a card section', () => {
    const html = renderToString(<Card title="Backup">body</Card>);
    expect(html).toContain('<section class="card"');
    expect(html).toContain('<h2>Backup</h2>');
  });

  it('Field binds label to control via htmlFor and shows hint', () => {
    const html = renderToString(
      <Field label="Password" htmlFor="pw" hint="mai salvata">
        <input id="pw" type="password" />
      </Field>,
    );
    expect(html).toContain('<label for="pw">Password</label>');
    expect(html).toContain('mai salvata');
  });
});

describe('SegmentedControl', () => {
  it('marks only the selected option aria-pressed', () => {
    const html = renderToString(
      <SegmentedControl
        label="Periodo"
        options={[
          { value: 'week', label: 'Settimana' },
          { value: 'fortnight', label: 'Quindicina' },
        ]}
        value="fortnight"
        onChange={() => {}}
      />,
    );
    expect(html).toContain('role="group"');
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toContain('aria-pressed="false"');
    expect(html.indexOf('Quindicina')).toBeGreaterThan(html.indexOf('aria-pressed="true"'));
  });
});

describe('TabBar', () => {
  it('renders four destinations with exactly one current page', () => {
    const html = renderToString(<TabBar active="calendar" onSelect={() => {}} />);
    expect(html).toContain('aria-label="Navigazione principale"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    for (const label of ['Turni', 'Calendario', 'Importa', 'Impostazioni']) {
      expect(html).toContain(label);
    }
  });
});

describe('LoadingState', () => {
  it('exposes busy status with its label', () => {
    const html = renderToString(<LoadingState label="Lettura in corso…" />);
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('Lettura in corso…');
    expect(html).toContain('skeleton-line');
  });
});
