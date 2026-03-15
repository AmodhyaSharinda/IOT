import { useEffect, useState } from "react";
import { getCurrentStay, getLiveSummary, subscribeToDemoUpdates } from "../services/api";

const getFocusTone = (score) => {
  if (score >= 88) return "Excellent";
  if (score >= 78) return "Good";
  return "Watch it";
};

function LiveDashboard() {
  const [stay, setStay] = useState(null);
  const [summary, setSummary] = useState(null);

  const fetchData = async () => {
    const [stayRes, sumRes] = await Promise.all([getCurrentStay(), getLiveSummary()]);
    setStay(stayRes.data);
    setSummary(sumRes.data);
  };

  useEffect(() => {
    const initialLoad = window.setTimeout(() => {
      fetchData();
    }, 0);

    const interval = setInterval(fetchData, 3000);
    const unsubscribe = subscribeToDemoUpdates(fetchData);

    return () => {
      clearTimeout(initialLoad);
      clearInterval(interval);
      unsubscribe();
    };
  }, []);

  if (!stay || !summary) {
    return (
      <div className="empty-state compact">
        <div className="empty-title">No active session</div>
        <div className="empty-text">
          Start a demo session to see live duration, focus score, and environment averages.
        </div>
      </div>
    );
  }

  return (
    <div className="live-summary">
      <div className="live-summary-head">
        <div>
          <div className="live-session-label">Current task</div>
          <h3 className="live-session-title">{stay.subject}</h3>
          <p className="live-session-text">{stay.current_topic}</p>
        </div>
        <div className={`quality-pill ${summary.focus_score >= 88 ? "great" : summary.focus_score >= 78 ? "good" : "watch"}`}>
          {getFocusTone(summary.focus_score)} focus
        </div>
      </div>

      <div className="live-metrics-grid">
        <div className="mini-stat">
          <span className="mini-stat-label">Duration</span>
          <strong className="mini-stat-value">{stay.duration_minutes} min</strong>
          <span className="mini-stat-note">Session time so far</span>
        </div>

        <div className="mini-stat">
          <span className="mini-stat-label">Focus score</span>
          <strong className="mini-stat-value">{summary.focus_score}%</strong>
          <span className="mini-stat-note">Higher is better</span>
        </div>

        <div className="mini-stat">
          <span className="mini-stat-label">Avg temperature</span>
          <strong className="mini-stat-value">{summary.avg_temperature}°C</strong>
          <span className="mini-stat-note">Comfort zone is around 22–24°C</span>
        </div>

        <div className="mini-stat">
          <span className="mini-stat-label">Avg sound</span>
          <strong className="mini-stat-value">{summary.avg_sound} dB</strong>
          <span className="mini-stat-note">Lower noise usually helps focus</span>
        </div>
      </div>

      <div className="summary-explain">
        <div className="summary-explain-item">
          <span className="summary-chip">Samples: {summary.samples}</span>
          <span>Sensor checks collected during this demo session.</span>
        </div>
        <div className="summary-explain-item">
          <span className="summary-chip">Posture score: {summary.posture_score}%</span>
          <span>Based on how close or far you are from the desk.</span>
        </div>
        <div className="summary-explain-item">
          <span className="summary-chip">Distractions: {summary.distractions}</span>
          <span>Estimated interruptions caused mostly by noise spikes.</span>
        </div>
        <div className="summary-explain-item">
          <span className="summary-chip">Comfort: {summary.comfort_index}%</span>
          <span>{summary.note}</span>
        </div>
      </div>
    </div>
  );
}

export default LiveDashboard;
