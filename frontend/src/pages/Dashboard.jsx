import { useEffect, useState } from "react";
import {
  endStay,
  getLatest,
  getSessionSummary,
  getSessions,
  startStay,
  subscribeToDemoUpdates,
} from "../services/api";

function Dashboard() {
  const [latest, setLatest] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [summary, setSummary] = useState(null);
  const [staySummary, setStaySummary] = useState(null);

  const loadData = async () => {
    try {
      const [latestRes, sessionsRes] = await Promise.all([getLatest(), getSessions()]);

      setLatest(latestRes.data);
      setSessions(sessionsRes.data);

      if (latestRes.data.session_id) {
        const summaryRes = await getSessionSummary(latestRes.data.session_id);
        setSummary(summaryRes.data);
      } else {
        setSummary(null);
      }
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    const initialLoad = window.setTimeout(() => {
      loadData();
    }, 0);

    const unsubscribe = subscribeToDemoUpdates(loadData);

    return () => {
      clearTimeout(initialLoad);
      unsubscribe();
    };
  }, []);

  const handleStart = async () => {
    await startStay();
    loadData();
  };

  const handleEnd = async () => {
    const res = await endStay();
    setStaySummary(res.data);
    loadData();
  };

  return (
    <div style={{ padding: 20, fontFamily: "Inter, system-ui, sans-serif" }}>
      <h1>Smart Study Desk Dashboard</h1>

      <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
        <button onClick={handleStart}>Start Demo Stay</button>
        <button onClick={handleEnd}>End Demo Stay</button>
      </div>

      <h2>Real Time Sensor Data</h2>
      {latest && (
        <div>
          <p>Temperature: {latest.temperature}°C</p>
          <p>Humidity: {latest.humidity}%</p>
          <p>Noise: {latest.sound} dB</p>
          <p>Distance: {latest.distance} cm</p>
        </div>
      )}

      {summary && (
        <div style={{ marginTop: 20 }}>
          <h3>Current Session Summary</h3>
          <p>Session: {summary.session_id}</p>
          <p>Duration: {summary.duration_minutes} minutes</p>
          <p>Focus Score: {summary.focus_score}%</p>
          <p>Avg Temp: {summary.avg_temperature}°C</p>
          <p>Avg Sound: {summary.avg_sound} dB</p>
        </div>
      )}

      <h2 style={{ marginTop: 28 }}>Sessions</h2>
      <table border="1" cellPadding="8">
        <thead>
          <tr>
            <th>Session ID</th>
            <th>Start</th>
            <th>End</th>
            <th>Duration</th>
          </tr>
        </thead>
        <tbody>
          {sessions.map((session) => (
            <tr key={session.session_id}>
              <td>{session.session_id}</td>
              <td>{new Date(session.start_time * 1000).toLocaleString()}</td>
              <td>{new Date(session.end_time * 1000).toLocaleString()}</td>
              <td>{session.duration_minutes} min</td>
            </tr>
          ))}
        </tbody>
      </table>

      {staySummary && (
        <div style={{ marginTop: 24 }}>
          <h2>Stay Summary</h2>
          <p>Total Stay: {staySummary.stay_duration_minutes} minutes</p>
          <p>Total Sessions: {staySummary.total_sessions}</p>
          <p>Average Session Duration: {staySummary.avg_session_duration} minutes</p>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
