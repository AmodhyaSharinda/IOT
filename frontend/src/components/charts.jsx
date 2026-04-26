import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const tooltipStyle = {
  background: 'rgba(6, 11, 27, 0.96)',
  border: '1px solid rgba(148, 163, 184, 0.2)',
  borderRadius: 14,
  color: '#e5eefc',
};

const axisProps = {
  tick: { fill: '#8ea5c9', fontSize: 12 },
  axisLine: { stroke: 'rgba(148, 163, 184, 0.16)' },
  tickLine: false,
};

export function SensorTrendChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={290}>
      <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="rgba(148, 163, 184, 0.10)" vertical={false} />
        <XAxis dataKey="label" {...axisProps} />
        <YAxis {...axisProps} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ color: '#dbe7ff' }} />
        <Line type="monotone" dataKey="temperature" name="Temperature" stroke="#ff6b6b" strokeWidth={2.5} dot={false} />
        <Line type="monotone" dataKey="humidity" name="Humidity" stroke="#56ccf2" strokeWidth={2.5} dot={false} />
        <Line type="monotone" dataKey="soundLevel" name="Sound" stroke="#9b8cff" strokeWidth={2.5} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function QualityDonut({ data }) {
  return (
    <ResponsiveContainer width="100%" height={290}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={74} outerRadius={108} paddingAngle={4}>
          {data.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ color: '#dbe7ff' }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function DailyScoreLine({ data }) {
  return (
    <ResponsiveContainer width="100%" height={290}>
      <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="rgba(148, 163, 184, 0.10)" vertical={false} />
        <XAxis dataKey="date" {...axisProps} />
        <YAxis domain={[0, 100]} {...axisProps} />
        <Tooltip contentStyle={tooltipStyle} />
        <Line type="monotone" dataKey="score" name="Good %" stroke="#6d8cff" strokeWidth={3} dot={{ r: 3, fill: '#6d8cff' }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function HourlyStackedBar({ data, bars }) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="rgba(148, 163, 184, 0.10)" vertical={false} />
        <XAxis dataKey="hour" {...axisProps} />
        <YAxis {...axisProps} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ color: '#dbe7ff' }} />
        {bars.map((bar) => (
          <Bar key={bar.key} dataKey={bar.key} stackId="a" fill={bar.color} radius={[8, 8, 0, 0]} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function FeatureImportanceBars({ data }) {
  return (
    <ResponsiveContainer width="100%" height={320}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 18, left: 18, bottom: 0 }}>
        <CartesianGrid stroke="rgba(148, 163, 184, 0.10)" horizontal={false} />
        <XAxis type="number" {...axisProps} />
        <YAxis type="category" dataKey="feature" width={96} {...axisProps} />
        <Tooltip formatter={(v) => `${(v * 100).toFixed(1)}%`} contentStyle={tooltipStyle} />
        <Bar dataKey="importance" fill="#9b8cff" radius={[0, 8, 8, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
