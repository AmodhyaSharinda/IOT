import os
import json
import joblib
import numpy as np
from datetime import datetime, timedelta, timezone
from collections import defaultdict

from flask import Flask, jsonify, request
from flask_cors import CORS
from pymongo import MongoClient, DESCENDING

app = Flask(__name__)
CORS(app)

MONGO_URI = os.getenv(
    "MONGO_URI",
    "mongodb+srv://sharinda72_db_user:amodhya@cluster0.8uesszc.mongodb.net/"
)

mongo = MongoClient(MONGO_URI)
db = mongo["study_monitor"]
sensor_collection = db["Sensor_Readings_Table"]
posture_collection = db["Posture_Readings"]

rf = joblib.load("models/rf_classifier.pkl")
iso = joblib.load("models/anomaly_detector.pkl")
km = joblib.load("models/behaviour_clusters.pkl")
scaler = joblib.load("models/feature_scaler.pkl")

with open("models/cluster_names.json", "r", encoding="utf-8") as f:
    cluster_names = json.load(f)

DIST_MEDIAN = 52.0


def preprocess(data):
    dist = data.get("distanceCm", DIST_MEDIAN)
    if dist in (-1, None):
        dist = DIST_MEDIAN

    return np.array([[
        float(data.get("temperature", 0)),
        float(data.get("humidity", 0)),
        float(data.get("soundLevel", 0)),
        float(data.get("motion", 0)),
        float(dist),
    ]])


def to_float(value, default=0.0):
    try:
        return float(value)
    except Exception:
        return default


def to_int(value, default=0):
    try:
        return int(value)
    except Exception:
        return default


def dt_to_iso(v):
    if isinstance(v, datetime):
        return v.replace(tzinfo=timezone.utc).isoformat()
    return v


def normalize_quality(doc):
    q = doc.get("overallQuality") or doc.get("quality") or "UNKNOWN"
    app.run(host="0.0.0.0", port=5000, debug=True)