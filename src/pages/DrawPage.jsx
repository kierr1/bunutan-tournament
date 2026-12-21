import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, errorMessage } from '../supabaseClient';
import { useTournament } from '../hooks/useTournament';
import { TEAM_COUNT } from '../config';
import Celebration from '../components/Celebration';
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

const STEPS = ['Find your team', 'Draw a ball', 'Confirmed'];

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
            <span className="step-dot">{n < step ? <Icon name="check" size={13} strokeWidth={2.4} /> : n}</span>
            <span className="step-label">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

// Seven dots: used ones are muted, remaining ones are gold rings. Updates the moment someone draws.
function Tracker({ drawn }) {
  const left = TEAM_COUNT - drawn;
  return (
    <div className="tracker" role="progressbar" aria-valuemin={0} aria-valuemax={TEAM_COUNT} aria-valuenow={drawn}>
      <div className="dot-row">
        {Array.from({ length: TEAM_COUNT }, (_, i) => (
          <span key={i} className={i < drawn ? 'is-used' : 'is-open'} style={{ '--i': i }} />
        ))}
      </div>
      <span className="tracker-text">
        <b>{left}</b> {left === 1 ? 'number' : 'numbers'} left · {drawn} of {TEAM_COUNT} drawn
      </span>
    </div>
  );
}

// Slot-machine style reveal. The cycling digits are decoration only; it always settles on the real number.
function RevealBall({ number, animate }) {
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
      if (ticks > 18) {
        clearInterval(id);
        setShown(number);
        setSettled(true);
      } else {
        setShown(1 + Math.floor(Math.random() * TEAM_COUNT));
      }
    }, 85);
    return () => clearInterval(id);
  }, [number, animate]);

  return (
    <div
      className={`reveal-ball ${settled ? 'is-settled' : 'is-rolling'} ${animate ? 'is-animated' : ''}`}
      role="img"
      aria-label={`Your number is ${number}`}
    >
      <span className="reveal-num">{shown ?? '?'}</span>
    </div>
  );
}

export default function DrawPage() {
  const t = useTournament();
  const [teamId, setTeamId] = useState(null);
  const [query, setQuery] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [picked, setPicked] = useState(null); // which ball was tapped (visual only)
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
        <section className="stage-panel dark-scope">
          <Icon name="lock" size={30} className="gold" strokeWidth={1.5} />
          <h1 className="stage-title">The bunutan hasn't opened yet</h1>
          <p className="muted">It opens once all seven teams are registered. Please check back soon.</p>
          <Link to="/" className="btn btn-ghost">View the tournament</Link>
        </section>
      </div>
    );
  }

  if (t.flags.bunutan_locked) {
    return (
      <div className="draw-wrap">
        <section className="stage-panel dark-scope">
          <Icon name="lock" size={30} className="gold" strokeWidth={1.5} />
          <h1 className="stage-title">The bunutan is closed</h1>
          <p className="muted">All numbers have been assigned. Follow the bracket on the tournament page.</p>
          <Link to="/" className="btn btn-primary">View the bracket</Link>
        </section>
      </div>
    );
  }

  async function drawBall() {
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

  // ---- Step 3: centre-stage reveal / already drawn
  if (team && (revealed != null || team.has_drawn)) {
    const number = revealed ?? mine;
    const fresh = revealed != null;
    return (
      <div className="draw-wrap">
        <Stepper step={3} />
        <section className="stage-panel stage-final dark-scope">
          <div className="spotlight" aria-hidden="true" />
          {fresh && <Celebration delay={1700} />}
          <span className="confirm-badge">
            <Icon name="check" size={15} strokeWidth={2.4} /> {fresh ? 'Draw confirmed' : 'Already drawn'}
          </span>
          <h1 className="stage-title">{team.name}</h1>
          {number != null ? (
            <>
              <RevealBall number={number} animate={fresh} />
              <p className="stage-note">
                This is your official bunutan number. Keep it to yourself: every team's number stays hidden until the
                admin locks the bunutan.
              </p>
            </>
          ) : (
            <>
              <div className="reveal-ball is-hidden" aria-hidden="true">
                <span className="reveal-num"><Icon name="lock" size={64} strokeWidth={1.2} /></span>
              </div>
              <p className="stage-note">
                This team has already drawn. Numbers are hidden from everyone until the admin locks the bunutan, then
                they appear on the tournament page.
              </p>
            </>
          )}
          <Tracker drawn={t.drawnCount} />
          <div className="row-gap" style={{ marginTop: 22 }}>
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
        <section className="stage-panel dark-scope">
          <span className="live-tag"><span className="live-pulse" /> Live bunutan</span>
          <h1 className="stage-title">Find your team</h1>
          <p className="muted stage-sub">Type or pick your registered team name. No account or password needed.</p>
          <Tracker drawn={t.drawnCount} />
          <div className="pick-box">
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
            <ul className="pick-list stagger">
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
          </div>
        </section>
      </div>
    );
  }

  // ---- Step 2: pick a ball
  const remaining = TEAM_COUNT - t.drawnCount;
  const hasPick = confirming && picked != null;
  return (
    <div className="draw-wrap">
      <Stepper step={2} />
      <section className="stage-panel dark-scope">
        <span className="live-tag"><span className="live-pulse" /> Live bunutan</span>
        <p className="stage-for">Drawing for</p>
        <h1 className="stage-title">{team.name}</h1>
        <p className="muted stage-sub">
          Pick any ball. The number is drawn at random on the server and stays hidden until you pick.
        </p>

        <div className="selection-tray">
          <div>
            <span className="tray-label">Your selection</span>
            <span className="tray-hint">{hasPick ? 'Ready to draw' : 'Nothing selected yet'}</span>
          </div>
          <span className={`tray-slot ${hasPick ? 'is-filled' : ''}`} aria-hidden="true">
            {hasPick ? '?' : ''}
          </span>
        </div>

        <div className={`ball-grid ${hasPick ? 'has-selection' : ''}`}>
          {Array.from({ length: TEAM_COUNT }, (_, i) => {
            const gone = i >= remaining;
            return (
              <div className="ball-cell" style={{ '--i': i }} key={i}>
                <button
                  className={`ball ${gone ? 'is-taken' : ''} ${hasPick && picked === i ? 'is-selected' : ''}`}
                  disabled={gone || busy}
                  onClick={() => {
                    setError('');
                    setPicked(i);
                    setConfirming(true);
                  }}
                  aria-label={gone ? 'Ball already drawn' : 'Hidden ball, select to draw'}
                >
                  {gone ? <Icon name="check" size={26} strokeWidth={1.8} /> : '?'}
                </button>
                <span className="ball-cap">{gone ? 'Drawn' : 'Available'}</span>
              </div>
            );
          })}
        </div>

        <Tracker drawn={t.drawnCount} />
        {error && !confirming && <p className="alert alert-error">{error}</p>}
        <button className="btn btn-ghost" style={{ marginTop: 22 }} onClick={() => setTeamId(null)}>← Not your team?</button>

        {confirming && (
          <ConfirmDialog
            title="Draw this ball?"
            confirmLabel="Yes, draw it"
            busy={busy}
            error={error}
            onConfirm={drawBall}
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
