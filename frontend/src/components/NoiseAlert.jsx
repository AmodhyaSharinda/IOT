import { useEffect, useState } from "react";
import { getNoiseAlert, subscribeToDemoUpdates } from "../services/api";

function NoiseAlert() {
  const [status, setStatus] = useState(null);

  const refresh = async () => {
    const res = await getNoiseAlert();
    setStatus(res.data);
  };

  useEffect(() => {
    const initialLoad = window.setTimeout(() => {
      refresh();
    }, 0);

    const interval = setInterval(refresh, 3000);
    const unsubscribe = subscribeToDemoUpdates(refresh);

    return () => {
      clearTimeout(initialLoad);
      clearInterval(interval);
      unsubscribe();
    };
  }, []);

  if (!status) return null;

  return (
    <div className={`status-banner ${status.alert ? "warning" : "good"}`}>
      <div className="banner-icon">{status.alert ? "⚠️" : "✅"}</div>
      <div>
        <div className="banner-title">
          {status.alert ? "Noise is a little high" : "Good study environment"}
        </div>
        <div className="banner-text">{status.message}</div>
      </div>
    </div>
  );
}

export default NoiseAlert;
