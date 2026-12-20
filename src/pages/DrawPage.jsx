import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, errorMessage } from '../supabaseClient';
import { useTournament } from '../hooks/useTournament';
import ConfirmDialog from '../components/ConfirmDialog';

// A team's own number is remembered on THIS device only, so they can look at it again.
// It is never fetched from the server for other devices (numbers stay secret until lock).
const KEY = 'bunutan-my-draws';
const readMine = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
};
const saveMine = (teamId, number) => {
  try { localStorage.setItem(KEY, JSON.stringify({ ...readMine(), [teamId]: number })); } catch { /* ignore */ }
};

export default function DrawPage() {
  const t = useTournament();
  const [teamId, setTeamId] = useState(null);
  const [query, setQuery] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [revealed, setRevealed] = useState(null); // number just drawn in this session

  if (t.loading) return <p className="muted">Loading…</p>;
  if (t.error) return <p className="alert alert-error">Couldn't load the bunutan: {t.error}</p>;

  const team = teamId ? t.byId[teamId] : null;

  if (t.teams.length < 7) {
    return (
      <section className="card center">
        <h1>The bunutan hasn't opened yet</h1>
        <p className="muted">It opens once all seven teams are registered. Please check back soon.</p>
        <Link to="/" className="btn btn-ghost">View the tournament</Link>
      </section>
    );
  }

  if (t.flags.bunutan_locked) {
    return (
      <section className="card center">
        <h1>The bunutan is closed</h1>
        <p className="muted">All numbers have been assigned. Follow the bracket on the tournament page.</p>
        <Link to="/" className="btn btn-primary">View the bracket</Link>
      </section>
    );
  }

  async function drawCard() {
    setBusy(true);
    setError('');
    // The team never picks a number: the server draws one at random for them.
    const { data, error: err } = await supabase.rpc('draw_number', { p_team_id: team.id });
    setBusy(false);
    if (err) {
      setError(errorMessage(err));
      t.reload();
      return;
    }
    saveMine(team.id, data);
    setRevealed(data);
    setConfirming(false);
    t.reload();
  }

  const mine = team ? readMine()[team.id] : null;

  // ---- Step 3: reveal / already drawn
  if (team && (revealed != null || team.has_drawn)) {
    const number = revealed ?? mine;
    return (
      <section className="card center confirmation">
        <p className="eyebrow">{revealed != null ? 'Draw confirmed' : 'Already drawn'}</p>
        <h1>{team.name}</h1>
        {number != null ? (
          <>
            <div className={`big-number ${revealed != null ? 'reveal' : ''}`} aria-label={`Your number is ${number}`}>
              {number}
            </div>
            <p className="muted">
              This is your official bunutan number. Keep it to yourself: every team's number stays hidden from
              everyone else until the admin locks the bunutan.
            </p>
          </>
        ) : (
          <>
            <div className="big-number is-hidden" aria-hidden="true">?</div>
            <p className="muted">
              This team has already drawn. Numbers are hidden from everyone until the admin locks the bunutan, then
              they appear on the tournament page.
            </p>
          </>
        )}
        <div className="row-gap">
          <Link to="/" className="btn btn-primary">View the tournament</Link>
          <button
            className="btn btn-ghost"
            onClick={() => {
              setTeamId(null);
              setRevealed(null);
            }}
          >
            Back
          </button>
        </div>
      </section>
    );
  }

  // ---- Step 1: choose team
  if (!team) {
    const q = query.trim().toLowerCase();
    const list = t.teams.filter((x) => x.name.toLowerCase().includes(q));
    return (
      <section className="card">
        <p className="eyebrow">Step 1 of 2</p>
        <h1>Find your team</h1>
        <p className="muted">Type or pick your registered team name. No account or password needed.</p>
        <input
          className="input"
          type="search"
          placeholder="Search team name…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
        <ul className="pick-list">
          {list.map((x) => (
            <li key={x.id}>
              <button className="pick-item" onClick={() => setTeamId(x.id)}>
                <span>{x.name}</span>
                {x.has_drawn && <span className="tag">Already drawn</span>}
              </button>
            </li>
          ))}
          {list.length === 0 && <li className="muted">No team matches “{query}”.</li>}
        </ul>
      </section>
    );
  }

  // ---- Step 2: pick a hidden card
  const remaining = 7 - t.drawnCount;
  return (
    <section className="card">
      <p className="eyebrow">Step 2 of 2</p>
      <h1>{team.name}</h1>
      <p className="muted">
        Pick any face-down card. The number is drawn at random and stays hidden until you pick. {remaining} of 7
        cards left.
      </p>
      <div className="number-grid">
        {Array.from({ length: 7 }, (_, i) => {
          const gone = i >= remaining;
          return (
            <button
              key={i}
              className={`number-btn card-back ${gone ? 'is-taken' : ''}`}
              disabled={gone || busy}
              onClick={() => {
                setError('');
                setConfirming(true);
              }}
              aria-label={gone ? 'Card already drawn' : 'Face-down card'}
            >
              <span className="n">{gone ? '' : '?'}</span>
              <span className="sub">{gone ? 'Drawn' : 'Tap to draw'}</span>
            </button>
          );
        })}
      </div>
      {error && !confirming && <p className="alert alert-error">{error}</p>}
      <button className="btn btn-ghost" onClick={() => setTeamId(null)}>← Not your team?</button>

      {confirming && (
        <ConfirmDialog
          title="Draw this card?"
          confirmLabel="Yes, draw it"
          busy={busy}
          error={error}
          onConfirm={drawCard}
          onCancel={() => {
            setConfirming(false);
            setError('');
          }}
        >
          <p>
            <strong>{team.name}</strong> will be given a random number. You can't redo it from this page.
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
}
