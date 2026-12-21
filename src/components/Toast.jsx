import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import Icon from './Icons';

const noop = () => {};
const ToastContext = createContext({ success: noop, error: noop, info: noop });
export const useToast = () => useContext(ToastContext);

const ICON = { success: 'success', error: 'alert', info: 'info' };
const LIFE = { success: 3600, info: 3600, error: 6500 };

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id) => {
    setItems((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 280);
  }, []);

  const push = useCallback(
    (type, message) => {
      const id = ++nextId.current;
      setItems((list) => [...list.slice(-2), { id, type, message }]);
      setTimeout(() => dismiss(id), LIFE[type]);
    },
    [dismiss]
  );

  const api = useMemo(
    () => ({ success: (m) => push('success', m), error: (m) => push('error', m), info: (m) => push('info', m) }),
    [push]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts">
        {items.map((t) => (
          <div
            key={t.id}
            className={`toast toast-${t.type} ${t.leaving ? 'is-leaving' : ''}`}
            style={{ '--life': `${LIFE[t.type]}ms` }}
            role={t.type === 'error' ? 'alert' : 'status'}
          >
            <Icon name={ICON[t.type]} size={20} className="toast-icon" />
            <span className="toast-msg">{t.message}</span>
            <button className="toast-x" onClick={() => dismiss(t.id)} aria-label="Dismiss notification">
              <Icon name="close" size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
