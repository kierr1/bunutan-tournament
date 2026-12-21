import { useEffect, useState } from 'react';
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
import ThemeToggle from '../components/ThemeToggle';
import { useToast } from '../components/Toast';
import Winners from '../components/Winners';

const NAV = [
  { key: 'overview', label: 'Overview', sub: 'Live status, bracket and results', icon: 'grid' },
  { key: 'teams', label: 'Team Management', sub: 'Register, rename and manage teams', icon: 'users' },
  { key: 'bunutan', label: 'Bunutan Management', sub: 'Draw progress, sharing and locking', icon: 'cards' },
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
  const toast = useToast();
  const [view, setView] = useState(() => {
    const h = window.location.hash.slice(1);
    return NAV.some((n) => n.key === h) ? h : 'overview';
  });
  const [collapsed, setCollapsed] = useState(false); // icon-only rail on desktop
  const [drawer, setDrawer] = useState(false); // slide-in sidebar on small screens
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState(null); // {id, name}
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!drawer) return undefined;
    const onKey = (e) => e.key === 'Escape' && setDrawer(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawer]);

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
  const activeIdx = Math.max(0, NAV.findIndex((n) => n.key === view));
  const current = NAV[activeIdx];

  const go = (key) => {
    setView(key);
    setDrawer(false);
    window.history.replaceState(null, '', `#${key}`);
    window.scrollTo({ top: 0 });
  };

  const closeDialog = () => {
    setDialog(null);
    setDialogError('');
  };

  // Runs a server call. Errors show in the dialog (or as a toast); success shows a toast and reloads.
  async function run(fn, { success } = {}) {
    setBusy(true);
    setDialogError('');
    const { error } = await fn();
    setBusy(false);
    if (error) {
      const msg = friendly(error);
      if (dialog) setDialogError(msg);
      else toast.error(msg);
      return false;
    }
    closeDialog();
    if (success) toast.success(success);
    await t.reload();
    return true;
  }

  async function addTeam(e) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    const ok = await run(() => supabase.from('teams').insert({ name }), { success: `${name} added` });
    if (ok) setNewName('');
  }

  async function saveRename() {
    const name = editing.name.trim();
    if (!name) return;
    const ok = await run(() => supabase.from('teams').update({ name }).eq('id', editing.id), { success: 'Team renamed' });
    if (ok) setEditing(null);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(drawUrl);
      setCopied(true);
      toast.success('Draw link copied');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Copy failed. Select the link and copy it manually.');
    }
  }

  const statusTone = t.status.key === 'final' || t.status.key === 'complete' ? 'gold' : t.status.key === 'registration' ? 'muted' : 'green';

  return (
    <div className={`admin-shell ${collapsed ? 'is-collapsed' : ''} ${drawer ? 'drawer-open' : ''}`}>
      {/* ---------- Sidebar: icon rail on desktop, slide-in drawer on small screens ---------- */}
      <aside className="sidebar" aria-label="Admin navigation">
        <div className="side-top">
          <Brand sub="Tournament control" />
          <button className="icon-btn collapse-btn" onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            <Icon name={collapsed ? 'expand' : 'collapse'} />
          </button>
          <button className="icon-btn drawer-close" onClick={() => setDrawer(false)} aria-label="Close menu">
            <Icon name="close" />
          </button>
        </div>

        <nav className="side-nav" style={{ '--idx': activeIdx }} aria-label="Admin">
          <span className="nav-indicator" aria-hidden="true" />
          {NAV.map((n) => (
            <button
              key={n.key}
              className={`side-link ${view === n.key ? 'active' : ''}`}
              aria-current={view === n.key ? 'page' : undefined}
              title={n.label}
              onClick={() => go(n.key)}
            >
              <Icon name={n.icon} size={19} />
              <span className="side-text">{n.label}</span>
            </button>
          ))}
        </nav>

        <div className="side-foot">
          <span className="side-email side-text" title={auth.session.user.email}>{auth.session.user.email}</span>
          <ThemeToggle className="side-btn" label />
          <Link to="/" className="icon-btn side-btn" title="View public site">
            <Icon name="external" /> <span className="side-text">View public site</span>
          </Link>
          <button className="icon-btn side-btn" onClick={auth.signOut} title="Log out">
            <Icon name="logout" /> <span className="side-text">Log out</span>
          </button>
        </div>
      </aside>
      <div className="scrim" onClick={() => setDrawer(false)} aria-hidden="true" />

      <div className="admin-main">
        {/* ---------- Top bar ---------- */}
        <header className="admin-topbar">
          <button className="icon-btn menu-open" onClick={() => setDrawer(true)} aria-label="Open menu" aria-expanded={drawer}>
            <Icon name="menu" />
          </button>
          <div className="top-title">
            <h1>{current.label}</h1>
            <p className="muted small">{current.sub}</p>
          </div>
          <span className={`status-chip tone-${statusTone}`} title={t.status.label}>
            <span className="live-dot" aria-hidden="true" /> <span className="chip-text">{t.status.label}</span>
          </span>
        </header>

        <div className="admin-content page-enter" key={view}>
          {/* =============== OVERVIEW =============== */}
          {view === 'overview' && (
            <>
              <div className="stat-strip stagger">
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
                  <div className={`stat-value ${locked ? 'gold' : ''}`}>{locked ? 'Locked' : 'Open'}</div>
                </div>
              </div>

              <StatusBanner status={t.status} />
              <Winners winners={t.winners} locked={resultsLocked} />

              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Bracket and match results</h2>
                    {locked && !resultsLocked && (
                      <p className="muted small" style={{ margin: 0 }}>
                        After each real match, press <strong>Select Winner</strong>. The winner advances on its own.
                      </p>
                    )}
                  </div>
                  {resultsLocked && <span className="pill pill-locked"><Icon name="lock" size={13} /> Results locked</span>}
                </div>
                <Bracket
                  byCode={t.byCode}
                  byId={t.byId}
                  bunutanLocked={locked}
                  admin
                  locked={resultsLocked}
                  onSelectWinner={(match) => setDialog({ type: 'winner', match, choice: match.winner_id || '' })}
                />
              </section>

              {locked && (
                <section className="panel panel-row">
                  <div>
                    <h2>Finalize tournament</h2>
                    <p className="muted" style={{ margin: 0 }}>
                      {resultsLocked
                        ? 'Results are locked. No further changes can be made.'
                        : t.winners.length === 2
                          ? 'Both semifinal winners are recorded. You can still edit results until you lock them.'
                          : 'Record both semifinal winners to declare the two official winners.'}
                    </p>
                  </div>
                  {!resultsLocked && (
                    <button className="btn btn-primary" disabled={t.winners.length !== 2} onClick={() => setDialog({ type: 'finalize' })}>
                      <Icon name="lock" size={16} /> Lock final results
                    </button>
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
                <form className="add-row" onSubmit={addTeam}>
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

              <ul className="admin-list stagger">
                {t.teams.map((team) => (
                  <li key={team.id}>
                    <span className={`num-badge ${team.draw_number == null ? 'is-empty' : ''}`}>{team.draw_number ?? '–'}</span>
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
                <div className="progress" style={{ margin: '14px 0' }} role="progressbar" aria-valuemin={0} aria-valuemax={TEAM_COUNT} aria-valuenow={t.drawnCount}>
                  <div className="progress-bar" style={{ width: `${(t.drawnCount / TEAM_COUNT) * 100}%` }} />
                </div>
                <p className="muted">
                  {locked
                    ? 'The bunutan is locked and the bracket has been generated.'
                    : 'Numbers are hidden from the public (only you can see them) until you lock. Locking reveals them, generates the bracket, and can’t be undone.'}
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
                <ul className="admin-list stagger">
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

      {/* ---------- Dialogs ---------- */}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          title="Remove team?"
          confirmLabel="Remove team"
          danger
          busy={busy}
          error={dialogError}
          onCancel={closeDialog}
          onConfirm={() => run(() => supabase.from('teams').delete().eq('id', dialog.team.id), { success: `${dialog.team.name} removed` })}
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
          onConfirm={() => run(() => supabase.rpc('admin_clear_draw', { p_team_id: dialog.team.id }), { success: 'Draw reset' })}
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
          onConfirm={() => run(() => supabase.rpc('lock_bunutan'), { success: 'Bunutan locked and bracket generated' })}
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
            run(
              () =>
                supabase.rpc('set_match_winner', {
                  p_code: dialog.match.code,
                  p_winner: dialog.choice || null,
                  p_confirm: Boolean(dialog.match.winner_id),
                }),
              { success: dialog.choice ? 'Winner recorded' : 'Result cleared' }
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
          onConfirm={() => run(() => supabase.rpc('finalize_results'), { success: 'Final results locked' })}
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
            <span className="num-badge sm">{team.draw_number}</span>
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
