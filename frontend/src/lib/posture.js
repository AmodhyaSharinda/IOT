export function getPostureState(distanceCm) {
  const distance = Number(distanceCm);
  if (!Number.isFinite(distance)) {
    return {
      key: 'UNKNOWN',
      label: 'Checking',
      tone: 'neutral',
      isAlert: false,
      title: 'Waiting for posture data',
      message: 'No distance reading yet.',
    };
  }

  if (distance < 30) {
    return {
      key: 'TOO_CLOSE',
      label: 'Too close',
      tone: 'warn',
      isAlert: true,
      title: 'Too close to the screen',
      message: `You are only ${distance.toFixed(1)} cm away. Lean back a little to reduce eye strain.`,
    };
  }

  if (distance <= 70) {
    return {
      key: 'GOOD',
      label: 'Good posture',
      tone: 'good',
      isAlert: false,
      title: 'Posture is good',
      message: `Current distance is ${distance.toFixed(1)} cm, which is inside the ideal zone.`,
    };
  }

  return {
    key: 'BAD',
    label: 'Too far',
    tone: 'bad',
    isAlert: true,
    title: 'Bad posture detected',
    message: `You are ${distance.toFixed(1)} cm away. Move closer to the monitor for a healthier posture.`,
  };
}

export function getCombinedPostureAlert(detail) {
  if (!detail) return getPostureState(undefined);
  if (detail.combined) {
    return {
      ...detail.combined,
      timestamp: detail.timestamp || detail.camera?.timestamp || detail.sensor?.timestamp,
    };
  }
  return getPostureState(detail?.sensor?.distanceCm ?? detail?.distanceCm);
}

export function relativeTimeFromTimestamp(timestamp) {
  if (!timestamp) return 'just now';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'just now';
  const diff = Math.max(0, Date.now() - date.getTime());
  if (diff < 5000) return 'just now';
  if (diff < 60000) return `${Math.round(diff / 1000)}s ago`;
  return `${Math.round(diff / 60000)}m ago`;
}

export function toneFromStatus(value) {
  if (value === 'GOOD' || value === 'OK') return 'good';
  if (value === 'MODERATE' || value === 'LOW' || value === 'HIGH' || value === 'TOO_CLOSE') return 'warn';
  if (value === 'BAD' || value === 'POOR') return 'bad';
  return 'neutral';
}
