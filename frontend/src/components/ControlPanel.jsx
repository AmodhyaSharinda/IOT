import { useEffect, useState } from "react";
import { endStay, getCurrentStay, startStay, subscribeToDemoUpdates } from "../services/api";

function ControlPanel() {
  const [stay, setStay] = useState(null);
  const [message, setMessage] = useState("Demo mode is active. You can start or stop a sample study session.");

  const refreshStay = async () => {
    const res = await getCurrentStay();
    setStay(res.data);
  };

  useEffect(() => {
    const initialLoad = window.setTimeout(() => {
      refreshStay();
    }, 0);

    const interval = setInterval(refreshStay, 3000);
    const unsubscribe = subscribeToDemoUpdates(refreshStay);

    return () => {
      clearTimeout(initialLoad);
      clearInterval(interval);
      unsubscribe();
    };
  }, []);

  const handleStart = async () => {
    const res = await startStay();
    setMessage(res.data.message);
    refreshStay();
  };

  const handleEnd = async () => {
    const res = await endStay();
    if (res.data.summary) {
      setMessage(`Saved a ${res.data.summary.duration_minutes}-minute demo session to history.`);
    } else {
      setMessage(res.data.message);
    }
    refreshStay();
  };

  return (
    <div className="controls">
      <div className="control-note">
        <span className={`control-status-dot ${stay ? "active" : ""}`} />
        <div>
          <div className="control-note-title">
            {stay ? "Session active" : "Ready for demo"}
          </div>
          <div className="control-note-text">
            {stay
              ? `${stay.subject} • next break in about ${stay.next_break_minutes} min`
              : message}
          </div>
        </div>
      </div>

      <div className="controls-actions">
        <button className="start-btn" onClick={handleStart} disabled={Boolean(stay)}>
          Start session
        </button>
        <button className="end-btn" onClick={handleEnd} disabled={!stay}>
          End session
        </button>
      </div>
    </div>
  );
}

export default ControlPanel;
