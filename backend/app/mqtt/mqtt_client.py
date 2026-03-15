import json
import paho.mqtt.client as mqtt
from datetime import datetime

from app.database.mongodb import sensor_collection
from app.services.stay_service import get_active_stay_id

BROKER = "localhost"
TOPIC = "smartdesk/sensors"


def on_message(client, userdata, msg):

    payload = json.loads(msg.payload.decode())

    data = {
        "timestamp": datetime.utcnow().timestamp(),
        "temperature": payload["temperature"],
        "humidity": payload["humidity"],
        "motion": payload["motion"],
        "sound": payload["sound"],
        "distance": payload["distance"],
        "stay_id": get_active_stay_id()
    }

    sensor_collection.insert_one(data)

    print("Sensor Data Saved:", data)


client = mqtt.Client()

client.on_message = on_message

client.connect(BROKER)

client.subscribe(TOPIC)

print("MQTT Client Connected")

client.loop_forever()