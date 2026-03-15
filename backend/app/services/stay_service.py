from datetime import datetime
from app.database.mongodb import stays_collection, sensor_collection

current_stay_id = None
stay_start_time = None


def start_stay():

    global current_stay_id, stay_start_time

    stay_start_time = datetime.utcnow()

    # find last stay
    last_stay = stays_collection.find_one(
        {"stay_id": {"$regex": "^STAY"}},
        sort=[("stay_id", -1)]
    )

    if last_stay:
        last_number = int(last_stay["stay_id"].replace("STAY", ""))
        new_number = last_number + 1
    else:
        new_number = 1

    current_stay_id = f"STAY{new_number}"

    stays_collection.insert_one({
        "stay_id": current_stay_id,
        "start_time": stay_start_time,
        "end_time": None
    })

    return current_stay_id


def end_stay():

    global current_stay_id, stay_start_time

    if current_stay_id is None:
        return None

    end_time = datetime.utcnow()

    sensor_data = list(
        sensor_collection.find({"stay_id": current_stay_id})
    )

    duration = (end_time - stay_start_time).total_seconds() / 60

    if len(sensor_data) == 0:

        summary = {
            "duration_minutes": round(duration, 2),
            "avg_temperature": 0,
            "avg_sound": 0,
            "focus_score": 0,
            "distractions": 0
        }

    else:

        avg_temp = sum(d["temperature"] for d in sensor_data) / len(sensor_data)
        avg_sound = sum(d["sound"] for d in sensor_data) / len(sensor_data)

        distractions = len([d for d in sensor_data if d["sound"] > 70])

        focus_score = max(0, 100 - distractions)

        summary = {
            "duration_minutes": round(duration, 2),
            "avg_temperature": round(avg_temp, 2),
            "avg_sound": round(avg_sound, 2),
            "focus_score": focus_score,
            "distractions": distractions
        }

    stays_collection.update_one(
        {"stay_id": current_stay_id},
        {
            "$set": {
                "end_time": end_time,
                "summary": summary
            }
        }
    )

    current_stay_id = None
    stay_start_time = None

    return summary


def get_current_stay():

    stay = stays_collection.find_one({"end_time": None})

    if not stay:
        return None

    start_time = stay["start_time"]
    stay_id = stay["stay_id"]

    # If start_time is a float timestamp convert to datetime
    if isinstance(start_time, float):
        start_time = datetime.utcfromtimestamp(start_time)

    duration = (datetime.utcnow() - start_time).total_seconds() / 60

    return {
        "stay_id": stay_id,
        "duration_minutes": round(duration, 2)
    }
    

def get_active_stay_id():

    stay = stays_collection.find_one(
        {"end_time": None},
        {"_id": 0, "stay_id": 1}
    )

    if stay:
        return stay["stay_id"]

    return None


def get_live_summary():

    stay_id = get_active_stay_id()

    if stay_id is None:
        return None

    data = list(
        sensor_collection.find({"stay_id": stay_id})
    )

    if not data:
        return None

    avg_temp = sum(d["temperature"] for d in data) / len(data)
    avg_sound = sum(d["sound"] for d in data) / len(data)

    return {
        "stay_id": stay_id,
        "samples": len(data),
        "avg_temperature": round(avg_temp, 2),
        "avg_sound": round(avg_sound, 2)
    }


def get_past_stays():

    stays = list(
        stays_collection.find({"end_time": {"$ne": None}}, {"_id": 0})
    )

    return stays



NOISE_THRESHOLD = 55
WINDOW_SIZE = 5


def check_noise_alert(stay_id):

    data = list(
        sensor_collection
        .find({"stay_id": stay_id})
        .sort("timestamp", -1)
        .limit(WINDOW_SIZE)
    )

    if len(data) < WINDOW_SIZE:
        return False

    sounds = [record.get("sound", 0) for record in data]

    avg_noise = sum(sounds) / len(sounds)
    print("Recent sounds:", sounds)
    print("Average noise:", avg_noise)

    return avg_noise > NOISE_THRESHOLD