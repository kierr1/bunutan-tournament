export default function Winners({ winners, locked }) {
  if (winners.length !== 2) return null;
  return (
    <section className="winners-banner" aria-live="polite">
      <p className="eyebrow">{locked ? 'Official event winners' : 'Semifinal winners'}</p>
      <div className="winners-row">
        {winners.map((w) => (
          <div className="winner-big" key={w.id}>
            <span className="trophy" aria-hidden="true">🏆</span>
            <span>{w.name}</span>
          </div>
        ))}
      </div>
      {!locked && <p className="muted">Pending final confirmation by the admin.</p>}
    </section>
  );
}
