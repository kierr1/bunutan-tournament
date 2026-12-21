import { useCallback, useEffect, useState } from 'react';

export default function ConfirmDialog({
  title,
  children,
  confirmLabel = 'Confirm',
  danger = false,
  busy = false,
  confirmDisabled = false,
  error = '',
  onConfirm,
  onCancel,
}) {
  const [closing, setClosing] = useState(false);

  // Play the exit transition before telling the parent to unmount the dialog.
  const cancel = useCallback(() => {
    if (closing) return;
    setClosing(true);
    setTimeout(onCancel, 170);
  }, [closing, onCancel]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && cancel();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, cancel]);

  return (
    <div
      className={`modal-backdrop ${closing ? 'is-closing' : ''}`}
      onMouseDown={(e) => e.target === e.currentTarget && !busy && cancel()}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <h3>{title}</h3>
        <div className="modal-body">{children}</div>
        {error && <p className="alert alert-error">{error}</p>}
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={cancel} disabled={busy}>
            Cancel
          </button>
          <button
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={busy || confirmDisabled}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
