type Props = { label?: string };

export default function LoadingState({ label = 'Caricamento…' }: Props) {
  return (
    <div className="card loading-card" role="status" aria-busy="true">
      <p className="muted">{label}</p>
      <div className="skeleton-line" style={{ width: '55%' }} />
      <div className="skeleton-line" style={{ width: '80%' }} />
      <div className="skeleton-line" style={{ width: '65%' }} />
    </div>
  );
}
