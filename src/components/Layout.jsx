import { Link, NavLink } from 'react-router-dom';

export default function Layout({ children }) {
  return (
    <div className="app">
      <header className="site-header">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true">B</span>
          <span>Bunutan <em>&amp; Bracket</em></span>
        </Link>
        <nav className="nav">
          <NavLink to="/" end>Tournament</NavLink>
          <NavLink to="/draw">Draw a number</NavLink>
        </nav>
      </header>
      <main className="container">{children}</main>
      <footer className="site-footer">
        <span>Results are recorded by the event admin and update live.</span>
        <Link to="/admin" className="admin-link">Admin</Link>
      </footer>
    </div>
  );
}

export function SetupNotice() {
  return (
    <div className="container">
      <div className="card">
        <h2>Supabase isn't configured yet</h2>
        <p>
          Copy <code>.env.example</code> to <code>.env</code>, fill in <code>VITE_SUPABASE_URL</code> and{' '}
          <code>VITE_SUPABASE_ANON_KEY</code>, then restart the dev server. See the README for the full setup.
        </p>
      </div>
    </div>
  );
}
