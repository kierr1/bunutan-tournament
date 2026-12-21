import { useEffect, useRef, useState } from 'react';
import Icon from './Icons';

const SOURCES = {
  'SF-1': { a: 'Winner of Match 1', b: 'Winner of Match 2' },
  'SF-2': { a: 'Winner of Match 3', b: null },
};

// upcoming = waiting for teams · ongoing = both teams set, no result yet · completed = winner recorded
const STATES = { upcoming: 'Upcoming', live: 'Ongoing', done: 'Completed' };

// `arriving` is decided once, when the row mounts after the page has loaded. That is exactly when a team
// has just advanced into this slot, so it waits for the connector line to finish drawing before sliding in.
function TeamRow({ team, isWinner, isLoser, placeholder, bye, winLabel, live }) {
  const [arriving] = useState(Boolean(live && team));
  return (
    <div
      className={`team-row ${isWinner ? 'is-winner' : ''} ${isLoser ? 'is-loser' : ''} ${team ? '' : 'is-empty'} ${arriving ? 'is-arriving' : ''}`}
    >
      <span className="team-num">{team?.draw_number ?? '·'}</span>
      <span className="team-name">{team ? team.name : placeholder || 'To be decided'}</span>
      {bye && <span className="tag tag-bye">Bye</span>}
      {isWinner && (
        <span className="tag tag-win">
          <Icon name="check" size={11} strokeWidth={2.6} /> {winLabel}
        </span>
      )}
    </div>
  );
}

export function MatchCard({ match, byId, admin, locked, onSelectWinner, live = false }) {
  if (!match) return null;
  const a = match.team_a ? byId[match.team_a] : null;
  const b = match.team_b ? byId[match.team_b] : null;
  const src = SOURCES[match.code] || {};
  const ready = Boolean(a && b);
  const hasWinner = Boolean(match.winner_id);
  const state = hasWinner ? 'done' : ready ? 'live' : 'upcoming';
  const winLabel = match.code.startsWith('SF') ? 'Winner' : 'Advances';

  return (
    <div className={`match-card is-${state}`}>
      <div className="match-head">
        <span className="match-no">{match.label}</span>
        <span className="state">
          <i aria-hidden="true" />
          {STATES[state]}
        </span>
      </div>
      {/* key = team id so a team sliding into the next round mounts fresh and animates in */}
      <TeamRow
        key={a?.id ?? 'a-empty'}
        team={a}
        live={live}
        placeholder={src.a}
        winLabel={winLabel}
        isWinner={hasWinner && match.winner_id === match.team_a}
        isLoser={hasWinner && match.winner_id !== match.team_a}
      />
      <TeamRow
        key={b?.id ?? 'b-empty'}
        team={b}
        live={live}
        placeholder={src.b}
        winLabel={winLabel}
        bye={match.code === 'SF-2' && Boolean(b)}
        isWinner={hasWinner && match.winner_id === match.team_b}
        isLoser={hasWinner && match.winner_id !== match.team_b}
      />
      {admin && ready && !locked && (
        <button
          className={hasWinner ? 'btn btn-ghost btn-sm' : 'btn btn-primary btn-sm'}
          onClick={() => onSelectWinner(match)}
        >
          {hasWinner ? 'Edit result' : 'Select Winner'}
        </button>
      )}
    </div>
  );
}

function WinnerSlot({ match, byId, rank }) {
  const w = match?.winner_id ? byId[match.winner_id] : null;
  const had = useRef(Boolean(w));
  const [fresh, setFresh] = useState(false);

  // A winner appearing after load gets the delayed "arrives from the semifinal" animation.
  useEffect(() => {
    if (w && !had.current) {
      setFresh(true);
      const t = setTimeout(() => setFresh(false), 3000);
      had.current = true;
      return () => clearTimeout(t);
    }
    had.current = Boolean(w);
    return undefined;
  }, [w]);

  return (
    <div className={`winner-slot ${w ? 'is-set' : ''} ${fresh ? 'is-fresh' : ''}`}>
      <Icon name="trophy" size={26} strokeWidth={1.5} />
      <div>
        <span className="slot-label">{rank} winner</span>
        <strong>{w ? w.name : 'To be decided'}</strong>
      </div>
    </div>
  );
}

export default function Bracket({ byCode, byId, bunutanLocked, admin = false, locked = false, onSelectWinner }) {
  // Flips to true after the first paint; anything that mounts later is a live update.
  const [live, setLive] = useState(false);
  useEffect(() => setLive(true), []);

  if (!bunutanLocked) {
    return (
      <div className="empty-state">
        <Icon name="lock" size={28} strokeWidth={1.5} />
        <strong>The bracket isn't ready yet</strong>
        <p>It is generated automatically once the bunutan is complete and locked.</p>
      </div>
    );
  }

  const done = (code) => Boolean(byCode[code]?.winner_id);
  const sf2 = byCode['SF-2'];
  const seed7 = sf2?.team_b ? byId[sf2.team_b] : null;
  const card = (code) => (
    <MatchCard match={byCode[code]} byId={byId} admin={admin} locked={locked} onSelectWinner={onSelectWinner} live={live} />
  );
  const on = (cond) => (cond ? 'on' : '');

  return (
    <div className="bracket-wrap">
      <p className="bracket-hint" aria-hidden="true">Swipe sideways to see every round →</p>
      <div className="bracket-scroll" tabIndex={0} role="region" aria-label="Tournament bracket, scrollable">
        <div className="bracket">
          <h4 className="col-title t1"><span>01</span> Opening matches</h4>
          <h4 className="col-title t2"><span>02</span> Semifinals</h4>
          <h4 className="col-title t3"><span>03</span> Two winners</h4>

          <div className="b-cell r11">{card('R1-1')}</div>
          <div className="b-cell r12">{card('R1-2')}</div>
          <div className="b-cell r13">{card('R1-3')}</div>
          <div className="b-cell bye">
            <div className="bye-card">
              <span className="tag tag-bye" style={{ justifySelf: 'start' }}>Bye</span>
              <div className="team-row">
                <span className="team-num">{seed7?.draw_number ?? 7}</span>
                <span className="team-name">{seed7?.name ?? 'Number 7'}</span>
              </div>
              <span className="muted small">Free pass to Semifinal 2</span>
            </div>
          </div>

          <div className="conn ca" aria-hidden="true">
            <span className={`c-top ${on(done('R1-1'))}`} />
            <span className={`c-bot ${on(done('R1-2'))}`} />
            <span className={`c-vert ${on(done('R1-1') || done('R1-2'))}`} />
            <span className={`c-out ${on(done('R1-1') && done('R1-2'))}`} />
          </div>
          <div className="conn cb" aria-hidden="true">
            <span className={`c-top ${on(done('R1-3'))}`} />
            <span className="c-bot on" />
            <span className={`c-vert ${on(done('R1-3'))}`} />
            <span className={`c-out ${on(done('R1-3'))}`} />
          </div>

          <div className="b-cell sf1">{card('SF-1')}</div>
          <div className="b-cell sf2">{card('SF-2')}</div>

          <div className="conn cc" aria-hidden="true"><span className={`c-line ${on(done('SF-1'))}`} /></div>
          <div className="conn cd" aria-hidden="true"><span className={`c-line ${on(done('SF-2'))}`} /></div>

          <div className="b-cell w1"><WinnerSlot match={byCode['SF-1']} byId={byId} rank="First" /></div>
          <div className="b-cell w2"><WinnerSlot match={byCode['SF-2']} byId={byId} rank="Second" /></div>
        </div>
      </div>
    </div>
  );
}
