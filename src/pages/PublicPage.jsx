import { Link } from 'react-router-dom';
import { useTournament } from '../hooks/useTournament';
import Bracket from '../components/Bracket';
import StatusBanner from '../components/StatusBanner';
import Winners from '../components/Winners';

export default function PublicPage() {
  const t = useTournament();

  if (t.loading) return <p className="muted">Loading tournament…</p>;
  if (t.error) return <p className="alert alert-error">Couldn't load the tournament: {t.error}</p>;

  // Numbers are hidden from the public until the bunutan is locked (enforced by the database).
  const revealed = t.flags.bunutan_locked;
  const sorted = [...t.teams].sort((a, b) => {
    if (revealed && a.draw_number != null && b.draw_number != null) return a.draw_number - b.draw_number;
    return a.name.localeCompare(b.name);
  });

  return (
    <>
      <section className="hero">
        <p className="eyebrow">Live tournament</p>
        <h1>Follow the bracket as it happens</h1>
        <p className="lead">This page updates automatically when the admin records a result. No refresh needed.</p>
      </section>

      <StatusBanner status={t.status} />
      <Winners winners={t.winners} locked={t.flags.results_locked} />

      {t.status.key === 'drawing' && (
        <div className="callout">
          <div>
            <strong>Is your team still waiting to draw?</strong>
            <span> Open the bunutan and draw your hidden card. No account needed.</span>
          </div>
          <Link to="/draw" className="btn btn-primary">Draw a number</Link>
        </div>
      )}

      <section className="card">
        <h2>Teams &amp; bunutan numbers</h2>
        {!revealed && t.teams.length > 0 && (
          <p className="muted small">
            The draw is blind: numbers stay hidden until the admin locks the bunutan, so it's fair for every team.
          </p>
        )}
        {t.teams.length === 0 ? (
          <p className="muted">No teams have been registered yet.</p>
        ) : (
          <ul className="team-list">
            {sorted.map((team) => (
              <li key={team.id}>
                <span className={`num-badge ${team.draw_number == null ? 'is-empty' : ''}`}>
                  {team.draw_number ?? (team.has_drawn ? '?' : '–')}
                </span>
                <span className="team-list-name">{team.name}</span>
                <span className="muted small">
                  {team.has_drawn ? (revealed ? 'Drawn' : 'Drawn · number hidden') : 'Not drawn yet'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2>Bracket</h2>
        <Bracket
          byCode={t.byCode}
          byId={t.byId}
          bunutanLocked={t.flags.bunutan_locked}
          winners={t.winners}
        />
      </section>
    </>
  );
}
