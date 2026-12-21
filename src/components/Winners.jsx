import Celebration from './Celebration';
import Icon from './Icons';

const RANKS = ['First winner', 'Second winner'];

// Mounts the moment both semifinals have a winner, so the announcement plays live when the admin declares them.
export default function Winners({ winners, locked }) {
  if (winners.length !== 2) return null;
  return (
    <section className="winners dark-scope" aria-live="polite">
      <Celebration />
      <span className="award-chip">
        <Icon name="sparkles" size={14} /> {locked ? 'Official results' : 'Both semifinals complete'}
      </span>
      <h2>{locked ? 'Tournament winners' : 'Winners declared'}</h2>
      {!locked && <p className="muted small">Pending final confirmation by the admin.</p>}
      <div className="winners-grid">
        {winners.map((w, i) => (
          <article className={`winner-panel ${i === 0 ? 'is-first' : ''}`} style={{ '--d': `${400 + i * 260}ms` }} key={w.id}>
            <span className="winner-rank">{RANKS[i]}</span>
            <span className="winner-trophy">
              <Icon name="trophy" size={56} strokeWidth={1.3} />
            </span>
            <h3 className="winner-name">{w.name}</h3>
            {w.draw_number != null && (
              <span className="winner-number">
                Bunutan number <b>{w.draw_number}</b>
              </span>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
