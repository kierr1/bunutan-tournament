export default function StatusBanner({ status }) {
  return (
    <div className={`status status-${status.key}`} role="status">
      <span className="status-dot" aria-hidden="true" />
      <div>
        <strong>{status.label}</strong>
        <span className="status-detail"> {status.detail}</span>
      </div>
    </div>
  );
}
