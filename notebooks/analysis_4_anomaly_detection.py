"""
Stable Anomaly Detection for IoT Study Desk (Sri Lanka Optimized)

✔ Fixes over-detection
✔ Adds rule-based safety layer
✔ Uses ML only for edge cases
✔ Handles real-world noise properly
"""

import warnings
warnings.filterwarnings("ignore")

import os
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import joblib

from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA

from data_loader import load_data, ensure_plots_dir, FEATURES

# ─────────────────────────────────────────────
# PATHS
# ─────────────────────────────────────────────
PLOT_DIR = ensure_plots_dir()
MODEL_DIR = "../models"
os.makedirs(MODEL_DIR, exist_ok=True)

# ─────────────────────────────────────────────
# LOAD DATA
# ─────────────────────────────────────────────
df, X_filled, _, _, _, _ = load_data()

print("[INFO] Loaded:", len(df), "records")

# ─────────────────────────────────────────────
# CLEAN DATA
# ─────────────────────────────────────────────
df["distanceCm"] = df["distanceCm"].replace(-1, np.nan)
df["distanceCm"] = df["distanceCm"].fillna(df["distanceCm"].median())

# ─────────────────────────────────────────────
# TRAIN ONLY ON STABLE BEHAVIOR (IMPORTANT FIX)
# ─────────────────────────────────────────────
df_normal = df[df["overallQuality"].isin(["GOOD", "MEDIUM"])].copy()

print("[INFO] Training samples:", len(df_normal))

X_train = df_normal[FEATURES]

# ─────────────────────────────────────────────
# SCALING
# ─────────────────────────────────────────────
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X_train)

joblib.dump(scaler, os.path.join(MODEL_DIR, "anomaly_scaler.pkl"))

# ─────────────────────────────────────────────
# ISOLATION FOREST (STABLE CONFIG)
# ─────────────────────────────────────────────
iso = IsolationForest(
    contamination=0.03,   # realistic anomaly rate
    n_estimators=300,
    max_samples=0.9,
    random_state=42,
    n_jobs=-1
)

iso.fit(X_scaled)

# apply to full dataset
X_all = scaler.transform(df[FEATURES])

df["anomaly_raw"] = iso.predict(X_all)
df["anomaly_score"] = -iso.decision_function(X_all)

# ─────────────────────────────────────────────
# 🔥 RULE-BASED SAFETY LAYER (IMPORTANT FIX)
# ─────────────────────────────────────────────
def rule_filter(temp, hum, sound, motion, dist):
    """
    Prevents false anomalies for Sri Lankan real conditions
    """
    if motion == 1 and 28 <= temp <= 36 and 60 <= hum <= 90:
        return "NORMAL"
    return "ML"

status_list = []

for i, row in df.iterrows():

    rule = rule_filter(
        row["temperature"],
        row["humidity"],
        row["soundLevel"],
        row["motion"],
        row["distanceCm"]
    )

    if rule == "NORMAL":
        status_list.append(1)   # force normal
    else:
        status_list.append(row["anomaly_raw"])

df["final_anomaly"] = status_list

# ─────────────────────────────────────────────
# SAVE MODELS
# ─────────────────────────────────────────────
joblib.dump(iso, os.path.join(MODEL_DIR, "anomaly_detector.pkl"))

# ─────────────────────────────────────────────
# STATS
# ─────────────────────────────────────────────
n_anom = (df["final_anomaly"] == -1).sum()

print("\n── RESULTS ──")
print("Total:", len(df))
print("Anomalies:", n_anom, f"({n_anom/len(df)*100:.2f}%)")

# ─────────────────────────────────────────────
# PCA
# ─────────────────────────────────────────────
pca = PCA(n_components=2, random_state=42)
X_pca = pca.fit_transform(X_all)

df["pca1"] = X_pca[:, 0]
df["pca2"] = X_pca[:, 1]

joblib.dump(pca, os.path.join(MODEL_DIR, "pca_2d.pkl"))

# ─────────────────────────────────────────────
# PLOTS
# ─────────────────────────────────────────────
fig, axes = plt.subplots(1, 2, figsize=(14, 5))

normal = df[df["final_anomaly"] == 1]
anomaly = df[df["final_anomaly"] == -1]

# PCA plot
ax = axes[0]
ax.scatter(normal["pca1"], normal["pca2"], s=8, alpha=0.3, label="Normal")
ax.scatter(anomaly["pca1"], anomaly["pca2"], s=25, color="red", label="Anomaly")
ax.set_title("Final Anomaly Detection (Hybrid Model)")
ax.legend()

# feature comparison
ax2 = axes[1]
norm_means = normal[FEATURES].mean()
anom_means = anomaly[FEATURES].mean()

x = np.arange(len(FEATURES))
w = 0.35

ax2.bar(x - w/2, norm_means, w, label="Normal")
ax2.bar(x + w/2, anom_means, w, label="Anomaly")
ax2.set_xticks(x)
ax2.set_xticklabels(FEATURES, rotation=20)
ax2.set_title("Feature Comparison")
ax2.legend()

plt.tight_layout()
plt.savefig(os.path.join(PLOT_DIR, "04_anomaly_detection.png"))
plt.close()

print("\n✔ Model + plots saved")

# ─────────────────────────────────────────────
# TEST SAMPLE (YOUR CASE)
# ─────────────────────────────────────────────
print("\n── TEST ──")

sample = np.array([[32.4, 72.5, 73, 1, 47]])

rule = rule_filter(*sample[0])

if rule == "NORMAL":
    result = "NORMAL (RULE)"
else:
    scaled = scaler.transform(sample)
    result = "ANOMALY" if iso.predict(scaled)[0] == -1 else "NORMAL (ML)"

print("Result:", result)