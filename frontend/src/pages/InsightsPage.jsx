import { useEffect, useMemo, useState } from 'react';
import { api, socket } from '../api/client';
import { Badge, Card, MetricCard, PageHeader } from '../components/ui';
import { FeatureImportanceBars, HourlyStackedBar } from '../components/charts';

export default function InsightsPage() {
  const [analytics, setAnalytics] = useState({ featureImportance: [], hourly: [], averagesByQuality: {}, clusterNames: {} });

  useEffect(() => {
    const load = async () => {
      const res = await api.get('/api/analytics');
      setAnalytics(res.data);
    };
    load();
    socket.on('analytics:refresh', load);
    return () => socket.off('analytics:refresh', load);
  }, []);

  const avgRows = Object.entries(analytics.averagesByQuality || {});
  const strongestFeature = useMemo(() => {
    const list = analytics.featureImportance || [];
    if (!list.length) return null;
    return [...list].sort((a, b) => b.importance - a.importance)[0];
  }, [analytics.featureImportance]);

  return (
    <div>
      <PageHeader
        title="Insights & AI"
        subtitle="Analytics from your project models with a more polished presentation."
        eyebrow="Analytics"
        right={<Badge tone="violet">Model insights</Badge>}
      />

      <div className="metric-grid three-up">
        <MetricCard label="Top feature" value={strongestFeature?.feature || '--'} status={strongestFeature ? `${(strongestFeature.importance * 100).toFixed(1)}% importance` : 'No data'} tone="violet" icon="🧠" foot="Most influential model input" />
        <MetricCard label="Quality clusters" value={Object.keys(analytics.clusterNames || {}).length} status="Named groups" tone="info" icon="🧩" foot="Labels produced from your clustering output" />
        <MetricCard label="Quality segments" value={avgRows.length} status="Average profiles" tone="good" icon="📊" foot="Averages by predicted quality" />
      </div>

      <Card title="Quality by hour of day" subtitle="How good, medium, and poor readings distribute over time.">
        <HourlyStackedBar
          data={analytics.hourly || []}
          bars={[
            { key: 'GOOD', color: '#27d78c' },
            { key: 'MEDIUM', color: '#ffbd59' },
            { key: 'POOR', color: '#ff6b6b' },
          ]}
        />
      </Card>

      <div className="grid two-col">
        <Card title="AI feature importance" subtitle="Relative importance used by the model.">
          <FeatureImportanceBars data={analytics.featureImportance || []} />
        </Card>
        <Card title="Cluster names" subtitle="Human-friendly labels for discovered behavior groups.">
          <div className="stack gap-sm">
            {Object.entries(analytics.clusterNames || {}).map(([key, value]) => (
              <div key={key} className="insight-row cluster-box">
                <span className="insight-bullet">🏷️</span>
                <span><strong>{key}</strong> — {value}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card title="Averages by quality" subtitle="Average sensor values for each predicted quality level.">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Quality</th>
                <th>Temperature</th>
                <th>Humidity</th>
                <th>Sound</th>
                <th>Distance</th>
              </tr>
            </thead>
            <tbody>
              {avgRows.map(([quality, values]) => (
                <tr key={quality}>
                  <td><Badge tone={quality === 'GOOD' ? 'good' : quality === 'MEDIUM' ? 'warn' : 'bad'}>{quality}</Badge></td>
                  <td>{values.temperature}</td>
                  <td>{values.humidity}</td>
                  <td>{values.soundLevel}</td>
                  <td>{values.distanceCm}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
