import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ControlPanel from "./components/ControlPanel";
import LiveDashboard from "./components/LiveDashboard";
import NoiseAlert from "./components/NoiseAlert";
import PastStays from "./components/PastStays";
import SensorTiles from "./components/SensorTiles";
import { getAnalyticsData, subscribeToDemoUpdates } from "./services/api";
import "./App.css";

const NAV_ITEMS = [
  {
    id: "live",
    label: "Live Monitor",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="18" height="18">
        <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />
        <path d="M12 2v2M12 20v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M2 12h2M20 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
      </svg>
    ),
  },
  {
    id: "analytics",
    label: "Analytics",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="18" height="18">
        <path d="M18 20V10M12 20V4M6 20v-6" />
      </svg>
    ),
  },
  {
    id: "history",
    label: "Past Sessions",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="18" height="18">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 3" />
      </svg>
    ),
  },
];

const QUALITY_COLORS = ["#16a34a", "#f59e0b", "#ef4444"];

const tooltipStyle = {
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: "14px",
  boxShadow: "0 20px 45px rgba(15, 23, 42, 0.12)",
};

const getInitialTheme = () => {
  if (typeof window === "undefined") return "light";

  const saved = window.localStorage.getItem("smartdesk-theme");
  if (saved === "light" || saved === "dark") return saved;

  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

function Sidebar({ active, onNav, theme, onToggleTheme }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="sidebar-brand-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" width="20" height="20">
            <rect x="2" y="3" width="20" height="14" rx="2" />
            <path d="M8 21h8M12 17v4" />
          </svg>
        </div>
        <div>
          <div className="sidebar-brand-name">SmartDesk</div>
          <div className="sidebar-brand-sub">Friendly Study Dashboard</div>
        </div>
      </div>

      <div className="sidebar-online">
        <span className="online-dot" />
        <span className="online-text">Dashboard Online</span>
      </div>

      <nav className="sidebar-nav">
        <span className="sidebar-section-label">Menu</span>
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`sidebar-nav-btn ${active === item.id ? "active" : ""}`}
            onClick={() => onNav(item.id)}
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-label">{item.label}</span>
            {active === item.id && <span className="nav-active-bar" />}
          </button>
        ))}
      </nav>

      <div className="sidebar-tools">
        <button type="button" className="theme-toggle" onClick={onToggleTheme}>
          {theme === "dark" ? "☀️ Switch to light mode" : "🌙 Switch to dark mode"}
        </button>
        <p className="sidebar-tip">
          Green means healthy study conditions. Orange or red means something may be hurting focus.
        </p>
      </div>

      <div className="sidebar-foot">...</div>
    </aside>
  );
}

function Card({ title, subtitle, children, className = "" }) {
  return (
    <section className={`card ${className}`}>
      {(title || subtitle) && (
        <div className="card-hd">
          <div className="card-title-wrap">
            {title && <h2 className="card-title">{title}</h2>}
            {subtitle && <p className="card-subtitle">{subtitle}</p>}
          </div>
        </div>
      )}
      <div className="card-body">{children}</div>
    </section>
  );
}

function DemoBadge() {
  return <span className="demo-badge">Live data</span>;
}

function MetricCard({ icon, label, value, note, accent }) {
  return (
    <div className="metric-card" style={{ "--metric-accent": accent }}>
      <div className="metric-card-top">
        <span className="metric-icon">{icon}</span>
        <span className="metric-label">{label}</span>
      </div>
      <div className="metric-value">{value}</div>
      <div className="metric-note">{note}</div>
    </div>
  );
}

function GuidancePanel() {
  const items = [
    {
      icon: "🪑",
      title: "Distance",
      text: "Around 40–50 cm from the desk usually means better posture.",
    },
    {
      icon: "🔇",
      title: "Sound",
      text: "Lower sound levels are easier for deep work and memory tasks.",
    },
    {
      icon: "🌡️",
      title: "Temperature",
      text: "A room near 22–24°C tends to feel comfortable during longer sessions.",
    },
    {
      icon: "🎯",
      title: "Focus score",
      text: "This combines posture, sound, and comfort into one easy score.",
    },
  ];

  return (
    <div className="friendly-grid">
      {items.map((item) => (
        <div key={item.title} className="friendly-item">
          <div className="friendly-icon">{item.icon}</div>
          <div>
            <div className="friendly-title">{item.title}</div>
            <div className="friendly-text">{item.text}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function LoadingState({ title, text }) {
  return (
    <div className="empty-state compact">
      <div className="empty-title">{title}</div>
      <div className="empty-text">{text}</div>
    </div>
  );
}

function LivePage() {
  return (
    <div className="page">
      <div className="page-hd">
        <div>
          <div className="page-topline">
            <DemoBadge />
            <span className="page-helper"> </span>
          </div>
          <h1 className="page-title">Live Monitor</h1>
          <p className="page-sub">
            Clear live metrics so anyone can quickly understand what helps or hurts a study session.
          </p>
        </div>

        <ControlPanel />
      </div>

      <NoiseAlert />

      <Card
        title="Live desk metrics"
        subtitle="Green is healthy, orange means keep an eye on it, and red means it is worth adjusting."
        className="mb-6"
      >
        <SensorTiles />
      </Card>

      <div className="two-col mb-6">
        <Card
          title="Current session summary"
          subtitle="The original summary stats are kept here, now highlighted with plain-English context."
        >
          <LiveDashboard />
        </Card>

        <Card title="How to read the numbers" subtitle="A quick guide for first-time users.">
          <GuidancePanel />
        </Card>
      </div>
    </div>
  );
}

function AnalyticsPage() {
  const [analytics, setAnalytics] = useState(null);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      const res = await getAnalyticsData();
      if (mounted) setAnalytics(res.data);
    };

    load();
    const unsubscribe = subscribeToDemoUpdates(load);

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  if (!analytics) {
    return (
      <div className="page">
        <LoadingState
          title="Loading analytics"
          text="Preparing the demo charts and metric highlights."
        />
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-hd">
        <div>
          <div className="page-topline">
            <DemoBadge />
            <span className="page-helper">Simple charts that explain study sessions at a glance</span>
          </div>
          <h1 className="page-title">Analytics</h1>
          <p className="page-sub">
            Use these charts to spot when you study best, what affects focus, and how steady your
            sessions have been.
          </p>
        </div>
      </div>

      <div className="stat-row mb-6">
        <MetricCard
          icon="⏱️"
          label="Total study time"
          value={analytics.overview.totalStudyTimeLabel}
          note={`Across ${analytics.overview.totalSessions} demo sessions`}
          accent="#16a34a"
        />
        <MetricCard
          icon="🎯"
          label="Average focus score"
          value={`${analytics.overview.avgFocusScore}%`}
          note="Higher scores usually mean steadier attention"
          accent="#4f46e5"
        />
        <MetricCard
          icon="📚"
          label="Total sessions"
          value={analytics.overview.totalSessions}
          note={`${analytics.overview.mostProductiveDay} had the most study time`}
          accent="#f59e0b"
        />
        <MetricCard
          icon="🪑"
          label="Posture warnings"
          value={analytics.overview.postureWarnings}
          note="A reminder to reset your sitting position earlier"
          accent="#ef4444"
        />
      </div>

      <div className="two-col mb-6">
        <Card
          title="Study time this week"
          subtitle="Taller bars mean you spent more time studying that day."
        >
          <div className="chart-block">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={analytics.weeklyStudyData}>
                <defs>
                  <linearGradient id="studyHoursGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.45} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="4 4" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} tickFormatter={(value) => `${value}h`} />
                <Tooltip
                  cursor={{ fill: "rgba(99, 102, 241, 0.08)" }}
                  contentStyle={tooltipStyle}
                  formatter={(value) => [`${value} hours`, "Study time"]}
                />
                <Bar dataKey="hours" fill="url(#studyHoursGradient)" radius={[12, 12, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="chart-caption">
            You spent the most study time on {analytics.overview.mostProductiveDay}. That is a good
            place to plan bigger tasks or revision blocks.
          </p>
        </Card>

        <Card
          title="Best focus times"
          subtitle="Use this to schedule harder work during your strongest attention window."
        >
          <div className="chart-block">
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={analytics.focusByTime}>
                <defs>
                  <linearGradient id="focusGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#14b8a6" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#14b8a6" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="4 4" />
                <XAxis dataKey="time" tickLine={false} axisLine={false} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  domain={[60, 100]}
                  tickFormatter={(value) => `${value}%`}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => [`${value}%`, "Focus score"]}
                />
                <Area
                  type="monotone"
                  dataKey="focus"
                  stroke="#14b8a6"
                  strokeWidth={3}
                  fill="url(#focusGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="chart-caption">
            The demo trend is strongest from 9 AM to 11 AM, so that is a smart time for demanding
            subjects.
          </p>
        </Card>
      </div>

      <div className="two-col mb-6">
        <Card
          title="Session quality breakdown"
          subtitle="This shows how many sessions felt excellent, good, or interrupted."
        >
          <div className="chart-block pie-wrap">
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => [`${value} sessions`, "Count"]}
                />
                <Pie
                  data={analytics.sessionQuality}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={68}
                  outerRadius={92}
                  paddingAngle={4}
                >
                  {analytics.sessionQuality.map((entry, index) => (
                    <Cell key={entry.name} fill={QUALITY_COLORS[index % QUALITY_COLORS.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="quality-legend">
            {analytics.sessionQuality.map((item, index) => (
              <div key={item.name} className="quality-legend-item">
                <span
                  className="quality-swatch"
                  style={{ background: QUALITY_COLORS[index % QUALITY_COLORS.length] }}
                />
                <span>{item.name}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>
        </Card>

        <Card
          title="Noise and focus"
          subtitle="A quieter room usually supports stronger attention during longer study blocks."
        >
          <div className="impact-list">
            {analytics.noiseVsFocus.map((item) => (
              <div key={item.band} className="impact-row">
                <div className="impact-head">
                  <span className="impact-label">{item.band} room</span>
                  <span className="impact-value">
                    {item.sound} dB · {item.focus}% focus
                  </span>
                </div>
                <div className="impact-track">
                  <div className="impact-bar" style={{ width: `${item.focus}%` }} />
                </div>
              </div>
            ))}
          </div>
          <p className="chart-caption">
            Once noise moves into the busy range, focus falls noticeably. That makes headphones or a
            quieter desk setup a practical improvement.
          </p>
        </Card>
      </div>

      <div className="insights-row mb-6">
        {analytics.quickInsights.map((insight) => (
          <div key={insight.title} className="insight-card">
            <div className="insight-icon">{insight.icon}</div>
            <div className="insight-title">{insight.title}</div>
            <div className="insight-text">{insight.text}</div>
          </div>
        ))}
      </div>

      <Card title="Simple recommendations" subtitle="Three easy ways to improve future study sessions.">
        <div className="tip-list">
          {analytics.recommendations.map((tip, index) => (
            <div key={tip.title} className="tip-card">
              <div className="tip-number">{index + 1}</div>
              <div>
                <div className="tip-title">{tip.title}</div>
                <div className="tip-text">{tip.text}</div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function HistoryPage() {
  const [analytics, setAnalytics] = useState(null);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      const res = await getAnalyticsData();
      if (mounted) setAnalytics(res.data);
    };

    load();
    const unsubscribe = subscribeToDemoUpdates(load);

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  if (!analytics) {
    return (
      <div className="page">
        <LoadingState
          title="Loading session history"
          text="Preparing the readable session table and highlights."
        />
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-hd">
        <div>
          <div className="page-topline">
            <DemoBadge />
            <span className="page-helper">Original stats kept, with clearer labels and extra context</span>
          </div>
          <h1 className="page-title">Past Sessions</h1>
          <p className="page-sub">
            Review each session using the same core stats, now shown in a more readable format.
          </p>
        </div>
      </div>

      <div className="weekly-banner mb-6">
        <div>
          <div className="weekly-kicker">Weekly overview</div>
          <h2 className="weekly-title">{analytics.overview.totalStudyTimeLabel} of study time</h2>
          <p className="weekly-period">
            Across {analytics.overview.totalSessions} demo sessions, the strongest study day was {" "}
            {analytics.overview.mostProductiveDay}.
          </p>
        </div>
        <div className="weekly-badge">
          <div className="weekly-grade">{analytics.overview.avgFocusScore}%</div>
          <div className="weekly-grade-label">Average focus score</div>
        </div>
      </div>

      <div className="insights-row mb-6">
        <div className="insight-card">
          <div className="insight-icon">⏱️</div>
          <div className="insight-title">Longest session</div>
          <div className="insight-text">
            {analytics.overview.longestSession.subject} lasted {analytics.overview.longestSession.duration}
            {" "}minutes.
          </div>
        </div>
        <div className="insight-card">
          <div className="insight-icon">🏆</div>
          <div className="insight-title">Best focus session</div>
          <div className="insight-text">
            {analytics.overview.bestFocusSession.subject} reached {analytics.overview.bestFocusSession.focus}%
            {" "}focus.
          </div>
        </div>
        <div className="insight-card">
          <div className="insight-icon">🌡️</div>
          <div className="insight-title">Average environment</div>
          <div className="insight-text">
            Sessions averaged {analytics.overview.avgTemperature}°C and {analytics.overview.avgSound} dB.
          </div>
        </div>
      </div>

      <Card
        title="Session history"
        subtitle="Duration, average temperature, average sound, focus score, and distractions are all preserved below."
      >
        <PastStays />
      </Card>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState("live");
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    window.localStorage.setItem("smartdesk-theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((currentTheme) => (currentTheme === "dark" ? "light" : "dark"));
  };

  return (
    <div className="app-shell">
      <Sidebar active={page} onNav={setPage} theme={theme} onToggleTheme={toggleTheme} />
      <main className="main-content">
        {page === "live" && <LivePage />}
        {page === "analytics" && <AnalyticsPage />}
        {page === "history" && <HistoryPage />}
      </main>
    </div>
  );
}
