import { useEffect, useRef, useState } from "react";
import { getLatestSensor, subscribeToDemoUpdates } from "../services/api";

const tileConfig = {
  distance: {
    label: "Distance",
    unit: "cm",
    accent: "#10b981",
    help: "Best around 40–50 cm from the desk.",
    getStatus: (value) => {
      if (value >= 40 && value <= 50) {
        return { label: "Ideal", color: "#10b981", level: 0.9 };
      }
      if (value >= 36 && value <= 55) {
        return { label: "Okay", color: "#f59e0b", level: 0.6 };
      }
      return { label: "Adjust posture", color: "#ef4444", level: 0.35 };
    },
  },
  sound: {
    label: "Sound",
    unit: "dB",
    accent: "#3b82f6",
    help: "Lower values are easier for concentration.",
    getStatus: (value) => {
      if (value < 45) {
        return { label: "Quiet", color: "#10b981", level: 0.9 };
      }
      if (value < 55) {
        return { label: "Manageable", color: "#f59e0b", level: 0.6 };
      }
      return { label: "Too loud", color: "#ef4444", level: 0.35 };
    },
  },
  temperature: {
    label: "Temperature",
    unit: "°C",
    accent: "#8b5cf6",
    help: "Comfort usually stays best around 22–24°C.",
    getStatus: (value) => {
      if (value >= 22 && value <= 24) {
        return { label: "Comfortable", color: "#10b981", level: 0.88 };
      }
      if (value >= 21 && value <= 25) {
        return { label: "Okay", color: "#f59e0b", level: 0.62 };
      }
      return { label: "Adjust room", color: "#ef4444", level: 0.4 };
    },
  },
  humidity: {
    label: "Humidity",
    unit: "%",
    accent: "#14b8a6",
    help: "A balanced room often feels better over long sessions.",
    getStatus: (value) => {
      if (value >= 40 && value <= 55) {
        return { label: "Balanced", color: "#10b981", level: 0.82 };
      }
      if (value >= 35 && value <= 60) {
        return { label: "Okay", color: "#f59e0b", level: 0.58 };
      }
      return { label: "Needs attention", color: "#ef4444", level: 0.38 };
    },
  },
};

function ArcGauge({ level, color, size = 88 }) {
  const radius = 30;
  const centerX = size / 2;
  const centerY = size / 2 + 6;
  const startAngle = -210;
  const endAngle = 30;
  const totalArc = endAngle - startAngle;
  const filled = totalArc * Math.min(Math.max(level, 0), 1);

  const toRad = (degrees) => (degrees * Math.PI) / 180;

  const describeArc = (start, sweep) => {
    const x1 = centerX + radius * Math.cos(toRad(start));
    const y1 = centerY + radius * Math.sin(toRad(start));
    const x2 = centerX + radius * Math.cos(toRad(start + sweep));
    const y2 = centerY + radius * Math.sin(toRad(start + sweep));
    const largeArc = sweep > 180 ? 1 : 0;

    return `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`;
  };

  return (
    <svg width={size} height={size} className="sensor-gauge" aria-hidden="true">
      <path
        d={describeArc(startAngle, totalArc)}
        fill="none"
        stroke="var(--gauge-track)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d={describeArc(startAngle, filled)}
        fill="none"
        stroke={color}
        strokeWidth="6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Pulse({ color }) {
  return <span className="sensor-pulse" style={{ background: color, boxShadow: `0 0 14px ${color}` }} />;
}

const formatValue = (value) => (Number.isInteger(value) ? value : value.toFixed(1));

const formatDelta = (current, previous) => {
  if (previous === null || previous === undefined) return "Stable";

  const diff = current - previous;
  if (Math.abs(diff) < 0.1) return "Stable";

  const prefix = diff > 0 ? "+" : "";
  return `${prefix}${diff.toFixed(Math.abs(diff) >= 1 ? 0 : 1)} vs last sample`;
};

export default function SensorTiles() {
  const [sensor, setSensor] = useState(null);
  const [prev, setPrev] = useState(null);
  const sensorRef = useRef(null);

  const fetchSensor = async () => {
    const res = await getLatestSensor();
    const data = res.data;

    setPrev(sensorRef.current);
    sensorRef.current = data;
    setSensor(data);
  };

  useEffect(() => {
    fetchSensor();

    const interval = setInterval(fetchSensor, 3000);
    const unsubscribe = subscribeToDemoUpdates(fetchSensor);

    return () => {
      clearInterval(interval);
      unsubscribe();
    };
  }, []);

  const keys = ["distance", "sound", "temperature", "humidity"];

  if (!sensor) {
    return (
      <div className="sensor-grid loading-grid">
        {keys.map((key) => (
          <div key={key} className="sensor-tile loading-tile">
            <div className="loading-bar wide" />
            <div className="loading-bar medium" />
            <div className="loading-bar narrow" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="sensor-grid">
        {keys.map((key) => {
          const config = tileConfig[key];
          const value = sensor[key];
          const status = config.getStatus(value);
          const previousValue = prev?.[key];

          return (
            <div key={key} className="sensor-tile" style={{ "--tile-accent": config.accent }}>
              <div className="sensor-tile-head">
                <div>
                  <div className="sensor-kicker">{config.label}</div>
                  <div className="sensor-value">
                    {formatValue(value)}
                    <span className="sensor-unit">{config.unit}</span>
                  </div>
                </div>

                <ArcGauge level={status.level} color={status.color} />
              </div>

              <div className="sensor-meta-row">
                <div className="sensor-status">
                  <Pulse color={status.color} />
                  <span className="sensor-status-label" style={{ color: status.color }}>
                    {status.label}
                  </span>
                </div>
                <span className="sensor-delta">{formatDelta(value, previousValue)}</span>
              </div>

              <p className="sensor-help">{config.help}</p>
            </div>
          );
        })}
      </div>

      <div className="sensor-note">{sensor.note}</div>
    </div>
  );
}
