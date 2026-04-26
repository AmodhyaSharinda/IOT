import mqtt from "mqtt";
import { MongoClient } from "mongodb";
import axios from "axios";

// ---------------- MONGO ----------------
const mongo = new MongoClient(
  "mongodb+srv://sharinda72_db_user:amodhya@cluster0.8uesszc.mongodb.net/"
);

// ---------------- CONFIG ----------------
const SENSOR_TOPIC = "study/desk/sensor";
const PRED_TOPIC = "study/desk/prediction";

// ML SERVER
const ML_API = "http://192.168.192.1:5000/predict";

async function start() {

  console.log("🚀 Starting IoT pipeline...");

  // ---------------- CONNECT MONGO ----------------
  await mongo.connect();
  console.log("✅ MongoDB connected");

  const db = mongo.db("study_monitor");
  const collection = db.collection("enviroment_sensor_readings");  //Sensor_Readings_Table

  // ---------------- MQTT CLIENT ----------------
  const mqttClient = mqtt.connect({
    host: "t1f1d711.ala.asia-southeast1.emqxsl.com",
    port: 8883,
    protocol: "mqtts",

    username: "esp32",
    password: "esp32pass",

    rejectUnauthorized: false,
    reconnectPeriod: 2000
  });

  // ---------------- MQTT CONNECT ----------------
  mqttClient.on("connect", () => {
    console.log("📡 MQTT connected");

    mqttClient.subscribe(SENSOR_TOPIC, (err) => {
      if (err) {
        console.log("❌ Subscribe error:", err.message);
      } else {
        console.log("📥 Subscribed to sensor topic");
      }
    });
  });

  // ---------------- ERROR HANDLER ----------------
  mqttClient.on("error", (err) => {
    console.log("❌ MQTT ERROR:", err.message);
  });

  // ---------------- MESSAGE HANDLER ----------------
  mqttClient.on("message", async (topic, message) => {

    try {

      const data = JSON.parse(message.toString());

      const now = new Date();
      data.timestamp = now;
      data.hour = now.getHours();

      // ---------------- LIVE SENSOR LOG ----------------
      console.log("\n==============================");
      console.log("📡 SENSOR DATA RECEIVED");
      console.log("==============================");
      console.log(data);

      // ---------------- CLEAN DATA ----------------
      data.temperature = isNaN(data.temperature) ? 0 : data.temperature;
      data.humidity = isNaN(data.humidity) ? 0 : data.humidity;
      data.soundLevel = isNaN(data.soundLevel) ? 0 : data.soundLevel;
      data.motion = data.motion ?? 0;
      data.distanceCm = data.distanceCm === -1 ? 50 : data.distanceCm;

      // ---------------- CALL ML API ----------------
      const res = await axios.post(ML_API, data, {
        timeout: 5000
      });

      const prediction = res.data;

      console.log("\n🧠 ML PREDICTION");
      console.log("------------------------------");
      console.log(prediction);

      // ---------------- SAVE FINAL DATA ----------------
      const finalData = {
        ...data,
        ...prediction
      };

      await collection.insertOne(finalData);

      console.log("\n💾 SAVED TO MONGODB ✔");

      // ---------------- SEND BACK TO ESP32 ----------------
      mqttClient.publish(PRED_TOPIC, JSON.stringify(prediction));

      console.log("📤 SENT BACK TO ESP32 ✔");
      console.log("==============================\n");

    } catch (err) {

      console.log("\n❌ PIPELINE ERROR");
      console.log(err.message);
    }
  });

}

start();