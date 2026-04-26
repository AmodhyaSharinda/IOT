import { useEffect, useMemo, useState } from 'react';
import { api, socket } from '../api/client';
import { Badge, Card, MetricCard, PageHeader, ProgressBar } from '../components/ui';
import { HourlyStackedBar } from '../components/charts';
import { getCombinedPostureAlert, relativeTimeFromTimestamp, toneFromStatus } from '../lib/posture';

export default function PosturePage() {
  const [posture, setPosture] = useState(null);
  const [liveDetail, setLiveDetail] = useState(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const [summaryRes, detailRes] = await Promise.all([
        api.get('/api/posture'),
        api.get('/api/posture/live'),
      ]);
      if (!active) return;
      setPosture(summaryRes.data);
      setLiveDetail(detailRes.data || summaryRes.data?.liveDetail || null);
    };

    load();

    const onSummary = (payload) => {
      setPosture(payload);
      if (payload?.liveDetail) setLiveDetail(payload.liveDetail);
    };
    const onDetail = (payload) => setLiveDetail(payload);

    socket.on('posture:summary', onSummary);
    socket.on('posture:detail', onDetail);

    return () => {
      active = false;
      socket.off('posture:summary', onSummary);
      socket.off('posture:detail', onDetail);
    };
  }, []);

  const livePosture = useMemo(() => getCombinedPostureAlert(liveDetail), [liveDetail]);
  const latestCamera = posture?.latestCamera || liveDetail?.camera || null;
  const latestSensor = posture?.latestSensor || liveDetail?.sensor || null;

  return (
    <div>
      <PageHeader
        title="Posture Tracker"
        subtitle="This page now combines the ultrasonic distance with camera posture, focus status, blink status, and score from Posture_Readings."
        eyebrow="Ergonomics"
        right={<Badge tone={livePosture.tone}>{livePosture.label}</Badge>}
      />

      <div className="hero-banner posture-hero">
        <div>
          <div className="hero-kicker">Combined live posture state</div>
          <h2>{livePosture.title}</h2>
          <p>{livePosture.message}</p>
        </div>
        <div className="hero-meta two-up">
          <div className="hero-chip"><span>Camera posture</span><strong>{latestCamera?.posture || '--'}</strong></div>
          <div className="hero-chip"><span>Focus status</span><strong>{latestCamera?.focus_status || '--'}</strong></div>
          <div className="hero-chip"><span>Sensor distance</span><strong>{latestSensor ? `${Number(latestSensor.distanceCm).toFixed(1)} cm` : '--'}</strong></div>
          <div className="hero-chip"><span>Updated</span><strong>{relativeTimeFromTimestamp(liveDetail?.timestamp)}</strong></div>
        </div>
      </div>

      <div className="metric-grid five-up">
        <MetricCard label="Good posture" value={posture ? `${posture.goodPct}%` : '--'} status="Camera based" tone="good" icon="✅" foot="GOOD posture records" />
        <MetricCard label="Bad posture" value={posture ? `${posture.badPct}%` : '--'} status="Camera based" tone="bad" icon="⚠️" foot="BAD or MODERATE posture records" />
        <MetricCard label="Too close" value={posture ? `${posture.tooClosePct}%` : '--'} status="Distance based" tone="warn" icon="😬" foot="Camera distance TOO_CLOSE" />
        <MetricCard label="Focus warnings" value={posture ? `${posture.focusAlertPct}%` : '--'} status="From focus_status" tone="violet" icon="🧠" foot="MODERATE + POOR focus" />
        <MetricCard label="Average distance" value={posture ? `${posture.avgDistance} cm` : '--'} status="Sensor based" tone="info" icon="📏" foot="Average ultrasonic distance" />
      </div>

      <div className="grid two-col-wide">
        <Card title="Live posture detail" subtitle="Alerts are driven by the combined camera and sensor state.">
          <div className="live-posture-card">
            <div className={`posture-circle ${livePosture.tone}`}>
              <span>{latestSensor ? `${Number(latestSensor.distanceCm).toFixed(0)} cm` : latestCamera?.posture || '--'}</span>
            </div>
            <div className="stack gap-sm">
              <div className="live-row">
                <span className="live-dot pulse" />
                <strong>Realtime camera + distance feed</strong>
              </div>
              <div className="posture-title-row">
                <h2>{livePosture.label}</h2>
                <Badge tone={livePosture.tone}>{livePosture.key}</Badge>
              </div>
              <p className="muted-copy">The posture banner and global notifications now use `focus_status`, `posture`, and `distance` from Posture_Readings together with live `distanceCm` from the sensor stream.</p>
              <div className="posture-facts">
                <div><span>Camera posture</span><strong>{latestCamera?.posture || '--'}</strong></div>
                <div><span>Focus status</span><strong>{latestCamera?.focus_status || '--'}</strong></div>
                <div><span>Camera distance</span><strong>{latestCamera?.distance || '--'}</strong></div>
                <div><span>Blink status</span><strong>{latestCamera?.blink_status || '--'}</strong></div>
                <div><span>Blink rate</span><strong>{latestCamera?.blink_rate ?? '--'}</strong></div>
                <div><span>Score</span><strong>{latestCamera?.score ?? '--'}</strong></div>
              </div>
            </div>
          </div>
        </Card>

        <Card title="Posture by hour" subtitle="Hourly distribution using Posture_Readings first and sensor distance as fallback.">
          <HourlyStackedBar
            data={posture?.hourlyPosture || []}
            bars={[
              { key: 'GOOD', color: '#27d78c' },
              { key: 'BAD', color: '#ff6b6b' },
              { key: 'TOO_CLOSE', color: '#ffbd59' },
            ]}
          />
        </Card>
      </div>

      <div className="grid two-col">
        <Card title="Focus distribution" subtitle="Percentages from focus_status in Posture_Readings.">
          <div className="stack gap-md">
            <ProgressBar label="Focus good" value={posture?.focusGoodPct || 0} tone="good" />
            <ProgressBar label="Focus moderate" value={posture?.focusModeratePct || 0} tone="warn" />
            <ProgressBar label="Focus poor" value={posture?.focusPoorPct || 0} tone="bad" />
          </div>
        </Card>

        <Card title="Recommendations" subtitle="Suggestions generated from the combined posture and focus summary.">
          <div className="stack gap-sm">
            {(posture?.tips || []).map((tip, index) => (
              <div key={index} className="insight-row">
                <span className="insight-bullet">{tip.icon}</span>
                <span>{tip.text}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card title="Latest Posture_Readings records" subtitle="Directly from the camera posture table in MongoDB.">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Posture</th>
                <th>Focus</th>
                <th>Distance</th>
                <th>Blink rate</th>
                <th>Blink status</th>
                <th>Score</th>
              </tr>
            </thead>
            <tbody>
              {(posture?.latestCameraRows || []).map((row) => (
                <tr key={row._id || row.timestamp}>
                  <td>{new Date(row.timestamp).toLocaleString()}</td>
                  <td><Badge tone={toneFromStatus(row.posture)}>{row.posture}</Badge></td>
                  <td><Badge tone={toneFromStatus(row.focus_status)}>{row.focus_status}</Badge></td>
                  <td><Badge tone={toneFromStatus(row.distance)}>{row.distance}</Badge></td>
                  <td>{row.blink_rate}</td>
                  <td><Badge tone={toneFromStatus(row.blink_status)}>{row.blink_status}</Badge></td>
                  <td>{row.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
