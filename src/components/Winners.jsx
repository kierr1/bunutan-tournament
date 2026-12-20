import Icon from './Icons';

const RANKS = ['First winner', 'Second winner'];

export default function Winners({ winners, locked }) {
  if (winners.length !== 2) return null;
  return (
    <section className="winners" aria-live="polite">
      <p className="eyebrow">{locked ? 'Official result' : 'Both semifinals are done'}</p>
      <h2>{locked ? 'Tournament winners' : 'Winners declared'}</h2>
      {!locked && <p className="muted">Pending final confirmation by the admin.</p>}
      <div className="winners-grid">
        {winners.map((w, i) => (
          <article className="winner-card" style={{ '--d': `${i * 220}ms` }} key={w.id}>
            <span className="winner-rank">{RANKS[i]}</span>
            <span className="winner-trophy">
              <Icon name="trophy" size={38} />
            </span>
            <h3 className="winner-name">{w.name}</h3>
            {w.draw_number != null && (
              <span className="winner-number">
                Bunutan number<b>{w.draw_number}</b>
              </span>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
