#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <DHT.h>

// ---------------- SENSOR SETUP ----------------
#define DHTPIN 4
#define DHTTYPE DHT22
DHT dht(DHTPIN, DHTTYPE);

#define PIR_PIN 27
#define SOUND_PIN 34

#define TRIG_PIN 5
#define ECHO_PIN 18

// ---------------- LEDS ----------------
#define GREEN_LED_PIN 21
#define YELLOW_LED_PIN 22
#define RED_LED_PIN 23

// ---------------- WIFI ----------------
const char* ssid = "Galaxy A52s 5G A263";
const char* password = "amodhya200211";

// ---------------- MQTT ----------------
const char* mqtt_server = "t1f1d711.ala.asia-southeast1.emqxsl.com";
const int mqtt_port = 8883;

const char* mqtt_user = "esp32";
const char* mqtt_pass = "esp32pass";

const char* sensor_topic = "study/desk/sensor";
const char* prediction_topic = "study/desk/prediction";

// ---------------- CLIENT (FIXED) ----------------
WiFiClientSecure espClient;
PubSubClient client(espClient);

// ---------------- TIMING ----------------
unsigned long lastPublishTime = 0;
const unsigned long PUBLISH_INTERVAL = 5000;

// ======================================================
// LED CONTROL
// ======================================================
void setQualityLEDs(String quality) {

  digitalWrite(GREEN_LED_PIN, LOW);
  digitalWrite(YELLOW_LED_PIN, LOW);
  digitalWrite(RED_LED_PIN, LOW);

  if (quality == "GOOD") digitalWrite(GREEN_LED_PIN, HIGH);
  else if (quality == "MEDIUM") digitalWrite(YELLOW_LED_PIN, HIGH);
  else digitalWrite(RED_LED_PIN, HIGH);
}

// ======================================================
// MQTT CALLBACK
// ======================================================
void callback(char* topic, byte* payload, unsigned int length) {

  String msg;
  for (int i = 0; i < length; i++) {
    msg += (char)payload[i];
  }

  Serial.println("\n📩 Prediction received:");
  Serial.println(msg);

  StaticJsonDocument<256> doc;
  DeserializationError error = deserializeJson(doc, msg);

  if (error) {
    Serial.println("❌ JSON parse failed");
    return;
  }

  String quality = doc["quality"];
  setQualityLEDs(quality);
}

// ======================================================
// WIFI
// ======================================================
void setup_wifi() {

  Serial.print("Connecting to WiFi");

  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("\n✅ WiFi connected");
  Serial.println(WiFi.localIP());
}

// ======================================================
// MQTT RECONNECT
// ======================================================
void reconnect_mqtt() {

  while (!client.connected()) {

    Serial.print("Connecting to MQTT...");

    String clientId = "ESP32-" + String((uint32_t)ESP.getEfuseMac(), HEX);

    if (client.connect(clientId.c_str(), mqtt_user, mqtt_pass)) {

      Serial.println("connected ✅");

      client.subscribe(prediction_topic);
      client.setCallback(callback);

    } else {

      Serial.print("failed, rc=");
      Serial.println(client.state());
      delay(5000);
    }
  }
}

// ======================================================
// SOUND SENSOR
// ======================================================
int readSoundLevel() {

  int maxVal = 0, minVal = 4095;
  unsigned long start = millis();

  while (millis() - start < 50) {
    int val = analogRead(SOUND_PIN);
    if (val > maxVal) maxVal = val;
    if (val < minVal) minVal = val;
  }

  return maxVal - minVal;
}

// ======================================================
// DISTANCE SENSOR
// ======================================================
float readDistanceCM() {

  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);

  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  long duration = pulseIn(ECHO_PIN, HIGH, 30000);

  if (duration == 0) return -1;

  return duration * 0.0343 / 2.0;
}

// ======================================================
// SETUP
// ======================================================
void setup() {

  Serial.begin(115200);

  pinMode(PIR_PIN, INPUT);
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);

  pinMode(GREEN_LED_PIN, OUTPUT);
  pinMode(YELLOW_LED_PIN, OUTPUT);
  pinMode(RED_LED_PIN, OUTPUT);

  dht.begin();

  setup_wifi();

  // 🔥 IMPORTANT FOR EMQX SSL
  espClient.setInsecure();

  client.setServer(mqtt_server, mqtt_port);
  client.setCallback(callback);
}

// ======================================================
// LOOP
// ======================================================
void loop() {

  if (WiFi.status() != WL_CONNECTED) setup_wifi();

  if (!client.connected()) reconnect_mqtt();

  client.loop();

  if (millis() - lastPublishTime < PUBLISH_INTERVAL) return;

  lastPublishTime = millis();

  float temp = dht.readTemperature();
  float hum = dht.readHumidity();
  int motion = digitalRead(PIR_PIN);
  int soundLevel = readSoundLevel();
  float distance = readDistanceCM();

  StaticJsonDocument<256> doc;

  doc["temperature"] = isnan(temp) ? 0 : temp;
  doc["humidity"] = isnan(hum) ? 0 : hum;
  doc["soundLevel"] = soundLevel;
  doc["motion"] = motion;
  doc["distanceCm"] = distance;

  char buffer[256];
  serializeJson(doc, buffer);

  client.publish(sensor_topic, buffer);

  Serial.println("\n📤 Sent:");
  Serial.println(buffer);
}