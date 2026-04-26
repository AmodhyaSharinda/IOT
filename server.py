import joblib, json, numpy as np
from flask import Flask, request, jsonify

app = Flask(__name__)

# ── Load models ─────────────────────────────
rf     = joblib.load("models/rf_classifier.pkl")
iso    = joblib.load("models/anomaly_detector.pkl")
km     = joblib.load("models/behaviour_clusters.pkl")
scaler = joblib.load("models/feature_scaler.pkl")

with open("models/cluster_names.json") as f:
    cluster_names = json.load(f)

FEATURES = ["temperature", "humidity", "soundLevel", "motion", "distanceCm"]
DIST_MEDIAN = 52.0

# ── FIX: preprocess function (VERY IMPORTANT) ──
def preprocess(data):
    dist = data.get("distanceCm", -1)
    if dist == -1 or dist is None:
        dist = DIST_MEDIAN

    x = np.array([[
        float(data.get("temperature", 0)),
        float(data.get("humidity", 0)),
        float(data.get("soundLevel", 0)),
        float(data.get("motion", 0)),
        float(dist)
    ]])

    return x

@app.route("/predict", methods=["POST"])
def predict():

    data = request.get_json()
    X = preprocess(data)

    # ── STEP 1: SCALE BEFORE ISO ──
    X_scaled = scaler.transform(X)

    # ── STEP 2: anomaly detection ──
    score = iso.decision_function(X_scaled)[0]
    is_anomaly = iso.predict(X_scaled)[0] == -1

    # 🔥 FIX: use threshold instead of strict -1
    if score < -0.25:
        return jsonify({
            "status": "ANOMALY",
            "quality": "UNKNOWN",
            "score": float(score)
        })

    # ── STEP 3: RF prediction ──
    quality = rf.predict(X)[0]
    probs = rf.predict_proba(X)[0]

    confidence = dict(zip(rf.classes_, probs.round(3).tolist()))

    # ── STEP 4: clustering ──
    cluster = str(km.predict(X_scaled)[0])
    behaviour = cluster_names.get(cluster, "Unknown behaviour")

    return jsonify({
        "status": "NORMAL",
        "quality": quality,
        "confidence": confidence,
        "behaviour": behaviour,
        "score": float(score)
    })

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)