import { useEffect, useMemo, useState } from 'react';
import { api, socket } from '../api/client';
import { Badge, Card, PageHeader } from '../components/ui';
import { DailyScoreLine, QualityDonut } from '../components/charts';

function toneForQuality(quality) {
  if (quality === 'GOOD') return 'good';
  if (quality === 'MEDIUM') return 'warn';
  if (quality === 'POOR') return 'bad';
  return 'neutral';
}

export default function HistoryPage() {
  const [rows, setRows] = useState([]);
  const [analytics, setAnalytics] = useState({ dailyScores: [] });
  const [filter, setFilter] = useState('ALL');

  useEffect(() => {
    const load = async () => {
      const [historyRes, analyticsRes] = await Promise.all([
        api.get('/api/history?limit=200'),
        api.get('/api/analytics'),
      ]);
      setRows(historyRes.data.data);
      setAnalytics(analyticsRes.data);
    };

    load();
    const onNew = (payload) => setRows((current) => [payload, ...current].slice(0, 200));
    const onRefresh = async () => {
      const analyticsRes = await api.get('/api/analytics');
      setAnalytics(analyticsRes.data);
    };
    socket.on('sensor:new', onNew);
    socket.on('analytics:refresh', onRefresh);
    return () => {
      socket.off('sensor:new', onNew);
      socket.off('analytics:refresh', onRefresh);
    };
  }, []);

  const filteredRows = useMemo(() => (filter === 'ALL' ? rows : rows.filter((row) => row.overallQuality === filter)), [rows, filter]);

  const donutData = useMemo(() => {
    const counts = {
      GOOD: rows.filter((row) => row.overallQuality === 'GOOD').length,
      MEDIUM: rows.filter((row) => row.overallQuality === 'MEDIUM').length,
      POOR: rows.filter((row) => row.overallQuality === 'POOR').length,
    };
    return [
      { name: 'Good', value: counts.GOOD, color: '#27d78c' },
      { name: 'Medium', value: counts.MEDIUM, color: '#ffbd59' },
      { name: 'Poor', value: counts.POOR, color: '#ff6b6b' },
    ];
  }, [rows]);

  return (
    <div>
      <PageHeader
        title="History Log"
        subtitle="A more polished live table for the latest sensor readings stored in MongoDB."
        eyebrow="Historical data"
        right={<Badge tone="info">{filteredRows.length} records shown</Badge>}
      />

      <div className="grid two-col">
        <Card title="Quality distribution" subtitle="Breakdown of the latest 200 readings by predicted quality.">
          <QualityDonut data={donutData} />
        </Card>
        <Card title="Daily study score" subtitle="Trend of good-quality readings across recent days.">
          <DailyScoreLine data={analytics.dailyScores || []} />
        </Card>
      </div>

      <Card
        title="Sensor readings"
        subtitle="Latest records update live when new sensor data reaches the database."
        actions={
          <div className="filter-group">
            {['ALL', 'GOOD', 'MEDIUM', 'POOR'].map((item) => (
              <button key={item} className={`filter-btn ${filter === item ? 'active' : ''}`} onClick={() => setFilter(item)}>{item}</button>
            ))}
          </div>
        }
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Temp</th>
                <th>Humidity</th>
                <th>Sound</th>
                <th>Motion</th>
                <th>Distance</th>
                <th>Quality</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => (
                <tr key={row._id || `${row.timestamp}-${row.soundLevel}`}>
                  <td>{new Date(row.timestamp).toLocaleString()}</td>
                  <td>{row.temperature?.toFixed?.(1) ?? row.temperature}°C</td>
                  <td>{row.humidity?.toFixed?.(1) ?? row.humidity}%</td>
                  <td>{row.soundLevel}</td>
                  <td>{row.motion ? 'Yes' : 'No'}</td>
                  <td>{row.distanceCm?.toFixed?.(1) ?? row.distanceCm} cm</td>
                  <td><Badge tone={toneForQuality(row.overallQuality)}>{row.overallQuality || 'UNKNOWN'}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
