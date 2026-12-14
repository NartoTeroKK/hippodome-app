import { Component, type ErrorInfo, type ReactNode } from 'react';
import Button from './Button';
import Card from './Card';
import LogoMark from './LogoMark';

type Props = { children: ReactNode };
type State = { error: Error | null };

/**
 * Last-resort boundary for render/lazy-chunk failures (e.g. a split view not
 * present in the service-worker cache after a deploy). Keeps a readable retry
 * screen instead of a blank document; never touches stored data.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Hippodome render error', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="shell">
        <header className="app-header splash-header">
          <LogoMark size={56} className="logo-splash" />
          <h1>Hippodome</h1>
        </header>
        <Card title="Riapri l'app">
          <p className="muted">
            Una parte dell'app non è disponibile. Controlla la connessione e ricarica: i dati sul
            telefono non vengono toccati.
          </p>
          <p className="row" style={{ marginTop: 'var(--space-3)' }}>
            <Button variant="primary" onClick={() => window.location.reload()}>
              Ricarica
            </Button>
          </p>
        </Card>
      </main>
    );
  }
}
