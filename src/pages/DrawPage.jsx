import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, errorMessage } from '../supabaseClient';
import { useTournament } from '../hooks/useTournament';
import { TEAM_COUNT } from '../config';
import ConfirmDialog from '../components/ConfirmDialog';
import Icon from '../components/Icons';

// A team's own number is remembered on THIS device only, so they can look at it again.
// It is never fetched from the server for other devices (numbers stay secret until lock).
const KEY = 'bunutan-my-draws';
const readMine = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
};
const saveMine = (teamId, number) => {
  try { localStorage.setItem(KEY, JSON.stringify({ ...readMine(), [teamId]: number })); } catch { /* ignore */ }
};

const STEPS = ['Find your team', 'Draw a card', 'Confirmed'];

function Stepper({ step }) {
  return (
    <ol className="stepper" aria-label="Progress">
      {STEPS.map((label, i) => {
        const n = i + 1;
        return (
          <li
            key={label}
            className={`step ${n < step ? 'is-done' : ''} ${n === step ? 'is-current' : ''}`}
            aria-current={n === step ? 'step' : undefined}
          >
            <span className="step-dot">{n < step ? <Icon name="check" size={14} /> : n}</span>
            <span className="step-label">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Progress({ drawn }) {
  return (
    <div>
      <div className="progress-label">
        <span>Bunutan progress</span>
        <b>{drawn} of {TEAM_COUNT} drawn</b>
      </div>
      <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={TEAM_COUNT} aria-valuenow={drawn}>
        <div className="progress-bar" style={{ width: `${(drawn / TEAM_COUNT) * 100}%` }} />
      </div>
    </div>
  );
}

// Slot-machine style reveal. The cycling digits are decoration only; it always settles on the real number.
function RevealCard({ number, animate }) {
  const [shown, setShown] = useState(animate ? null : number);
  const [settled, setSettled] = useState(!animate);

  useEffect(() => {
    if (!animate) return undefined;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setShown(number);
      setSettled(true);
      return undefined;
    }
    let ticks = 0;
    const id = setInterval(() => {
      ticks += 1;
      if (ticks > 16) {
        clearInterval(id);
        setShown(number);
        setSettled(true);
      } else {
        setShown(1 + Math.floor(Math.random() * TEAM_COUNT));
      }
    }, 90);
    return () => clearInterval(id);
  }, [number, animate]);

  return (
    <div className={`reveal-card ${settled && animate ? 'is-settled' : ''}`} role="img" aria-label={`Your number is ${number}`}>
      <span className={`reveal-num ${settled ? '' : 'is-rolling'}`}>{shown ?? '?'}</span>
    </div>
  );
}

export default function DrawPage() {
  const t = useTournament();
  const [teamId, setTeamId] = useState(null);
  const [query, setQuery] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [picked, setPicked] = useState(null); // which face-down card was tapped (visual only)
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [revealed, setRevealed] = useState(null); // number just drawn in this session

  if (t.loading) {
    return (
      <div className="state-msg" role="status">
        <span className="spinner" /> Loading…
      </div>
    );
  }
  if (t.error) return <p className="alert alert-error">Couldn't load the bunutan: {t.error}</p>;

  const team = teamId ? t.byId[teamId] : null;

  if (t.teams.length < TEAM_COUNT) {
    return (
      <div className="draw-wrap">
        <section className="draw-panel center">
          <Icon name="lock" size={32} className="gold" />
          <h1 style={{ fontSize: '2.4rem', marginTop: 10 }}>The bunutan hasn't opened yet</h1>
          <p className="muted">It opens once all seven teams are registered. Please check back soon.</p>
          <Link to="/" className="btn btn-ghost">View the tournament</Link>
        </section>
      </div>
    );
  }

  if (t.flags.bunutan_locked) {
    return (
      <div className="draw-wrap">
        <section className="draw-panel center">
          <Icon name="lock" size={32} className="gold" />
          <h1 style={{ fontSize: '2.4rem', marginTop: 10 }}>The bunutan is closed</h1>
          <p className="muted">All numbers have been assigned. Follow the bracket on the tournament page.</p>
          <Link to="/" className="btn btn-primary">View the bracket</Link>
        </section>
      </div>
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
    setPicked(null);
    t.reload();
  }

  const mine = team ? readMine()[team.id] : null;

  // ---- Step 3: reveal / already drawn
  if (team && (revealed != null || team.has_drawn)) {
    const number = revealed ?? mine;
    return (
      <div className="draw-wrap">
        <Stepper step={3} />
        <section className="draw-panel reveal-wrap">
          <span className="confirm-badge">
            <Icon name="check" size={16} /> {revealed != null ? 'Draw confirmed' : 'Already drawn'}
          </span>
          <h1 style={{ fontSize: 'clamp(2.2rem, 7vw, 3.4rem)' }}>{team.name}</h1>
          {number != null ? (
            <>
              <RevealCard number={number} animate={revealed != null} />
              <p className="muted" style={{ maxWidth: '46ch', margin: '0 auto 22px' }}>
                This is your official bunutan number. Keep it to yourself: every team's number stays hidden from
                everyone else until the admin locks the bunutan.
              </p>
            </>
          ) : (
            <>
              <div className="reveal-card is-hidden" aria-hidden="true">
                <span className="reveal-num">?</span>
              </div>
              <p className="muted" style={{ maxWidth: '46ch', margin: '0 auto 22px' }}>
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
      </div>
    );
  }

  // ---- Step 1: choose team
  if (!team) {
    const q = query.trim().toLowerCase();
    const list = t.teams.filter((x) => x.name.toLowerCase().includes(q));
    return (
      <div className="draw-wrap">
        <Stepper step={1} />
        <section className="draw-panel">
          <h1 style={{ fontSize: 'clamp(2.2rem, 6vw, 3rem)' }}>Find your team</h1>
          <p className="muted">Type or pick your registered team name. No account or password needed.</p>
          <div style={{ margin: '16px 0 18px' }}><Progress drawn={t.drawnCount} /></div>
          <div className="input-icon">
            <Icon name="search" size={18} />
            <input
              className="input"
              type="search"
              placeholder="Search team name…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
            />
          </div>
          <ul className="pick-list">
            {list.map((x) => (
              <li key={x.id}>
                <button className="pick-item" onClick={() => setTeamId(x.id)}>
                  <span>
                    <span className="avatar" aria-hidden="true">{x.name.trim().charAt(0).toUpperCase()}</span>
                    {x.name}
                  </span>
                  {x.has_drawn ? <span className="tag tag-win">Already drawn</span> : <Icon name="arrow" size={18} className="gold" />}
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="muted">No team matches “{query}”.</li>}
          </ul>
        </section>
      </div>
    );
  }

  // ---- Step 2: pick a hidden card
  const remaining = TEAM_COUNT - t.drawnCount;
  return (
    <div className="draw-wrap">
      <Stepper step={2} />
      <section className="draw-panel">
        <div className="draw-head">
          <p className="eyebrow">Drawing for</p>
          <h1 style={{ fontSize: 'clamp(2.2rem, 6vw, 3.2rem)' }}>{team.name}</h1>
          <p className="muted" style={{ maxWidth: '52ch', margin: '0 auto' }}>
            Pick any face-down card. The number is drawn at random on the server and stays hidden until you pick.
            {' '}{remaining} of {TEAM_COUNT} cards left.
          </p>
        </div>
        <Progress drawn={t.drawnCount} />
        <div className="draw-grid">
          {Array.from({ length: TEAM_COUNT }, (_, i) => {
            const gone = i >= remaining;
            return (
              <button
                key={i}
                className={`draw-card ${gone ? 'is-taken' : ''} ${confirming && picked === i ? 'is-selected' : ''}`}
                disabled={gone || busy}
                onClick={() => {
                  setError('');
                  setPicked(i);
                  setConfirming(true);
                }}
                aria-label={gone ? 'Card already drawn' : 'Face-down card, tap to draw'}
              >
                <span className="card-emblem">
                  <Icon name={gone ? 'check' : 'trophy'} size={gone ? 22 : 26} />
                </span>
                <span className="card-cap">{gone ? 'Drawn' : 'Tap to draw'}</span>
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
              setPicked(null);
              setError('');
            }}
          >
            <p>
              <strong>{team.name}</strong> will be given a random number. You can't redo it from this page.
            </p>
          </ConfirmDialog>
        )}
      </section>
    </div>
  );
}
