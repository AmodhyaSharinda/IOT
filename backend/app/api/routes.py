from fastapi import APIRouter
from app.database.mongodb import sensor_collection
from app.services.stay_service import (
    start_stay,
    end_stay,
    get_current_stay,
    get_past_stays,
    get_live_summary,
    check_noise_alert,
    get_active_stay_id
)
from app.services.sensor_service import get_latest_sensor



router = APIRouter()


@router.post("/start-stay")
def start():
    stay_id = start_stay()
    return {"message": "Stay started", "stay_id": stay_id}


@router.post("/end-stay")
def end():

    summary = end_stay()

    if summary is None:
        return {"error": "No active stay"}

    return summary


@router.get("/current-stay")
def current():
    return get_current_stay()


@router.get("/stay-live-summary")
def live_summary():
    return get_live_summary()


@router.get("/past-stays")
def past():
    return get_past_stays()


@router.get("/sensor/latest")
def latest_sensor():
    return get_latest_sensor()


@router.get("/alerts/noise")
def noise_alert():

    stay_id = get_active_stay_id()

    if not stay_id:
        return {"alert": False}

    alert = check_noise_alert(stay_id)

    return {"alert": alert}