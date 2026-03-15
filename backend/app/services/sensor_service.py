from app.database.mongodb import sensor_collection
from app.services.stay_service import get_active_stay_id

def get_latest_sensor():

    stay_id = get_active_stay_id()

    if not stay_id:
        return None

    data = sensor_collection.find_one(
        {"stay_id": stay_id},
        sort=[("timestamp", -1)]
    )

    if not data:
        return None

    return {
        "temperature": data.get("temperature"),
        "humidity": data.get("humidity"),
        "sound": data.get("sound"),
        "distance": data.get("distance")
    }