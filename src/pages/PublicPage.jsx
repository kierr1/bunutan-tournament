import { Link } from 'react-router-dom';
import { useTournament } from '../hooks/useTournament';
import { EVENT, TEAM_COUNT } from '../config';
import Bracket from '../components/Bracket';
import Icon from '../components/Icons';
import StatusBanner from '../components/StatusBanner';
import Winners from '../components/Winners';

const INFO = [
  { icon: 'users', title: '7 teams', text: 'Every team registers once and takes part in the same bracket.' },
  { icon: 'shuffle', title: 'Blind draw', text: 'Numbers are drawn at random by the server, so nobody can pick or aim for one.' },
  { icon: 'flag', title: 'Knockout bracket', text: 'Three opening matches, then two semifinals. Number 7 gets a bye.' },
  { icon: 'trophy', title: 'Two winners', text: 'The winners of both semifinals are the official event winners.' },
];

export default function PublicPage() {
  const t = useTournament();

  if (t.loading) {
    return (
      <div className="state-msg" role="status">
        <span className="spinner" /> Loading tournament…
      </div>
    );
  }
  if (t.error) return <p className="alert alert-error">Couldn't load the tournament: {t.error}</p>;

  // Numbers are hidden from the public until the bunutan is locked (enforced by the database).
  const locked = t.flags.bunutan_locked;
  const sorted = [...t.teams].sort((a, b) => {
    if (locked && a.draw_number != null && b.draw_number != null) return a.draw_number - b.draw_number;
    return a.name.localeCompare(b.name);
  });

  const bunutan = locked
    ? { label: 'Locked', tone: 'is-gold' }
    : t.teams.length >= TEAM_COUNT
      ? { label: 'Open', tone: 'is-green' }
      : { label: 'Not open yet', tone: '' };
  const bracketLabel = t.flags.results_locked
    ? 'Complete'
    : locked
      ? `${t.played} of ${t.matches.length || 5} played`
      : 'Not generated';

  const toBracket = () => document.getElementById('bracket')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <>
      <section className="hero">
        <div>
          <span className={`live-pill live-${t.status.key}`}>
            <span className="live-dot" aria-hidden="true" />
            {t.status.label}
          </span>
          <h1>{EVENT.title}</h1>
          <p className="lead">
            {EVENT.tagline} {t.status.detail}
          </p>
          <div className="hero-actions">
            {locked ? (
              <button className="btn btn-primary btn-lg" onClick={toBracket}>
                View bracket <Icon name="arrow" size={18} />
              </button>
            ) : (
              <Link to="/draw" className="btn btn-primary btn-lg">
                Start Bunutan <Icon name="arrow" size={18} />
              </Link>
            )}
            {!locked && (
              <button className="btn btn-ghost btn-lg" onClick={toBracket}>
                Preview bracket
              </button>
            )}
          </div>
        </div>

        <aside className="snapshot stagger" aria-label="Tournament snapshot">
          <h2><Icon name="live" size={15} /> Tournament snapshot</h2>
          <div className="snap-row">
            <span className="snap-label">Participating teams</span>
            <span className="snap-value">
              {t.teams.length}
              <small> / {TEAM_COUNT}</small>
            </span>
          </div>
          <div className="snap-row">
            <span className="snap-label">Bunutan</span>
            <span className={`snap-chip ${bunutan.tone}`}>{bunutan.label}</span>
          </div>
          <div className="snap-row">
            <span className="snap-label">Bracket</span>
            <span className={`snap-chip ${locked ? 'is-green' : ''}`}>{bracketLabel}</span>
          </div>
          <div className="progress-label">
            <span>Numbers drawn</span>
            <b>{t.drawnCount} of {TEAM_COUNT}</b>
          </div>
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={TEAM_COUNT} aria-valuenow={t.drawnCount}>
            <div className="progress-bar" style={{ width: `${(t.drawnCount / TEAM_COUNT) * 100}%` }} />
          </div>
        </aside>
      </section>

      <Winners winners={t.winners} locked={t.flags.results_locked} />

      {t.status.key === 'drawing' && (
        <div className="callout">
          <div>
            <strong>Is your team still waiting to draw?</strong>
            <span className="muted"> Open the bunutan and draw your hidden card. No account needed.</span>
          </div>
          <Link to="/draw" className="btn btn-primary">Draw a number</Link>
        </div>
      )}

      <section className="section">
        <div className="section-head">
          <h2>How it works</h2>
          <p>A fair draw, a clear bracket, and results that update the moment the admin records them.</p>
        </div>
        <div className="info-grid stagger">
          {INFO.map((i) => (
            <div className="info-item" key={i.title}>
              <Icon name={i.icon} size={26} />
              <h3>{i.title}</h3>
              <p>{i.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section" id="bracket">
        <div className="section-head">
          <h2>Bracket</h2>
          <p>Updates live, so there is no need to refresh.</p>
        </div>
        <div className="panel bracket-panel">
          <Bracket byCode={t.byCode} byId={t.byId} bunutanLocked={locked} />
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Teams and bunutan numbers</h2>
          {!locked && t.teams.length > 0 && (
            <p>The draw is blind: numbers stay hidden until the admin locks the bunutan, so it's fair for every team.</p>
          )}
        </div>
        {t.teams.length === 0 ? (
          <div className="empty-state">
            <strong>No teams yet</strong>
            <p>Teams appear here as soon as the admin registers them.</p>
          </div>
        ) : (
          <ul className="team-grid stagger">
            {sorted.map((team) => (
              <li className="team-tile" key={team.id}>
                <span className={`num-badge ${team.draw_number == null ? 'is-empty' : ''}`}>
                  {team.draw_number ?? (team.has_drawn ? '?' : '–')}
                </span>
                <span className="team-tile-name">
                  {team.name}
                  <span className="team-tile-sub">
                    {team.has_drawn ? (locked ? 'Drawn' : 'Drawn, number hidden') : 'Not drawn yet'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
