import { useEffect, useRef, useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import LiveDashboardPage from './pages/LiveDashboardPage';
import HistoryPage from './pages/HistoryPage';
import InsightsPage from './pages/InsightsPage';
import PosturePage from './pages/PosturePage';
import { api, socket } from './api/client';
import { Badge } from './components/ui';
import { getCombinedPostureAlert, relativeTimeFromTimestamp } from './lib/posture';

const ALERT_COOLDOWN_MS = 15000;

const navItems = [
  { to: '/', label: 'Live Dashboard', icon: '⚡', end: true, group: 'Monitor' },
  { to: '/posture', label: 'Posture Tracker', icon: '🪑', group: 'Monitor' },
  { to: '/history', label: 'History Log', icon: '📋', group: 'Analytics' },
  { to: '/insights', label: 'Insights & AI', icon: '🔬', group: 'Analytics' },
];

function Shell({ children }) {
  const [activeAlert, setActiveAlert] = useState(null);
  const [toasts, setToasts] = useState([]);
  const lastAlertRef = useRef({ key: null, time: 0 });

  useEffect(() => {
    const removeToast = (id) => setToasts((current) => current.filter((toast) => toast.id !== id));

    const pushToast = (toast) => {
      setToasts((current) => [toast, ...current].slice(0, 3));
      window.setTimeout(() => removeToast(toast.id), 5000);
    };

    const handleDetail = (detail, canToast = true) => {
      if (!detail) return;
      const alert = getCombinedPostureAlert(detail);
      if (alert.isAlert) {
        setActiveAlert(alert);
        const now = Date.now();
        const shouldToast = canToast && (
          alert.key !== lastAlertRef.current.key ||
          now - lastAlertRef.current.time > ALERT_COOLDOWN_MS
        );

        if (shouldToast) {
          lastAlertRef.current = { key: alert.key, time: now };
          pushToast({
            id: `${alert.key}-${now}`,
            tone: alert.tone,
            title: alert.title,
            message: alert.message,
          });
        }
      } else {
        setActiveAlert(null);
      }
    };

    api.get('/api/posture/live')
      .then((res) => handleDetail(res.data, false))
      .catch(() => undefined);

    const onDetail = (payload) => handleDetail(payload, true);

    socket.on('posture:detail', onDetail);

    return () => {
      socket.off('posture:detail', onDetail);
    };
  }, []);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-panel">
          <div className="brand">
            <div className="brand-mark">📐</div>
            <div>
              <div className="brand-title">StudyDesk IQ</div>
              <div className="brand-subtitle">Smart study environment monitor</div>
            </div>
          </div>

          <div className="nav-section">
            <div className="nav-group">Monitor</div>
            <nav className="nav-links">
              {navItems.filter((item) => item.group === 'Monitor').map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} className="nav-link">
                  <span className="nav-icon">{item.icon}</span>
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="nav-section">
            <div className="nav-group">Analytics</div>
            <nav className="nav-links">
              {navItems.filter((item) => item.group === 'Analytics').map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} className="nav-link">
                  <span className="nav-icon">{item.icon}</span>
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="sidebar-footer">
            <div className="status-pill success">
              <span className="status-dot" />
              MongoDB Live
            </div>
            <div className="sidebar-note">Alerts now use the live sensor distance together with posture, focus, blink, and score data from the Posture_Readings collection.</div>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <div className="mobile-brand">
          <div className="brand-mark">📐</div>
          <div>
            <div className="brand-title">StudyDesk IQ</div>
            <div className="brand-subtitle">Realtime IoT dashboard</div>
          </div>
        </div>

        {activeAlert ? (
          <div className={`global-posture-alert ${activeAlert.tone}`}>
            <div className="global-alert-copy">
              <strong>{activeAlert.title}</strong>
              <span>
                {activeAlert.message} Last updated {relativeTimeFromTimestamp(activeAlert.timestamp)}.
              </span>
            </div>
            <Badge tone={activeAlert.tone}>{activeAlert.label}</Badge>
          </div>
        ) : null}

        {children}

        <div className="toast-stack" aria-live="polite" aria-atomic="true">
          {toasts.map((toast) => (
            <div key={toast.id} className={`toast-card ${toast.tone}`}>
              <div>
                <strong>{toast.title}</strong>
                <p>{toast.message}</p>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<LiveDashboardPage />} />
        <Route path="/posture" element={<PosturePage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/insights" element={<InsightsPage />} />
      </Routes>
    </Shell>
  );
}
