import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { errorMessage } from '../supabaseClient';
import { Brand } from '../components/Layout';
import Icon from '../components/Icons';

// Sign-in only. There is deliberately no sign-up form or sign-up call anywhere.
export default function AdminLogin({ auth }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (auth.loading) {
    return (
      <div className="state-msg" role="status">
        <span className="spinner" /> Checking session…
      </div>
    );
  }
  if (auth.session && auth.isAdmin) return <Navigate to="/admin" replace />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: err } = await auth.signIn(email.trim(), password);
    setBusy(false);
    if (err) setError(errorMessage(err) === 'Invalid login credentials' ? 'Invalid email or password.' : errorMessage(err));
  }

  return (
    <div className="login-screen">
      <div className="login-box">
        <Brand />
        <section className="login-card page-enter">
          <p className="eyebrow"><Icon name="shield" size={14} /> Super Admin</p>
          <h1>Sign in</h1>

          {auth.session && !auth.isAdmin && (
            <div className="alert alert-error">
              This account isn't authorized as a Super Admin.{' '}
              <button className="link-btn" onClick={auth.signOut}>Sign out</button>
            </div>
          )}

          <form onSubmit={submit} className="stack">
            <label className="field">
              <span>Email</span>
              <input
                className="input"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                className="input"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {error && <p className="alert alert-error" style={{ margin: 0 }}>{error}</p>}
            <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          </form>
          <p className="muted small" style={{ margin: '16px 0 0' }}>
            Participating teams don't need to sign in. Use the <Link to="/draw" className="gold">Bunutan page</Link> instead.
          </p>
        </section>
      </div>
    </div>
  );
}
