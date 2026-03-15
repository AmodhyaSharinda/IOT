import json
import random
import time
import os
from dotenv import load_dotenv
import paho.mqtt.client as mqtt

load_dotenv()

MQTT_BROKER = os.getenv("MQTT_BROKER")
MQTT_PORT = int(os.getenv("MQTT_PORT"))

client = mqtt.Client()
client.connect(MQTT_BROKER, MQTT_PORT)

while True:

    data = {
        "temperature": round(random.uniform(24, 32), 2),
        "humidity": round(random.uniform(40, 80), 2),
        "motion": random.choice([0, 1]),
        "sound": random.randint(20, 90),
        "distance": random.randint(20, 120),
        "timestamp": time.time()
    }

    client.publish("smartdesk/sensors", json.dumps(data))

    print(data)

    time.sleep(2)