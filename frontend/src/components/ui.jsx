export function PageHeader({ title, subtitle, eyebrow = 'StudyDesk IQ', right }) {
  return (
    <header className="page-header">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      <div className="page-header-right">{right}</div>
    </header>
  );
}

export function Card({ title, subtitle, children, actions, className = '' }) {
  return (
    <section className={`card ${className}`.trim()}>
      {(title || subtitle || actions) && (
        <div className="card-header">
          <div>
            {title ? <h3>{title}</h3> : null}
            {subtitle ? <p className="card-subtitle">{subtitle}</p> : null}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function MetricCard({ label, value, status, tone = 'neutral', icon = '•', foot }) {
  return (
    <div className={`metric-card tone-${tone}`}>
      <div className="metric-top">
        <div className="metric-icon">{icon}</div>
        <Badge tone={tone}>{status}</Badge>
      </div>
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}</div>
      {foot ? <div className="metric-foot">{foot}</div> : null}
    </div>
  );
}

export function Badge({ children, tone = 'neutral' }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function ProgressBar({ label, value, tone = 'neutral', suffix = '%' }) {
  const safe = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="progress-block">
      <div className="progress-head">
        <span>{label}</span>
        <strong>{safe}{suffix}</strong>
      </div>
      <div className="progress-track">
        <div className={`progress-fill ${tone}`} style={{ width: `${safe}%` }} />
      </div>
    </div>
  );
}

export function EmptyState({ children = 'No data available yet.' }) {
  return <div className="empty-state">{children}</div>;
}
