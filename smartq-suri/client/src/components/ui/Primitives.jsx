const STATUS_VARIANT = {
  waiting: 'warning',
  're-queued': 'warning',
  called: 'info',
  serving: 'primary',
  'in-consultation': 'primary',
  hold: 'neutral',
  completed: 'success',
  skipped: 'danger',
  cancelled: 'danger',
  booked: 'info',
  pending: 'warning',
  confirmed: 'info',
  'checked-in': 'primary',
  'no-show': 'danger',
  open: 'success',
  available: 'success',
  busy: 'primary',
  break: 'warning',
  'on-break': 'warning',
  closed: 'neutral',
  offline: 'neutral',
  emergency: 'danger',
  priority: 'warning',
  appointment: 'info',
  'walk-in': 'neutral',
};

export function Badge({ status, children, variant }) {
  const v = variant || STATUS_VARIANT[status] || 'neutral';
  return <span className={`badge badge-${v}`}>{children || status}</span>;
}

export function Card({ title, actions, children, className = '' }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <div className="card-header">
          {title && <h2 className="card-title">{title}</h2>}
          {actions && <div style={{ display: 'flex', gap: '0.5rem' }}>{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--text-muted)' }}>
      <p style={{ fontWeight: 700, color: 'var(--text)', margin: '0 0 0.35rem' }}>{title}</p>
      {description && <p style={{ margin: '0 0 1rem', fontSize: '0.9rem' }}>{description}</p>}
      {action}
    </div>
  );
}

export function Modal({ open, title, onClose, children }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="card-header">
          <h3 className="card-title">{title}</h3>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function LoadingCards({ count = 3 }) {
  return (
    <div className="grid grid-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="card">
          <div className="skeleton" style={{ width: '60%', marginBottom: '0.75rem' }} />
          <div className="skeleton" style={{ width: '90%', height: '14px', marginBottom: '0.5rem' }} />
          <div className="skeleton" style={{ width: '40%', height: '14px' }} />
        </div>
      ))}
    </div>
  );
}
