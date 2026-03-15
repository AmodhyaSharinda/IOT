import {
  BASE_PAST_STAYS,
  SENSOR_SEQUENCE,
  buildAnalyticsSnapshot,
} from "../data/demoData";

const DEMO_UPDATE_EVENT = "smartdesk-demo-update";

const clone = (value) => {
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value));
};

const respond = async (data) => ({ data: clone(data) });

const round = (value, digits = 0) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

const average = (numbers) => {
  if (!numbers.length) return 0;
  return numbers.reduce((sum, value) => sum + value, 0) / numbers.length;
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const topicPool = [
  {
    subject: "Algorithms Practice",
    topic: "Graph problems and shortest paths",
  },
  {
    subject: "Physics Revision",
    topic: "Waves, motion, and formula recall",
  },
  {
    subject: "Research Writing",
    topic: "Editing notes and refining arguments",
  },
];

let pastStays = clone(BASE_PAST_STAYS);
let currentTopicIndex = 0;
let currentStayNumber = 301;
let sessionActive = true;
let liveSessionStart = Date.now() - 52 * 60 * 1000;
let currentSession = {
  stay_id: `LIVE-${currentStayNumber}`,
  subject: topicPool[currentTopicIndex].subject,
  current_topic: topicPool[currentTopicIndex].topic,
  goal_minutes: 90,
};

const broadcastUpdate = () => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(DEMO_UPDATE_EVENT));
  }
};

export const subscribeToDemoUpdates = (callback) => {
  if (typeof window === "undefined") return () => {};

  window.addEventListener(DEMO_UPDATE_EVENT, callback);
  return () => window.removeEventListener(DEMO_UPDATE_EVENT, callback);
};

const getCurrentSensorReading = () => {
  const index = Math.floor(Date.now() / 3000) % SENSOR_SEQUENCE.length;
  return SENSOR_SEQUENCE[index];
};

const getLiveDurationMinutes = () => {
  if (!sessionActive) return 0;
  return Math.max(1, Math.round((Date.now() - liveSessionStart) / 60000));
};

const buildLiveSummary = () => {
  if (!sessionActive) return null;

  const sensor = getCurrentSensorReading();
  const durationMinutes = getLiveDurationMinutes();
  const avgTemperature = round(average(SENSOR_SEQUENCE.map((item) => item.temperature)), 1);
  const avgSound = round(average(SENSOR_SEQUENCE.map((item) => item.sound)));

  const postureScore = clamp(
    Math.round(100 - Math.abs(sensor.distance - 45) * 2.6),
    58,
    96,
  );

  const focusScore = clamp(
    Math.round(
      93 - Math.max(sensor.sound - 38, 0) * 1.2 - Math.abs(sensor.temperature - 23.2) * 5,
    ),
    61,
    95,
  );

  const distractions = sensor.sound >= 55 ? 3 : sensor.sound >= 48 ? 2 : 1;
  const postureWarnings = sensor.distance < 38 || sensor.distance > 56 ? 2 : 1;

  return {
    samples: durationMinutes * 6,
    avg_temperature: avgTemperature,
    avg_sound: avgSound,
    focus_score: focusScore,
    posture_score: postureScore,
    distractions,
    posture_warnings: postureWarnings,
    comfort_index: Math.round((focusScore + postureScore) / 2),
    note: sensor.note,
  };
};

const buildPastStayRecord = () => {
  const summary = buildLiveSummary();
  const durationMinutes = getLiveDurationMinutes();
  const endedAt = new Date();

  return {
    stay_id: currentSession.stay_id,
    subject: currentSession.subject,
    started_at: new Date(liveSessionStart).toISOString(),
    ended_at: endedAt.toISOString(),
    summary: {
      duration_minutes: durationMinutes,
      avg_temperature: summary?.avg_temperature ?? 23,
      avg_sound: summary?.avg_sound ?? 44,
      focus_score: summary?.focus_score ?? 82,
      distractions: summary?.distractions ?? 1,
      posture_warnings: summary?.posture_warnings ?? 1,
    },
  };
};

export const startStay = async () => {
  if (sessionActive) {
    return respond({
      message: "Demo session already running.",
      stay_id: currentSession.stay_id,
    });
  }

  currentTopicIndex = (currentTopicIndex + 1) % topicPool.length;
  currentStayNumber += 1;
  liveSessionStart = Date.now();
  sessionActive = true;
  currentSession = {
    stay_id: `LIVE-${currentStayNumber}`,
    subject: topicPool[currentTopicIndex].subject,
    current_topic: topicPool[currentTopicIndex].topic,
    goal_minutes: 90,
  };

  broadcastUpdate();

  return respond({
    message: "Started a new demo study session.",
    stay_id: currentSession.stay_id,
  });
};

export const endStay = async () => {
  if (!sessionActive) {
    return respond({
      message: "No active demo session to end.",
      stay_duration_minutes: 0,
      total_sessions: pastStays.length,
      avg_session_duration: round(
        average(pastStays.map((stay) => stay.summary.duration_minutes)),
      ),
      summary: null,
    });
  }

  const completedStay = buildPastStayRecord();
  pastStays = [completedStay, ...pastStays];
  sessionActive = false;

  const avgSessionDuration = round(
    average(pastStays.map((stay) => stay.summary.duration_minutes)),
  );

  broadcastUpdate();

  return respond({
    message: "Demo session saved to history.",
    stay_duration_minutes: completedStay.summary.duration_minutes,
    total_sessions: pastStays.length,
    avg_session_duration: avgSessionDuration,
    summary: completedStay.summary,
    stay: completedStay,
  });
};

export const getCurrentStay = async () => {
  if (!sessionActive) return respond(null);

  return respond({
    ...currentSession,
    duration_minutes: getLiveDurationMinutes(),
    started_at: new Date(liveSessionStart).toISOString(),
    next_break_minutes: Math.max(0, 50 - (getLiveDurationMinutes() % 50)),
  });
};

export const getLiveSummary = async () => respond(buildLiveSummary());

export const getPastStays = async () => respond(pastStays);

export const getLatestSensor = async () => {
  const reading = getCurrentSensorReading();

  return respond({
    ...reading,
    session_id: sessionActive ? currentSession.stay_id : null,
  });
};

export const getNoiseAlert = async () => {
  const reading = getCurrentSensorReading();
  const alert = reading.sound >= 55;

  return respond({
    alert,
    sound: reading.sound,
    message: alert
      ? `Noise is ${reading.sound} dB right now. Focus may drop in a busy room.`
      : `Noise is ${reading.sound} dB. That is a comfortable level for focused study.`,
  });
};

export const getAnalyticsData = async () => respond(buildAnalyticsSnapshot(pastStays));

export const getLatest = async () => {
  const latest = await getLatestSensor();
  const stay = await getCurrentStay();

  return respond({
    ...latest.data,
    session_id: stay.data?.stay_id ?? null,
  });
};

export const getSessions = async () =>
  respond(
    pastStays.map((stay) => ({
      session_id: stay.stay_id,
      start_time: Math.floor(new Date(stay.started_at).getTime() / 1000),
      end_time: Math.floor(new Date(stay.ended_at).getTime() / 1000),
      duration_minutes: stay.summary.duration_minutes,
    })),
  );

export const getSessionSummary = async (sessionId) => {
  const session = pastStays.find((stay) => stay.stay_id === sessionId);

  if (!session) {
    return respond({
      session_id: sessionId,
      duration_minutes: 0,
      focus_score: 0,
    });
  }

  return respond({
    session_id: session.stay_id,
    duration_minutes: session.summary.duration_minutes,
    focus_score: session.summary.focus_score,
    avg_temperature: session.summary.avg_temperature,
    avg_sound: session.summary.avg_sound,
    distractions: session.summary.distractions,
  });
};
