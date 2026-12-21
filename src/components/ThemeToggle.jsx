import { useState } from 'react';
import Icon from './Icons';

const KEY = 'bunutan-theme';

// Dark is the brand default; light is an opt-in. The choice is remembered on this device only.
export default function ThemeToggle({ className = '', label = false }) {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'dark');

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#0B1120' : '#F3F5F9');
    try { localStorage.setItem(KEY, next); } catch { /* storage unavailable */ }
    setTheme(next);
  };

  const text = theme === 'dark' ? 'Light mode' : 'Dark mode';
  return (
    <button className={`icon-btn ${className}`} onClick={toggle} aria-label={`Switch to ${text.toLowerCase()}`} title={text}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
      {label && <span className="side-text">{text}</span>}
    </button>
  );
}
