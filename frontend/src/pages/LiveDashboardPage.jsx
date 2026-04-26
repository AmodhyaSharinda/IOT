import { useEffect, useMemo, useState } from 'react';
import { api, socket } from '../api/client';
import { Badge, Card, MetricCard, PageHeader, ProgressBar } from '../components/ui';
import { SensorTrendChart } from '../components/charts';
import { getPostureState } from '../lib/posture';

const MAX_POINTS = 30;

function qualityTone(quality) {
  if (quality === 'GOOD') return 'good';
  if (quality === 'MEDIUM') return 'warn';
  if (quality === 'POOR') return 'bad';
  return 'neutral';
}

function postureTone(distance) {
  return getPostureState(distance).tone;
}

function postureLabel(distance) {
  return getPostureState(distance).label;
}

function qualitySummary(rows) {
  const total = rows.length || 1;
  const good = rows.filter((item) => item.overallQuality === 'GOOD').length;
  const medium = rows.filter((item) => item.overallQuality === 'MEDIUM').length;
  const poor = rows.filter((item) => item.overallQuality === 'POOR').length;
  return {
    total,
    good,
    medium,
    poor,
    score: Math.round((good / total) * 100),
  };
}

export default function LiveDashboardPage() {
  const [latest, setLatest] = useState(null);
  const [history, setHistory] = useState([]);
  const [session, setSession] = useState(null);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      const [liveRes, historyRes] = await Promise.all([
        api.get('/api/live'),
        api.get('/api/history?limit=100'),
      ]);

      if (!mounted) return;
      const latestData = liveRes.data.data;
      const historyData = [...historyRes.data.data].reverse();
      setLatest(latestData);
      setHistory(historyData.slice(-MAX_POINTS));
      setSession(qualitySummary(historyRes.data.data));
    };

    load();

    const onLatest = (payload) => setLatest(payload);
    const onNew = (payload) => {
      setLatest(payload);
      setHistory((current) => [...current, payload].slice(-MAX_POINTS));
      setSession((current) => {
        const base = current || { total: 0, good: 0, medium: 0, poor: 0, score: 0 };
        const total = base.total + 1;
        const good = base.good + (payload.overallQuality === 'GOOD' ? 1 : 0);
        const medium = base.medium + (payload.overallQuality === 'MEDIUM' ? 1 : 0);
        const poor = base.poor + (payload.overallQuality === 'POOR' ? 1 : 0);
        return { total, good, medium, poor, score: Math.round((good / total) * 100) };
      });
    };

    socket.on('sensor:latest', onLatest);
    socket.on('sensor:new', onNew);

    return () => {
      mounted = false;
      socket.off('sensor:latest', onLatest);
      socket.off('sensor:new', onNew);
    };
  }, []);

  const chartData = useMemo(() => history.map((item, index) => ({
    label: index === history.length - 1 ? 'Now' : new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    temperature: item.temperature,
    humidity: item.humidity,
    soundLevel: item.soundLevel,
  })), [history]);

  const environmentalHealth = useMemo(() => {
    if (!latest) return { temp: 0, humidity: 0, sound: 0 };
    const temp = Math.max(0, Math.min(100, Math.round(((38 - latest.temperature) / 14) * 100)));
    const humidity = Math.max(0, Math.min(100, Math.round(((80 - latest.humidity) / 35) * 100)));
    const sound = Math.max(0, Math.min(100, Math.round(((70 - latest.soundLevel) / 70) * 100)));
    return { temp, humidity, sound };
  }, [latest]);

  const alertMessage = useMemo(() => {
    if (!latest) return 'Waiting for the first sensor reading from MongoDB.';
    if (latest.distanceCm > 70) return `Posture alert: you are ${latest.distanceCm.toFixed(1)} cm away. Move slightly closer to the desk.`;
    if (latest.distanceCm < 30) return `Eye strain risk: distance is only ${latest.distanceCm.toFixed(1)} cm. Lean back a little.`;
    if (latest.temperature > 30) return `Room temperature is high at ${latest.temperature.toFixed(1)}°C. Better airflow would help focus.`;
    if (latest.soundLevel > 55) return `Noise is elevated at ${latest.soundLevel}. Consider headphones or a quieter space.`;
    return 'Everything looks stable. Conditions are suitable for a focused study session.';
  }, [latest]);

  const tips = useMemo(() => {
    if (!latest) return [];
    const items = [];
    if (latest.distanceCm < 30 || latest.distanceCm > 70) items.push('Adjust your chair or monitor to stay in the 50–70 cm posture sweet spot.');
    if (latest.humidity > 70) items.push('Humidity is high. Try a fan or open airflow to stay comfortable.');
    if (latest.soundLevel > 50) items.push('Noise has increased. A quieter location can improve concentration.');
    if (latest.temperature > 29) items.push('The room is warming up. Ventilation will make long sessions easier.');
    items.push('Keep a 25/5 focus cycle and stand up at least once every half hour.');
    return items.slice(0, 4);
  }, [latest]);

  return (
    <div>
      <PageHeader
        title="Live Dashboard"
        subtitle="A cleaner realtime control panel for environment, posture, and study quality."
        eyebrow="Realtime Monitor"
        right={<div className="header-actions"><Badge tone="good">Live stream active</Badge></div>}
      />

      <div className="hero-banner">
        <div>
          <div className="hero-kicker">Current system state</div>
          <h2>{latest?.overallQuality || 'Waiting for data'}</h2>
          <p>{alertMessage}</p>
        </div>
        <div className="hero-meta">
          <div className="hero-chip">
            <span>Posture</span>
            <strong>{postureLabel(latest?.distanceCm)}</strong>
          </div>
          <div className="hero-chip">
            <span>Motion</span>
            <strong>{latest ? (latest.motion ? 'Present' : 'Away') : '--'}</strong>
          </div>
        </div>
      </div>

      <div className="metric-grid five-up">
        <MetricCard label="Temperature" value={latest ? `${latest.temperature.toFixed(1)}°C` : '--'} status={latest ? (latest.temperature <= 27 ? 'Ideal' : latest.temperature <= 30 ? 'Watch' : 'High') : 'No data'} tone={latest ? (latest.temperature <= 27 ? 'good' : latest.temperature <= 30 ? 'warn' : 'bad') : 'neutral'} icon="🌡" foot="Best focus range: 24–27°C" />
        <MetricCard label="Humidity" value={latest ? `${latest.humidity.toFixed(1)}%` : '--'} status={latest ? (latest.humidity <= 65 ? 'Balanced' : latest.humidity <= 75 ? 'Humid' : 'Heavy') : 'No data'} tone={latest ? (latest.humidity <= 65 ? 'good' : latest.humidity <= 75 ? 'warn' : 'bad') : 'neutral'} icon="💧" foot="Comfort range: 45–65%" />
        <MetricCard label="Sound" value={latest ? latest.soundLevel : '--'} status={latest ? (latest.soundLevel <= 35 ? 'Quiet' : latest.soundLevel <= 55 ? 'Busy' : 'Noisy') : 'No data'} tone={latest ? (latest.soundLevel <= 35 ? 'good' : latest.soundLevel <= 55 ? 'warn' : 'bad') : 'neutral'} icon="🔊" foot="Lower sound means better focus" />
        <MetricCard label="Distance" value={latest ? `${latest.distanceCm.toFixed(1)} cm` : '--'} status={postureLabel(latest?.distanceCm)} tone={postureTone(latest?.distanceCm)} icon="📏" foot="Ideal: 50–70 cm" />
        <MetricCard label="Motion" value={latest ? (latest.motion ? 'Active' : 'Still') : '--'} status={latest ? (latest.motion ? 'Detected' : 'Idle') : 'No data'} tone={latest ? (latest.motion ? 'good' : 'neutral') : 'neutral'} icon="🏃" foot="Presence near the desk" />
      </div>

      <div className="grid two-col-wide">
        <Card title="Sensor trend" subtitle="Latest 30 readings coming directly from MongoDB change events.">
          <SensorTrendChart data={chartData} />
        </Card>

        <Card title="Posture monitor" subtitle="Fast glance posture state built from ultrasonic distance data.">
          <div className="posture-panel">
            <div className={`posture-circle ${qualityTone(latest?.overallQuality)}`}>
              <span>{latest?.distanceCm ? `${latest.distanceCm.toFixed(0)} cm` : '--'}</span>
            </div>
            <div>
              <div className="posture-title-row">
                <h2>{postureLabel(latest?.distanceCm)}</h2>
                {latest?.overallQuality ? <Badge tone={qualityTone(latest.overallQuality)}>{latest.overallQuality}</Badge> : null}
              </div>
              <p className="muted-copy">Ideal posture keeps the screen about an arm’s length away and prevents neck and eye strain.</p>
            </div>
            <div className="posture-facts">
              <div><span>Target zone</span><strong>50–70 cm</strong></div>
              <div><span>Behaviour</span><strong>{latest?.behaviour || '—'}</strong></div>
              <div><span>Anomaly score</span><strong>{latest?.score?.toFixed?.(3) ?? '--'}</strong></div>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid three-col">
        <Card title="Session quality" subtitle="Rolling summary from the latest 100 readings.">
          {session ? (
            <div className="stack gap-md">
              <div className="score-ring">
                <div className="hero-number">{session.score}%</div>
                <span>study score</span>
              </div>
              <div className="stat-list compact">
                <div><span>Good</span><strong>{session.good}</strong></div>
                <div><span>Medium</span><strong>{session.medium}</strong></div>
                <div><span>Poor</span><strong>{session.poor}</strong></div>
                <div><span>Total</span><strong>{session.total}</strong></div>
              </div>
            </div>
          ) : <div className="empty-state">Loading session summary…</div>}
        </Card>

        <Card title="Environment health" subtitle="Higher is better for focus and comfort.">
          <div className="stack gap-md">
            <ProgressBar label="Temperature" value={environmentalHealth.temp} tone="good" />
            <ProgressBar label="Humidity" value={environmentalHealth.humidity} tone="info" />
            <ProgressBar label="Noise control" value={environmentalHealth.sound} tone="violet" />
          </div>
        </Card>

        <Card title="Smart recommendations" subtitle="Helpful actions based on the current live reading.">
          <div className="stack gap-sm">
            {tips.map((tip, index) => (
              <div key={index} className="insight-row">
                <span className="insight-bullet">💡</span>
                <span>{tip}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
