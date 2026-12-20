const SOURCES = {
  'SF-1': { a: 'Winner of Match 1', b: 'Winner of Match 2' },
  'SF-2': { a: 'Winner of Match 3', b: null },
};

function TeamRow({ team, isWinner, isLoser, placeholder, bye }) {
  return (
    <div className={`team-row ${isWinner ? 'is-winner' : ''} ${isLoser ? 'is-loser' : ''} ${team ? '' : 'is-empty'}`}>
      <span className="team-num">{team?.draw_number ?? '·'}</span>
      <span className="team-name">{team ? team.name : placeholder || 'To be decided'}</span>
      {bye && <span className="tag">Bye</span>}
      {isWinner && <span className="tag tag-win">Winner</span>}
    </div>
  );
}

export function MatchCard({ match, byId, admin, locked, onSelectWinner }) {
  if (!match) return null;
  const a = match.team_a ? byId[match.team_a] : null;
  const b = match.team_b ? byId[match.team_b] : null;
  const src = SOURCES[match.code] || {};
  const ready = Boolean(a && b);
  const hasWinner = Boolean(match.winner_id);

  return (
    <div className={`match-card ${hasWinner ? 'is-done' : ''}`}>
      <div className="match-head">
        <span>{match.label}</span>
        <span className="match-state">
          {hasWinner ? 'Result in' : ready ? 'Awaiting result' : 'Waiting for teams'}
        </span>
      </div>
      <TeamRow
        team={a}
        placeholder={src.a}
        isWinner={hasWinner && match.winner_id === match.team_a}
        isLoser={hasWinner && match.winner_id !== match.team_a}
      />
      <TeamRow
        team={b}
        placeholder={src.b}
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

export default function Bracket({ byCode, byId, bunutanLocked, winners, admin = false, locked = false, onSelectWinner }) {
  if (!bunutanLocked) {
    return (
      <div className="empty-state">
        <strong>The bracket isn't ready yet.</strong>
        <p>It is generated automatically once the bunutan is complete and locked.</p>
      </div>
    );
  }
  const card = (code) => (
    <MatchCard
      key={code}
      match={byCode[code]}
      byId={byId}
      admin={admin}
      locked={locked}
      onSelectWinner={onSelectWinner}
    />
  );
  return (
    <div className="bracket">
      <div className="bracket-col">
        <h4 className="col-title">Round 1</h4>
        {card('R1-1')}
        {card('R1-2')}
        {card('R1-3')}
      </div>
      <div className="bracket-col bracket-col-mid">
        <h4 className="col-title">Semifinals</h4>
        {card('SF-1')}
        {card('SF-2')}
      </div>
      <div className="bracket-col bracket-col-end">
        <h4 className="col-title">Official winners</h4>
        {winners.length === 2 ? (
          winners.map((w) => (
            <div className="winner-chip" key={w.id}>
              <span aria-hidden="true">🏆</span> {w.name}
            </div>
          ))
        ) : (
          <div className="winner-chip is-pending">Decided by the two semifinals</div>
        )}
      </div>
    </div>
  );
}
