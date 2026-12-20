import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import Icon from './Icons';
import { EVENT } from '../config';

export function Brand({ to = '/' }) {
  return (
    <Link to={to} className="brand">
      <span className="brand-mark" aria-hidden="true">
        <Icon name="trophy" size={18} />
      </span>
      <span>
        {EVENT.brand[0]}
        <em>{EVENT.brand[1]}</em>
      </span>
    </Link>
  );
}

export default function Layout({ children }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  // Close the mobile menu whenever the page changes.
  useEffect(() => setOpen(false), [pathname]);

  // Admin screens bring their own shell (sidebar / login screen).
  if (pathname.startsWith('/admin')) return <div className="app">{children}</div>;

  return (
    <div className="app">
      <header className="site-header">
        <div className="header-inner">
          <Brand />
          <button
            className="menu-btn"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            <Icon name={open ? 'close' : 'menu'} />
          </button>
          <div className={`nav-panel ${open ? 'open' : ''}`}>
            <nav className="nav" aria-label="Main">
              <NavLink to="/" end>Tournament</NavLink>
              <NavLink to="/draw">Bunutan</NavLink>
            </nav>
            <Link to="/draw" className="btn btn-primary btn-sm">Start Bunutan</Link>
          </div>
        </div>
      </header>
      <main className="container">{children}</main>
      <footer className="site-footer">
        <div className="footer-inner">
          <span>Results are recorded by the event admin and update live.</span>
          <Link to="/admin" className="admin-link">Admin</Link>
        </div>
      </footer>
    </div>
  );
}

export function SetupNotice() {
  return (
    <div className="container" style={{ paddingTop: 48 }}>
      <div className="panel">
        <h2>Supabase isn't configured yet</h2>
        <p className="muted">
          Copy <code>.env.example</code> to <code>.env</code>, fill in <code>VITE_SUPABASE_URL</code> and{' '}
          <code>VITE_SUPABASE_ANON_KEY</code>, then restart the dev server. See the README for the full setup.
        </p>
      </div>
    </div>
  );
}
