import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { MongoClient } from 'mongodb';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:5173'],
    credentials: true,
  },
});

app.use(cors({ origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:5173'] }));
app.use(express.json());

const mongoUri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || 'study_monitor';
const sensorCollectionName = process.env.SENSOR_COLLECTION || 'Sensor_Readings_Table';
const postureCollectionName = process.env.POSTURE_COLLECTION || 'Posture_Readings';
const port = Number(process.env.PORT || 5051);

if (!mongoUri) {
  console.error('Missing MONGODB_URI in environment.');
  process.exit(1);
}

const client = new MongoClient(mongoUri);
await client.connect();
console.log('MongoDB connected');

const db = client.db(dbName);
const sensorCollection = db.collection(sensorCollectionName);
const postureCollection = db.collection(postureCollectionName);

const safeNumber = (value, fallback = 0) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
};

const normalizeSensorDoc = (doc = {}) => {
  const ts = doc.timestamp ? new Date(doc.timestamp) : new Date();
  return {
    _id: String(doc._id || ''),
    timestamp: ts.toISOString(),
    hour: Number.isFinite(doc.hour) ? doc.hour : ts.getHours(),
    temperature: safeNumber(doc.temperature),
    humidity: safeNumber(doc.humidity),
    soundLevel: Math.round(safeNumber(doc.soundLevel)),
    motion: safeNumber(doc.motion),
    distanceCm: safeNumber(doc.distanceCm === -1 ? 50 : doc.distanceCm, 50),
    overallQuality: doc.quality || doc.overallQuality || 'UNKNOWN',
    quality: doc.quality || doc.overallQuality || 'UNKNOWN',
    behaviour: doc.behaviour || 'Unknown behaviour',
    status: doc.status || 'UNKNOWN',
    score: safeNumber(doc.score),
    confidence: doc.confidence || {},
  };
};

const normalizePostureDoc = (doc = {}) => ({
  _id: String(doc._id || ''),
  timestamp: doc.timestamp ? new Date(doc.timestamp).toISOString() : new Date().toISOString(),
  posture: doc.posture || 'UNKNOWN',
  distance: doc.distance || 'UNKNOWN',
  blink_rate: safeNumber(doc.blink_rate),
  blink_status: doc.blink_status || 'UNKNOWN',
  score: safeNumber(doc.score),
  focus_status: doc.focus_status || 'UNKNOWN',
});

const modelsPath = path.resolve(__dirname, '../../iot_proj/iot/models');
const featureImportancePath = path.join(modelsPath, 'feature_importance.csv');
const clusterNamesPath = path.join(modelsPath, 'cluster_names.json');

function readFeatureImportance() {
  if (!fs.existsSync(featureImportancePath)) return [];
  const [header, ...rows] = fs.readFileSync(featureImportancePath, 'utf8').trim().split(/\r?\n/);
  const columns = header.split(',');
  const featureIndex = columns.findIndex((c) => c.toLowerCase().includes('feature'));
  const valueIndex = columns.findIndex((c) => c.toLowerCase().includes('importance'));
  if (featureIndex === -1 || valueIndex === -1) return [];
  const data = rows
    .map((row) => row.split(','))
    .map((parts) => ({
      feature: parts[featureIndex],
      importance: safeNumber(parts[valueIndex]),
    }))
    .filter((item) => item.feature)
    .sort((a, b) => b.importance - a.importance);

  const total = data.reduce((sum, item) => sum + item.importance, 0) || 1;
  return data.map((item) => ({
    ...item,
    importance: Number((item.importance / total).toFixed(4)),
  }));
}

function readClusterNames() {
  if (!fs.existsSync(clusterNamesPath)) return {};
  const raw = JSON.parse(fs.readFileSync(clusterNamesPath, 'utf8'));
  return Object.fromEntries(Object.entries(raw).map(([key, value]) => [`C${key}`, value]));
}

function classifyPostureFromSensor(distanceCm) {
  const distance = safeNumber(distanceCm, NaN);
  if (!Number.isFinite(distance)) return 'UNKNOWN';
  if (distance < 30) return 'TOO_CLOSE';
  if (distance <= 70) return 'GOOD';
  return 'BAD';
}

function classifyCameraPosture(row) {
  if (!row) return 'UNKNOWN';
  if (row.distance === 'TOO_CLOSE') return 'TOO_CLOSE';
  if (row.posture === 'BAD') return 'BAD';
  if (row.posture === 'MODERATE') return 'MODERATE';
  if (row.posture === 'GOOD') return 'GOOD';
  return 'UNKNOWN';
}

function buildCombinedAlert(sensor, camera) {
  const sensorState = sensor ? classifyPostureFromSensor(sensor.distanceCm) : 'UNKNOWN';
  const cameraState = classifyCameraPosture(camera);
  const focusStatus = camera?.focus_status || 'UNKNOWN';
  const distanceText = sensor ? `${sensor.distanceCm.toFixed(1)} cm` : 'no sensor distance';

  if (focusStatus === 'POOR' && (cameraState === 'BAD' || cameraState === 'TOO_CLOSE' || sensorState === 'BAD' || sensorState === 'TOO_CLOSE')) {
    return {
      key: 'FOCUS_AND_POSTURE_BAD',
      label: 'Focus + posture warning',
      tone: 'bad',
      isAlert: true,
      title: 'Focus and posture need attention',
      message: `Camera focus is POOR and posture is ${camera?.posture || cameraState}. Sensor distance is ${distanceText}.`,
    };
  }

  if (focusStatus === 'POOR') {
    return {
      key: 'FOCUS_POOR',
      label: 'Focus poor',
      tone: 'bad',
      isAlert: true,
      title: 'Poor focus detected',
      message: `Focus status from posture.py is POOR. Current sensor distance is ${distanceText}.`,
    };
  }

  if (cameraState === 'TOO_CLOSE' || sensorState === 'TOO_CLOSE') {
    return {
      key: 'TOO_CLOSE',
      label: 'Too close',
      tone: 'warn',
      isAlert: true,
      title: 'Too close to the screen',
      message: `Camera/sensor distance suggests you are too close. Current sensor distance is ${distanceText}.`,
    };
  }

  if (cameraState === 'BAD') {
    return {
      key: 'POSTURE_BAD',
      label: 'Bad posture',
      tone: 'bad',
      isAlert: true,
      title: 'Bad posture detected',
      message: `Camera posture is BAD. Sensor distance is ${distanceText}.`,
    };
  }

  if (focusStatus === 'MODERATE') {
    return {
      key: 'FOCUS_MODERATE',
      label: 'Focus warning',
      tone: 'warn',
      isAlert: true,
      title: 'Focus is dropping',
      message: `Focus status from posture.py is MODERATE. Take a quick reset and check your posture.`,
    };
  }

  if (cameraState === 'MODERATE') {
    return {
      key: 'POSTURE_MODERATE',
      label: 'Posture warning',
      tone: 'warn',
      isAlert: true,
      title: 'Posture needs adjustment',
      message: `Camera posture is MODERATE. Sensor distance is ${distanceText}.`,
    };
  }

  if (cameraState === 'GOOD') {
    return {
      key: 'GOOD',
      label: 'Good posture',
      tone: 'good',
      isAlert: false,
      title: 'Posture looks good',
      message: `Camera posture is GOOD and focus is ${focusStatus}. Sensor distance is ${distanceText}.`,
    };
  }

  if (sensorState === 'BAD') {
    return {
      key: 'DISTANCE_BAD',
      label: 'Too far',
      tone: 'bad',
      isAlert: true,
      title: 'Distance is too far',
      message: `Sensor distance is ${distanceText}, which is outside the ideal 50–70 cm range.`,
    };
  }

  if (sensorState === 'GOOD') {
    return {
      key: 'DISTANCE_GOOD',
      label: 'Distance ok',
      tone: 'good',
      isAlert: false,
      title: 'Distance is in range',
      message: `Sensor distance is ${distanceText} and within the ideal range.`,
    };
  }

  return {
    key: 'UNKNOWN',
    label: 'Checking',
    tone: 'neutral',
    isAlert: false,
    title: 'Waiting for posture data',
    message: 'No camera posture record or sensor distance is available yet.',
  };
}

function buildCombinedPostureDetail(sensorDoc, cameraDoc) {
  const sensor = sensorDoc ? normalizeSensorDoc(sensorDoc) : null;
  const camera = cameraDoc ? normalizePostureDoc(cameraDoc) : null;
  const combined = buildCombinedAlert(sensor, camera);

  return {
    timestamp: camera?.timestamp || sensor?.timestamp || new Date().toISOString(),
    sensor,
    camera,
    derived: {
      sensorDistanceClass: sensor ? classifyPostureFromSensor(sensor.distanceCm) : 'UNKNOWN',
      cameraPostureClass: classifyCameraPosture(camera),
      focusStatus: camera?.focus_status || 'UNKNOWN',
      blinkStatus: camera?.blink_status || 'UNKNOWN',
      blinkRate: camera?.blink_rate ?? null,
      cameraScore: camera?.score ?? null,
    },
    combined,
  };
}

function buildPostureTips(stats, liveDetail) {
  const tips = [];
  if (stats.badPct >= 25) tips.push({ icon: '🪑', text: 'Camera posture shows frequent BAD or MODERATE posture. Adjust chair depth and monitor height.' });
  if (stats.tooClosePct >= 15) tips.push({ icon: '👀', text: 'Too-close posture events are frequent. Sit a little farther back to reduce eye strain.' });
  if (stats.focusAlertPct >= 20) tips.push({ icon: '🧠', text: 'Focus warnings are appearing often. Take short breaks and reduce distractions.' });
  if (liveDetail?.camera?.blink_status === 'LOW') tips.push({ icon: '😌', text: 'Blink rate is low. Relax your gaze, blink intentionally, and look away from the screen.' });
  if (stats.avgDistance < 40) tips.push({ icon: '📏', text: 'Average distance is low. Try to stay around 50–70 cm from the monitor.' });
  if (stats.goodPct >= 60) tips.push({ icon: '✅', text: 'Good posture is the dominant pattern. Keep the desk layout and break rhythm you have now.' });
  tips.push({ icon: '⏱️', text: 'Every 30–45 minutes, relax your shoulders and reset your sitting position.' });
  return tips.slice(0, 5);
}

async function getLatestSensor() {
  const doc = await sensorCollection.find().sort({ timestamp: -1, _id: -1 }).limit(1).next();
  return doc ? normalizeSensorDoc(doc) : null;
}

async function getSensorHistory(limit = 200) {
  const docs = await sensorCollection.find().sort({ timestamp: -1, _id: -1 }).limit(limit).toArray();
  return docs.map(normalizeSensorDoc);
}

async function getLatestCameraPosture() {
  const doc = await postureCollection.find().sort({ timestamp: -1, _id: -1 }).limit(1).next();
  return doc ? normalizePostureDoc(doc) : null;
}

async function getAnalytics() {
  const docs = await sensorCollection.find().sort({ timestamp: -1, _id: -1 }).limit(2000).toArray();
  const rows = docs.map(normalizeSensorDoc);

  const hourlyMap = new Map();
  for (let hour = 0; hour < 24; hour += 1) {
    hourlyMap.set(hour, { hour, GOOD: 0, MEDIUM: 0, POOR: 0, UNKNOWN: 0 });
  }

  const averageBuckets = {
    GOOD: { count: 0, temperature: 0, humidity: 0, soundLevel: 0, distanceCm: 0 },
    MEDIUM: { count: 0, temperature: 0, humidity: 0, soundLevel: 0, distanceCm: 0 },
    POOR: { count: 0, temperature: 0, humidity: 0, soundLevel: 0, distanceCm: 0 },
  };

  const dailyMap = new Map();

  for (const row of rows) {
    const quality = ['GOOD', 'MEDIUM', 'POOR'].includes(row.overallQuality) ? row.overallQuality : 'UNKNOWN';
    const hourBucket = hourlyMap.get(row.hour) || { hour: row.hour, GOOD: 0, MEDIUM: 0, POOR: 0, UNKNOWN: 0 };
    hourBucket[quality] += 1;
    hourlyMap.set(row.hour, hourBucket);

    if (averageBuckets[quality]) {
      averageBuckets[quality].count += 1;
      averageBuckets[quality].temperature += row.temperature;
      averageBuckets[quality].humidity += row.humidity;
      averageBuckets[quality].soundLevel += row.soundLevel;
      averageBuckets[quality].distanceCm += row.distanceCm;
    }

    const dateKey = row.timestamp.slice(0, 10);
    if (!dailyMap.has(dateKey)) dailyMap.set(dateKey, { date: dateKey, total: 0, good: 0 });
    const daily = dailyMap.get(dateKey);
    daily.total += 1;
    if (row.overallQuality === 'GOOD') daily.good += 1;
  }

  const averagesByQuality = Object.fromEntries(
    Object.entries(averageBuckets).map(([quality, bucket]) => {
      const count = bucket.count || 1;
      return [
        quality,
        {
          temperature: Number((bucket.temperature / count).toFixed(1)),
          humidity: Number((bucket.humidity / count).toFixed(1)),
          soundLevel: Number((bucket.soundLevel / count).toFixed(1)),
          distanceCm: Number((bucket.distanceCm / count).toFixed(1)),
        },
      ];
    })
  );

  const dailyScores = [...dailyMap.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14)
    .map((item) => ({
      date: item.date,
      score: item.total ? Math.round((item.good / item.total) * 100) : 0,
    }));

  return {
    hourly: [...hourlyMap.values()],
    featureImportance: readFeatureImportance(),
    averagesByQuality,
    dailyScores,
    clusterNames: readClusterNames(),
  };
}

async function getPostureAnalytics() {
  const sensorDocs = await sensorCollection.find().sort({ timestamp: -1, _id: -1 }).limit(1000).toArray();
  const postureDocs = await postureCollection.find().sort({ timestamp: -1, _id: -1 }).limit(1000).toArray();

  const postureRows = postureDocs.map(normalizePostureDoc);
  const sensorRows = sensorDocs.map(normalizeSensorDoc);
  const latestSensor = sensorRows[0] || null;
  const latestCamera = postureRows[0] || null;

  const postureBuckets = { GOOD: 0, BAD: 0, TOO_CLOSE: 0 };
  const focusBuckets = { GOOD: 0, MODERATE: 0, POOR: 0, UNKNOWN: 0 };
  const hourlyMap = new Map();
  for (let hour = 0; hour < 24; hour += 1) {
    hourlyMap.set(hour, { hour, GOOD: 0, BAD: 0, TOO_CLOSE: 0 });
  }

  let distanceSum = 0;
  let distanceCount = 0;

  for (const row of sensorRows) {
    distanceSum += row.distanceCm;
    distanceCount += 1;
  }

  if (postureRows.length) {
    for (const row of postureRows) {
      const postureClass = classifyCameraPosture(row);
      const hour = new Date(row.timestamp).getHours();
      const hourly = hourlyMap.get(hour) || { hour, GOOD: 0, BAD: 0, TOO_CLOSE: 0 };

      if (postureClass === 'TOO_CLOSE') {
        postureBuckets.TOO_CLOSE += 1;
        hourly.TOO_CLOSE += 1;
      } else if (postureClass === 'GOOD') {
        postureBuckets.GOOD += 1;
        hourly.GOOD += 1;
      } else {
        postureBuckets.BAD += 1;
        hourly.BAD += 1;
      }

      const focusKey = ['GOOD', 'MODERATE', 'POOR'].includes(row.focus_status) ? row.focus_status : 'UNKNOWN';
      focusBuckets[focusKey] += 1;
      hourlyMap.set(hour, hourly);
    }
  } else {
    for (const row of sensorRows) {
      const postureClass = classifyPostureFromSensor(row.distanceCm);
      const hourly = hourlyMap.get(row.hour);
      if (postureClass === 'TOO_CLOSE') {
        postureBuckets.TOO_CLOSE += 1;
        hourly.TOO_CLOSE += 1;
      } else if (postureClass === 'GOOD') {
        postureBuckets.GOOD += 1;
        hourly.GOOD += 1;
      } else {
        postureBuckets.BAD += 1;
        hourly.BAD += 1;
      }
      hourlyMap.set(row.hour, hourly);
    }
  }

  const total = postureBuckets.GOOD + postureBuckets.BAD + postureBuckets.TOO_CLOSE || 1;
  const focusTotal = focusBuckets.GOOD + focusBuckets.MODERATE + focusBuckets.POOR || 1;
  const liveDetail = buildCombinedPostureDetail(latestSensor, latestCamera);

  const stats = {
    goodPct: Math.round((postureBuckets.GOOD / total) * 100),
    badPct: Math.round((postureBuckets.BAD / total) * 100),
    tooClosePct: Math.round((postureBuckets.TOO_CLOSE / total) * 100),
    avgDistance: Number((distanceSum / (distanceCount || 1)).toFixed(1)),
    focusGoodPct: Math.round((focusBuckets.GOOD / focusTotal) * 100),
    focusModeratePct: Math.round((focusBuckets.MODERATE / focusTotal) * 100),
    focusPoorPct: Math.round((focusBuckets.POOR / focusTotal) * 100),
    focusAlertPct: Math.round(((focusBuckets.MODERATE + focusBuckets.POOR) / focusTotal) * 100),
    hourlyPosture: [...hourlyMap.values()],
    latestCamera,
    latestSensor,
    latestCameraRows: postureRows.slice(0, 8),
    liveDetail,
  };

  return {
    ...stats,
    tips: buildPostureTips(stats, liveDetail),
  };
}

async function getLivePostureDetail() {
  const [latestSensor, latestCamera] = await Promise.all([getLatestSensor(), getLatestCameraPosture()]);
  return buildCombinedPostureDetail(latestSensor, latestCamera);
}

app.get('/api/health', async (_req, res) => {
  const latest = await getLatestSensor();
  res.json({ ok: true, latestTimestamp: latest?.timestamp || null });
});

app.get('/api/live', async (_req, res) => {
  const latest = await getLatestSensor();
  res.json({ data: latest });
});

app.get('/api/history', async (req, res) => {
  const limit = Math.min(Number(req.query.limit || 200), 1000);
  const data = await getSensorHistory(limit);
  res.json({ data });
});

app.get('/api/analytics', async (_req, res) => {
  const data = await getAnalytics();
  res.json(data);
});

app.get('/api/posture', async (_req, res) => {
  const data = await getPostureAnalytics();
  res.json(data);
});

app.get('/api/posture/live', async (_req, res) => {
  const data = await getLivePostureDetail();
  res.json(data);
});

io.on('connection', async (socket) => {
  console.log('Client connected', socket.id);
  const [latestSensor, postureStats, postureDetail] = await Promise.all([
    getLatestSensor(),
    getPostureAnalytics(),
    getLivePostureDetail(),
  ]);
  socket.emit('sensor:latest', latestSensor);
  socket.emit('posture:summary', postureStats);
  socket.emit('posture:detail', postureDetail);

  socket.on('disconnect', () => {
    console.log('Client disconnected', socket.id);
  });
});

const sensorChangeStream = sensorCollection.watch([], { fullDocument: 'updateLookup' });
sensorChangeStream.on('change', async (change) => {
  if (change.operationType !== 'insert' && change.operationType !== 'replace') return;
  const normalized = normalizeSensorDoc(change.fullDocument);
  io.emit('sensor:new', normalized);
  io.emit('sensor:latest', normalized);
  io.emit('analytics:refresh', { type: 'sensor' });
  const latestCamera = await getLatestCameraPosture();
  io.emit('posture:detail', buildCombinedPostureDetail(normalized, latestCamera));
  io.emit('posture:summary', await getPostureAnalytics());
});

const postureChangeStream = postureCollection.watch([], { fullDocument: 'updateLookup' });
postureChangeStream.on('change', async (change) => {
  if (change.operationType !== 'insert' && change.operationType !== 'replace') return;
  const normalized = normalizePostureDoc(change.fullDocument);
  const latestSensor = await getLatestSensor();
  io.emit('posture:new', normalized);
  io.emit('posture:detail', buildCombinedPostureDetail(latestSensor, normalized));
  io.emit('posture:summary', await getPostureAnalytics());
});

httpServer.listen(port, () => {
  console.log(`Live backend running on http://localhost:${port}`);
});
