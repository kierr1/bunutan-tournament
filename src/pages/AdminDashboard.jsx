import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { supabase, errorMessage } from '../supabaseClient';
import { useTournament } from '../hooks/useTournament';
import { TEAM_COUNT } from '../config';
import Bracket from '../components/Bracket';
import ConfirmDialog from '../components/ConfirmDialog';
import Icon from '../components/Icons';
import { Brand } from '../components/Layout';
import StatusBanner from '../components/StatusBanner';
import Winners from '../components/Winners';

const NAV = [
  { key: 'overview', label: 'Overview', short: 'Overview', icon: 'grid' },
  { key: 'teams', label: 'Team Management', short: 'Teams', icon: 'users' },
  { key: 'bunutan', label: 'Bunutan Management', short: 'Bunutan', icon: 'cards' },
];

function friendly(error) {
  const msg = errorMessage(error);
  if (/duplicate key/i.test(msg)) return 'A team with that name already exists.';
  if (/row-level security|permission denied|not authorized/i.test(msg)) {
    return 'You are not authorized to do that. Please sign in again.';
  }
  return msg;
}

export default function AdminDashboard({ auth }) {
  // Frontend guard (UX only). The database enforces the real permissions.
  if (auth.loading) {
    return (
      <div className="state-msg" role="status">
        <span className="spinner" /> Checking session…
      </div>
    );
  }
  if (!auth.session || !auth.isAdmin) return <Navigate to="/admin/login" replace />;
  return <Dashboard auth={auth} />;
}

function Dashboard({ auth }) {
  const t = useTournament();
  const [view, setView] = useState(() => {
    const h = window.location.hash.slice(1);
    return NAV.some((n) => n.key === h) ? h : 'overview';
  });
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState(null); // {id, name}
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [copied, setCopied] = useState(false);

  if (t.loading) {
    return (
      <div className="state-msg" role="status">
        <span className="spinner" /> Loading dashboard…
      </div>
    );
  }
  if (t.error) return <p className="alert alert-error" style={{ margin: 20 }}>Couldn't load data: {t.error}</p>;

  const locked = t.flags.bunutan_locked;
  const resultsLocked = t.flags.results_locked;
  const drawUrl = `${window.location.origin}/draw`;
  const allDrawn = t.teams.length === TEAM_COUNT && t.drawnCount === TEAM_COUNT;
  const matchTotal = t.matches.length || 5;

  const go = (key) => {
    setView(key);
    setNotice('');
    window.history.replaceState(null, '', `#${key}`);
    window.scrollTo({ top: 0 });
  };

  const closeDialog = () => {
    setDialog(null);
    setDialogError('');
  };

  // Runs a server call, shows errors in the dialog (or page), reloads on success.
  async function run(fn, { keepOpenOnError = true } = {}) {
    setBusy(true);
    setDialogError('');
    setNotice('');
    const { error } = await fn();
    setBusy(false);
    if (error) {
      const msg = friendly(error);
      if (dialog && keepOpenOnError) setDialogError(msg);
      else setNotice(msg);
      return false;
    }
    closeDialog();
    await t.reload();
    return true;
  }

  async function addTeam(e) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    const ok = await run(() => supabase.from('teams').insert({ name }));
    if (ok) setNewName('');
  }

  async function saveRename() {
    const name = editing.name.trim();
    if (!name) return;
    const ok = await run(() => supabase.from('teams').update({ name }).eq('id', editing.id));
    if (ok) setEditing(null);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(drawUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setNotice('Copy failed. Select the link and copy it manually.');
    }
  }

  const current = NAV.find((n) => n.key === view);

  return (
    <div className="admin-shell">
      {/* ---------- Sidebar (desktop / tablet) ---------- */}
      <aside className="sidebar">
        <Brand />
        <nav className="side-nav" aria-label="Admin">
          {NAV.map((n) => (
            <button
              key={n.key}
              className={`side-link ${view === n.key ? 'active' : ''}`}
              aria-current={view === n.key ? 'page' : undefined}
              onClick={() => go(n.key)}
            >
              <Icon name={n.icon} size={20} /> {n.label}
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <span className="muted small">Signed in as {auth.session.user.email}</span>
          <Link to="/" className="btn btn-ghost btn-sm"><Icon name="external" size={16} /> View public site</Link>
          <button className="btn btn-ghost btn-sm" onClick={auth.signOut}><Icon name="logout" size={16} /> Log out</button>
        </div>
      </aside>

      <div className="admin-main">
        {/* ---------- Top bar (mobile) ---------- */}
        <header className="admin-topbar">
          <Brand />
          <div style={{ display: 'flex', gap: 8 }}>
            <Link to="/" className="btn btn-ghost btn-sm" aria-label="View public site"><Icon name="external" size={16} /></Link>
            <button className="btn btn-ghost btn-sm" onClick={auth.signOut}><Icon name="logout" size={16} /> Log out</button>
          </div>
        </header>

        <div className="admin-content">
          <div className="page-head">
            <p className="eyebrow">Super Admin</p>
            <h1>{current.label}</h1>
          </div>

          {notice && <p className="alert alert-error">{notice}</p>}

          {/* =============== OVERVIEW =============== */}
          {view === 'overview' && (
            <>
              <div className="stat-grid">
                <div className="stat">
                  <div className="stat-label">Teams registered</div>
                  <div className="stat-value">{t.teams.length}<small> / {TEAM_COUNT}</small></div>
                </div>
                <div className="stat">
                  <div className="stat-label">Numbers drawn</div>
                  <div className="stat-value">{t.drawnCount}<small> / {TEAM_COUNT}</small></div>
                </div>
                <div className="stat">
                  <div className="stat-label">Matches recorded</div>
                  <div className="stat-value">{t.played}<small> / {matchTotal}</small></div>
                </div>
                <div className="stat">
                  <div className="stat-label">Bunutan</div>
                  <div className="stat-value" style={{ color: locked ? 'var(--gold)' : 'var(--white)' }}>{locked ? 'Locked' : 'Open'}</div>
                </div>
              </div>

              <StatusBanner status={t.status} />
              <Winners winners={t.winners} locked={resultsLocked} />

              <section className="panel">
                <div className="panel-head">
                  <h2>Bracket and match results</h2>
                  {resultsLocked && <span className="pill pill-locked"><Icon name="lock" size={13} /> Results locked</span>}
                </div>
                {locked && !resultsLocked && (
                  <p className="muted">
                    Nothing is decided automatically. After each real match, click <strong>Select Winner</strong> and
                    choose who won. The winner moves forward on its own.
                  </p>
                )}
                <Bracket
                  byCode={t.byCode}
                  byId={t.byId}
                  bunutanLocked={locked}
                  winners={t.winners}
                  admin
                  locked={resultsLocked}
                  onSelectWinner={(match) => setDialog({ type: 'winner', match, choice: match.winner_id || '' })}
                />
              </section>

              {locked && (
                <section className="panel">
                  <div className="panel-head"><h2>Finalize tournament</h2></div>
                  {resultsLocked ? (
                    <p className="muted" style={{ margin: 0 }}>Results are locked. No further changes can be made.</p>
                  ) : (
                    <>
                      <p className="muted">
                        {t.winners.length === 2
                          ? 'Both semifinal winners are recorded. You can still edit results until you lock them.'
                          : 'Record both semifinal winners to declare the two official winners.'}
                      </p>
                      <button
                        className="btn btn-primary"
                        disabled={t.winners.length !== 2}
                        onClick={() => setDialog({ type: 'finalize' })}
                      >
                        <Icon name="lock" size={16} /> Lock final results
                      </button>
                    </>
                  )}
                </section>
              )}
            </>
          )}

          {/* =============== TEAM MANAGEMENT =============== */}
          {view === 'teams' && (
            <section className="panel">
              <div className="panel-head">
                <h2>Teams</h2>
                <span className="muted small">{t.teams.length} of {TEAM_COUNT} registered · {t.drawnCount} drawn</span>
              </div>

              {!locked && (
                <form className="link-row" style={{ marginTop: 0 }} onSubmit={addTeam}>
                  <input
                    className="input"
                    placeholder={t.teams.length >= TEAM_COUNT ? 'All seven teams registered' : 'New team name'}
                    value={newName}
                    maxLength={60}
                    disabled={t.teams.length >= TEAM_COUNT || busy}
                    onChange={(e) => setNewName(e.target.value)}
                  />
                  <button className="btn btn-primary" disabled={t.teams.length >= TEAM_COUNT || busy || !newName.trim()}>
                    <Icon name="plus" size={16} /> Add team
                  </button>
                </form>
              )}

              <ul className="admin-list">
                {t.teams.map((team) => (
                  <li key={team.id}>
                    <span className={`num-badge ${team.draw_number == null ? 'is-empty' : ''}`}>
                      {team.draw_number ?? '–'}
                    </span>
                    {editing?.id === team.id ? (
                      <input
                        className="input"
                        autoFocus
                        value={editing.name}
                        maxLength={60}
                        onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveRename();
                          if (e.key === 'Escape') setEditing(null);
                        }}
                      />
                    ) : (
                      <span className="row-name">{team.name}</span>
                    )}
                    <span className="row-actions">
                      {editing?.id === team.id ? (
                        <>
                          <button className="btn btn-primary btn-sm" onClick={saveRename} disabled={busy}>Save</button>
                          <button className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>Cancel</button>
                        </>
                      ) : (
                        <>
                          <button className="btn btn-ghost btn-sm" onClick={() => setEditing({ id: team.id, name: team.name })}>
                            <Icon name="edit" size={15} /> Rename
                          </button>
                          {!locked && team.has_drawn && (
                            <button className="btn btn-ghost btn-sm" onClick={() => setDialog({ type: 'clear', team })}>
                              <Icon name="undo" size={15} /> Reset draw
                            </button>
                          )}
                          {!locked && (
                            <button className="btn btn-ghost btn-sm danger-text" onClick={() => setDialog({ type: 'delete', team })}>
                              <Icon name="trash" size={15} /> Remove
                            </button>
                          )}
                        </>
                      )}
                    </span>
                  </li>
                ))}
                {t.teams.length === 0 && <li className="muted">Add the seven participating teams to begin.</li>}
              </ul>
            </section>
          )}

          {/* =============== BUNUTAN MANAGEMENT =============== */}
          {view === 'bunutan' && (
            <>
              <section className="panel">
                <div className="panel-head">
                  <h2>Bunutan status</h2>
                  <span className={`pill ${locked ? 'pill-locked' : 'pill-open'}`}>{locked ? 'Locked' : 'Open'}</span>
                </div>
                <div className="big-count">{t.drawnCount}<small> / {TEAM_COUNT} drawn</small></div>
                <div className="progress" style={{ margin: '12px 0' }} role="progressbar" aria-valuemin={0} aria-valuemax={TEAM_COUNT} aria-valuenow={t.drawnCount}>
                  <div className="progress-bar" style={{ width: `${(t.drawnCount / TEAM_COUNT) * 100}%` }} />
                </div>
                <p className="muted">
                  {locked
                    ? 'The bunutan is locked and the bracket has been generated.'
                    : `Numbers are hidden from the public (only you can see them) until you lock. Locking reveals them, generates the bracket, and can't be undone.`}
                </p>
                {!locked && (
                  <button className="btn btn-primary" disabled={!allDrawn} onClick={() => setDialog({ type: 'lock' })}>
                    <Icon name="lock" size={16} /> Lock bunutan &amp; generate bracket
                  </button>
                )}
              </section>

              <section className="panel">
                <div className="share-grid">
                  <div>
                    <h2>Share the bunutan</h2>
                    <p className="muted">Teams scan the QR code or open the link. No account needed.</p>
                    <div className="link-row">
                      <input className="input" readOnly value={drawUrl} onFocus={(e) => e.target.select()} aria-label="Draw page link" />
                      <button className="btn btn-ghost" onClick={copyLink}>
                        <Icon name={copied ? 'check' : 'copy'} size={16} /> {copied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                  <div className="qr" aria-label="QR code for the draw page">
                    <QRCodeSVG value={drawUrl} size={140} marginSize={1} />
                  </div>
                </div>
              </section>

              <section className="panel">
                <div className="panel-head"><h2>Draw status</h2></div>
                <ul className="admin-list" style={{ marginTop: 0 }}>
                  {t.teams.map((team) => (
                    <li key={team.id}>
                      <span className={`num-badge ${team.draw_number == null ? 'is-empty' : ''}`}>{team.draw_number ?? '–'}</span>
                      <span className="row-name">{team.name}</span>
                      <span className={`pill ${team.has_drawn ? 'pill-open' : ''}`}>{team.has_drawn ? 'Drawn' : 'Waiting'}</span>
                    </li>
                  ))}
                  {t.teams.length === 0 && <li className="muted">Register teams first. The bunutan opens once all seven are in.</li>}
                </ul>
              </section>
            </>
          )}
        </div>
      </div>

      {/* ---------- Bottom tab bar (mobile) ---------- */}
      <nav className="bottom-nav" aria-label="Admin">
        {NAV.map((n) => (
          <button
            key={n.key}
            className={`bottom-link ${view === n.key ? 'active' : ''}`}
            aria-current={view === n.key ? 'page' : undefined}
            onClick={() => go(n.key)}
          >
            <Icon name={n.icon} size={22} />
            {n.short}
          </button>
        ))}
      </nav>

      {/* ---------- Dialogs ---------- */}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          title="Remove team?"
          confirmLabel="Remove team"
          danger
          busy={busy}
          error={dialogError}
          onCancel={closeDialog}
          onConfirm={() => run(() => supabase.from('teams').delete().eq('id', dialog.team.id))}
        >
          <p><strong>{dialog.team.name}</strong> will be removed from the tournament.</p>
        </ConfirmDialog>
      )}

      {dialog?.type === 'clear' && (
        <ConfirmDialog
          title="Reset this team's draw?"
          confirmLabel="Reset draw"
          danger
          busy={busy}
          error={dialogError}
          onCancel={closeDialog}
          onConfirm={() => run(() => supabase.rpc('admin_clear_draw', { p_team_id: dialog.team.id }))}
        >
          <p>
            <strong>{dialog.team.name}</strong> will give up number <strong>{dialog.team.draw_number}</strong> and
            can draw again.
          </p>
        </ConfirmDialog>
      )}

      {dialog?.type === 'lock' && (
        <ConfirmDialog
          title="Lock the bunutan?"
          confirmLabel="Lock & generate bracket"
          busy={busy}
          error={dialogError}
          onCancel={closeDialog}
          onConfirm={() => run(() => supabase.rpc('lock_bunutan'))}
        >
          <p>
            This freezes all team numbers and generates the bracket: 1 vs 2, 3 vs 4, 5 vs 6, with number 7 getting a
            bye into Semifinal 2. This can't be undone.
          </p>
        </ConfirmDialog>
      )}

      {dialog?.type === 'winner' && (
        <WinnerDialog
          dialog={dialog}
          setDialog={setDialog}
          byId={t.byId}
          busy={busy}
          error={dialogError}
          onCancel={closeDialog}
          onConfirm={() =>
            run(() =>
              supabase.rpc('set_match_winner', {
                p_code: dialog.match.code,
                p_winner: dialog.choice || null,
                p_confirm: Boolean(dialog.match.winner_id),
              })
            )
          }
        />
      )}

      {dialog?.type === 'finalize' && (
        <ConfirmDialog
          title="Lock final results?"
          confirmLabel="Lock results"
          danger
          busy={busy}
          error={dialogError}
          onCancel={closeDialog}
          onConfirm={() => run(() => supabase.rpc('finalize_results'))}
        >
          <p>
            The official winners will be <strong>{t.winners.map((w) => w.name).join(' and ')}</strong>. After locking,
            no match result can be edited.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}

function WinnerDialog({ dialog, setDialog, byId, busy, error, onCancel, onConfirm }) {
  const { match, choice } = dialog;
  const a = byId[match.team_a];
  const b = byId[match.team_b];
  const editing = Boolean(match.winner_id);
  const [ack, setAck] = useState(false);
  const unchanged = (choice || null) === (match.winner_id || null);
  const nothingPicked = !editing && !choice;

  const pick = (value) => setDialog({ ...dialog, choice: value });

  return (
    <ConfirmDialog
      title={editing ? `Edit result: ${match.label}` : `Select winner: ${match.label}`}
      confirmLabel={editing ? 'Save change' : 'Confirm winner'}
      danger={editing}
      busy={busy}
      error={error}
      confirmDisabled={nothingPicked || unchanged || (editing && !ack)}
      onCancel={onCancel}
      onConfirm={onConfirm}
    >
      <div className="radio-list" role="radiogroup" aria-label="Winner">
        {[a, b].map((team) => (
          <label key={team.id} className={`radio-item ${choice === team.id ? 'is-on' : ''}`}>
            <input type="radio" name="winner" checked={choice === team.id} onChange={() => pick(team.id)} />
            <span className="num-badge" style={{ width: 34, height: 34, fontSize: '1.2rem' }}>{team.draw_number}</span>
            <span>{team.name}</span>
          </label>
        ))}
        {editing && (
          <label className={`radio-item ${choice === '' ? 'is-on' : ''}`}>
            <input type="radio" name="winner" checked={choice === ''} onChange={() => pick('')} />
            <span>Clear result (no winner yet)</span>
          </label>
        )}
      </div>
      {editing ? (
        <>
          <p className="alert alert-warn">
            This match already has a recorded winner. Changing it moves the new winner forward and resets the next
            match's result so it can be replayed.
          </p>
          <label className="check">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
            <span>I understand and want to change this result.</span>
          </label>
        </>
      ) : (
        <p className="muted small">The winner will automatically move to their next match.</p>
      )}
    </ConfirmDialog>
  );
}
