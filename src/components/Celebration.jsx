import { useMemo } from 'react';

// A short, subtle burst of gold specks. Pure CSS animation, plays once, hidden for reduced-motion users.
export default function Celebration({ count = 26, delay = 600 }) {
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.45;
        const dist = 90 + Math.random() * 170;
        return {
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist * 0.7 - 24,
          r: Math.round(Math.random() * 360),
          s: 0.6 + Math.random() * 0.8,
          d: Math.round(Math.random() * 260),
          k: i % 3,
        };
      }),
    [count]
  );
  return (
    <div className="celebrate" aria-hidden="true">
      {bits.map((b, i) => (
        <span
          key={i}
          className={`bit bit-${b.k}`}
          style={{ '--x': `${b.x}px`, '--y': `${b.y}px`, '--r': `${b.r}deg`, '--s': b.s, animationDelay: `${delay + b.d}ms` }}
        />
      ))}
    </div>
  );
}
