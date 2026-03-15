import { useEffect, useState } from "react";
import { getFocusLabel, getFocusTone } from "../data/demoData";
import { getPastStays, subscribeToDemoUpdates } from "../services/api";

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

function PastStays() {
  const [stays, setStays] = useState([]);

  const fetchStays = async () => {
    const res = await getPastStays();
    setStays(res.data);
  };

  useEffect(() => {
    const initialLoad = window.setTimeout(() => {
      fetchStays();
    }, 0);

    const unsubscribe = subscribeToDemoUpdates(fetchStays);

    return () => {
      clearTimeout(initialLoad);
      unsubscribe();
    };
  }, []);

  if (!stays.length) {
    return (
      <div className="empty-state compact">
        <div className="empty-title">No past sessions yet</div>
        <div className="empty-text">End a demo session to add it to your session history.</div>
      </div>
    );
  }

  return (
    <div>
      <p className="table-intro">
        Keep an eye on the original stats below: duration, average temperature, average sound,
        focus score, and distractions. Higher focus with lower sound usually means a smoother
        session.
      </p>

      <div className="table-wrap">
        <table className="session-table">
          <thead>
            <tr>
              <th>Stay ID</th>
              <th>Session</th>
              <th>Duration (minutes)</th>
              <th>Avg Temperature</th>
              <th>Avg Sound</th>
              <th>Focus Score</th>
              <th>Distractions</th>
              <th>Posture Warnings</th>
            </tr>
          </thead>
          <tbody>
            {stays.map((stay) => {
              const summary = stay.summary || {};
              const tone = getFocusTone(summary.focus_score ?? 0);

              return (
                <tr key={stay.stay_id}>
                  <td>
                    <div className="table-primary">{stay.stay_id}</div>
                    <div className="table-secondary">{formatDate(stay.started_at)}</div>
                  </td>
                  <td>
                    <div className="table-primary">{stay.subject}</div>
                    <div className="table-secondary">Ended {formatDate(stay.ended_at)}</div>
                  </td>
                  <td>{summary.duration_minutes ?? "-"}</td>
                  <td>{summary.avg_temperature ?? "-"}°C</td>
                  <td>{summary.avg_sound ?? "-"} dB</td>
                  <td>
                    <span className={`score-badge ${tone}`}>
                      {summary.focus_score ?? "-"}% · {getFocusLabel(summary.focus_score ?? 0)}
                    </span>
                  </td>
                  <td>{summary.distractions ?? "-"}</td>
                  <td>{summary.posture_warnings ?? "-"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="session-card-list">
        {stays.map((stay) => {
          const summary = stay.summary || {};
          const tone = getFocusTone(summary.focus_score ?? 0);

          return (
            <article key={stay.stay_id} className="session-history-card">
              <div className="history-card-head">
                <div>
                  <div className="history-card-id">{stay.stay_id}</div>
                  <div className="history-card-sub">{stay.subject}</div>
                </div>
                <span className={`score-badge ${tone}`}>{summary.focus_score ?? 0}%</span>
              </div>

              <div className="history-card-grid">
                <div className="history-card-item">
                  <span className="history-card-label">Date</span>
                  <span className="history-card-value">{formatDate(stay.started_at)}</span>
                </div>
                <div className="history-card-item">
                  <span className="history-card-label">Duration</span>
                  <span className="history-card-value">{summary.duration_minutes} min</span>
                </div>
                <div className="history-card-item">
                  <span className="history-card-label">Avg temp</span>
                  <span className="history-card-value">{summary.avg_temperature}°C</span>
                </div>
                <div className="history-card-item">
                  <span className="history-card-label">Avg sound</span>
                  <span className="history-card-value">{summary.avg_sound} dB</span>
                </div>
                <div className="history-card-item">
                  <span className="history-card-label">Distractions</span>
                  <span className="history-card-value">{summary.distractions}</span>
                </div>
                <div className="history-card-item">
                  <span className="history-card-label">Posture</span>
                  <span className="history-card-value">{summary.posture_warnings} warnings</span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default PastStays;
