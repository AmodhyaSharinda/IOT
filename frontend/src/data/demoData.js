const round = (value, digits = 0) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

const average = (items) => {
  if (!items.length) return 0;
  return items.reduce((sum, value) => sum + value, 0) / items.length;
};

const sumBy = (items, selector) => items.reduce((sum, item) => sum + selector(item), 0);

const formatDay = (isoDate) =>
  new Date(isoDate).toLocaleDateString("en-US", { weekday: "short" });

export const formatMinutes = (minutes) => {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;

  if (!hrs) return `${mins}m`;
  if (!mins) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
};

export const getFocusTone = (score) => {
  if (score >= 88) return "great";
  if (score >= 78) return "good";
  return "watch";
};

export const getFocusLabel = (score) => {
  if (score >= 88) return "Excellent";
  if (score >= 78) return "Good";
  return "Needs care";
};

export const SENSOR_SEQUENCE = [
  {
    distance: 46,
    sound: 34,
    temperature: 23.1,
    humidity: 46,
    light: 78,
    note: "Great posture and a quiet room right now.",
  },
  {
    distance: 49,
    sound: 37,
    temperature: 23.4,
    humidity: 47,
    light: 80,
    note: "Comfortable environment for deep focus.",
  },
  {
    distance: 43,
    sound: 41,
    temperature: 22.9,
    humidity: 45,
    light: 82,
    note: "Still in a good focus range.",
  },
  {
    distance: 39,
    sound: 48,
    temperature: 23.6,
    humidity: 48,
    light: 76,
    note: "A little more background noise than usual.",
  },
  {
    distance: 35,
    sound: 56,
    temperature: 24.1,
    humidity: 50,
    light: 74,
    note: "Noise is getting high and posture is slightly close.",
  },
  {
    distance: 44,
    sound: 52,
    temperature: 23.8,
    humidity: 49,
    light: 73,
    note: "Still workable, but a quieter room would help.",
  },
  {
    distance: 47,
    sound: 36,
    temperature: 23.2,
    humidity: 47,
    light: 79,
    note: "The desk is back in a calm, study-friendly state.",
  },
];

export const BASE_PAST_STAYS = [
  {
    stay_id: "ST-2409",
    subject: "UI Design Review",
    started_at: "2026-03-14T09:20:00",
    ended_at: "2026-03-14T10:14:00",
    summary: {
      duration_minutes: 54,
      avg_temperature: 23.4,
      avg_sound: 47,
      focus_score: 73,
      distractions: 3,
      posture_warnings: 4,
    },
  },
  {
    stay_id: "ST-2408",
    subject: "Machine Learning Notes",
    started_at: "2026-03-13T14:00:00",
    ended_at: "2026-03-13T15:21:00",
    summary: {
      duration_minutes: 81,
      avg_temperature: 23.0,
      avg_sound: 40,
      focus_score: 89,
      distractions: 1,
      posture_warnings: 1,
    },
  },
  {
    stay_id: "ST-2407",
    subject: "Networks Revision",
    started_at: "2026-03-13T08:35:00",
    ended_at: "2026-03-13T10:03:00",
    summary: {
      duration_minutes: 88,
      avg_temperature: 22.8,
      avg_sound: 41,
      focus_score: 88,
      distractions: 1,
      posture_warnings: 1,
    },
  },
  {
    stay_id: "ST-2406",
    subject: "Chemistry Practice",
    started_at: "2026-03-12T16:10:00",
    ended_at: "2026-03-12T17:22:00",
    summary: {
      duration_minutes: 72,
      avg_temperature: 23.5,
      avg_sound: 45,
      focus_score: 79,
      distractions: 2,
      posture_warnings: 3,
    },
  },
  {
    stay_id: "ST-2405",
    subject: "Algorithms Lab",
    started_at: "2026-03-11T18:30:00",
    ended_at: "2026-03-11T19:20:00",
    summary: {
      duration_minutes: 50,
      avg_temperature: 22.9,
      avg_sound: 42,
      focus_score: 86,
      distractions: 1,
      posture_warnings: 1,
    },
  },
  {
    stay_id: "ST-2404",
    subject: "Database Systems",
    started_at: "2026-03-11T09:05:00",
    ended_at: "2026-03-11T10:41:00",
    summary: {
      duration_minutes: 96,
      avg_temperature: 23.2,
      avg_sound: 39,
      focus_score: 91,
      distractions: 1,
      posture_warnings: 1,
    },
  },
  {
    stay_id: "ST-2403",
    subject: "Statistics Homework",
    started_at: "2026-03-10T10:10:00",
    ended_at: "2026-03-10T11:28:00",
    summary: {
      duration_minutes: 78,
      avg_temperature: 23.3,
      avg_sound: 44,
      focus_score: 84,
      distractions: 1,
      posture_warnings: 1,
    },
  },
  {
    stay_id: "ST-2402",
    subject: "Operating Systems",
    started_at: "2026-03-09T08:20:00",
    ended_at: "2026-03-09T09:22:00",
    summary: {
      duration_minutes: 62,
      avg_temperature: 23.1,
      avg_sound: 43,
      focus_score: 81,
      distractions: 2,
      posture_warnings: 2,
    },
  },
  {
    stay_id: "ST-2401",
    subject: "Research Reading",
    started_at: "2026-03-08T19:00:00",
    ended_at: "2026-03-08T20:05:00",
    summary: {
      duration_minutes: 65,
      avg_temperature: 23.0,
      avg_sound: 46,
      focus_score: 77,
      distractions: 2,
      posture_warnings: 2,
    },
  },
];

export const FOCUS_BY_TIME = [
  { time: "8 AM", focus: 74 },
  { time: "9 AM", focus: 86 },
  { time: "10 AM", focus: 91 },
  { time: "11 AM", focus: 89 },
  { time: "1 PM", focus: 78 },
  { time: "3 PM", focus: 82 },
  { time: "7 PM", focus: 71 },
];

export const SESSION_QUALITY = [
  { name: "Excellent", value: 4 },
  { name: "Good", value: 4 },
  { name: "Interrupted", value: 1 },
];

export const NOISE_VS_FOCUS = [
  { band: "Quiet", sound: 38, focus: 92 },
  { band: "Normal", sound: 46, focus: 85 },
  { band: "Busy", sound: 56, focus: 72 },
];

export const RECOMMENDATIONS = [
  {
    title: "Protect your best focus window",
    text: "Your demo data shows the strongest focus between 9 AM and 11 AM. Use that window for harder subjects or revision.",
  },
  {
    title: "Watch noise after 50 dB",
    text: "Focus drops quickly when the room gets louder. Headphones or a quieter desk setup would likely help on busy sessions.",
  },
  {
    title: "Aim for posture resets every 30 minutes",
    text: "Shorter posture checks can reduce the warning count without changing the rest of your workflow.",
  },
];

export const buildAnalyticsSnapshot = (stays = BASE_PAST_STAYS) => {
  const totalStudyMinutes = sumBy(stays, (stay) => stay.summary.duration_minutes);
  const avgFocusScore = round(average(stays.map((stay) => stay.summary.focus_score)));
  const totalSessions = stays.length;
  const postureWarnings = sumBy(stays, (stay) => stay.summary.posture_warnings);
  const avgTemperature = round(average(stays.map((stay) => stay.summary.avg_temperature)), 1);
  const avgSound = round(average(stays.map((stay) => stay.summary.avg_sound)));

  const longestSession = stays.reduce((best, current) =>
    current.summary.duration_minutes > best.summary.duration_minutes ? current : best,
  );

  const quietestSession = stays.reduce((best, current) =>
    current.summary.avg_sound < best.summary.avg_sound ? current : best,
  );

  const bestFocusSession = stays.reduce((best, current) =>
    current.summary.focus_score > best.summary.focus_score ? current : best,
  );

  const weeklyStudyData = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => {
    const daySessions = stays.filter((stay) => formatDay(stay.started_at) === day);
    const dayMinutes = sumBy(daySessions, (stay) => stay.summary.duration_minutes);

    return {
      day,
      hours: round(dayMinutes / 60, 1),
      focus: daySessions.length
        ? round(average(daySessions.map((stay) => stay.summary.focus_score)))
        : 0,
    };
  });

  const productiveDay = weeklyStudyData.reduce((best, current) =>
    current.hours > best.hours ? current : best,
  );

  return {
    overview: {
      totalStudyMinutes,
      totalStudyTimeLabel: formatMinutes(totalStudyMinutes),
      avgFocusScore,
      totalSessions,
      postureWarnings,
      avgTemperature,
      avgSound,
      mostProductiveDay: productiveDay.day,
      longestSession: {
        subject: longestSession.subject,
        duration: longestSession.summary.duration_minutes,
      },
      quietestSession: {
        subject: quietestSession.subject,
        sound: quietestSession.summary.avg_sound,
      },
      bestFocusSession: {
        subject: bestFocusSession.subject,
        focus: bestFocusSession.summary.focus_score,
      },
    },
    weeklyStudyData,
    focusByTime: FOCUS_BY_TIME,
    sessionQuality: SESSION_QUALITY,
    noiseVsFocus: NOISE_VS_FOCUS,
    recommendations: RECOMMENDATIONS,
    quickInsights: [
      {
        icon: "🚀",
        title: "Most productive day",
        text: `${productiveDay.day} had the highest total study time at ${productiveDay.hours} hours.`,
      },
      {
        icon: "⏰",
        title: "Peak focus window",
        text: "Your strongest focus appears between 9 AM and 11 AM in the demo trend.",
      },
      {
        icon: "🔇",
        title: "Quietest session",
        text: `${quietestSession.subject} had the lowest sound level at ${quietestSession.summary.avg_sound} dB.`,
      },
    ],
  };
};
