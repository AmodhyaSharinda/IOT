"""
analysis_5_clustering.py
─────────────────────────
Usage & Behaviour Pattern Clustering

What it does:
  • Scales all 5 sensor features to the same range (StandardScaler)
    so distance values don't dominate over motion (0/1) in clustering
  • Uses the Elbow method to find the best number of clusters (k=4)
  • Trains K-Means to group readings into 4 natural behaviour patterns:
    Focused Study / Moderate Study / Noisy+Distracted / Away+Idle
  • Plots the elbow curve, a PCA 2D scatter by cluster, and
    pie charts showing quality distribution within each cluster

Saves:
  • models/behaviour_clusters.pkl    – K-Means model
  • models/feature_scaler.pkl        – StandardScaler (must use at inference)
  • models/cluster_names.json        – cluster index → behaviour label map
  • plots/05_clustering.png          – elbow + PCA scatter + profiles
  • plots/05b_cluster_quality_pies.png – per-cluster quality breakdown

Run:
  python analysis_5_clustering.py
"""

import warnings
warnings.filterwarnings("ignore")

import os
import json
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import joblib

from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA

from data_loader import load_data, ensure_plots_dir, FEATURES, PALETTE

# ── Output directories ────────────────────────────────────────────────────────
PLOT_DIR  = ensure_plots_dir()
MODEL_DIR = "../models"
os.makedirs(MODEL_DIR, exist_ok=True)

CLUSTER_COLORS = ["#2ecc71", "#3498db", "#e74c3c", "#f39c12"]

# ── Load data ─────────────────────────────────────────────────────────────────
df, X_filled, X_train, X_test, y_train, y_test = load_data()

# ══════════════════════════════════════════════════════════════════════════════
# SCALE FEATURES
# K-Means uses Euclidean distance, so large-range features (distanceCm)
# would dominate small-range ones (motion: 0 or 1) without scaling.
# StandardScaler → each feature: mean=0, std=1
# ══════════════════════════════════════════════════════════════════════════════
print("── Scaling features ──")

scaler   = StandardScaler()
X_scaled = scaler.fit_transform(X_filled)

joblib.dump(scaler, os.path.join(MODEL_DIR, "feature_scaler.pkl"))
print(f"Scaler saved → {MODEL_DIR}/feature_scaler.pkl")

# ══════════════════════════════════════════════════════════════════════════════
# ELBOW METHOD – find best k
# Train K-Means for k=2..9, record inertia (within-cluster sum of squares).
# The "elbow" where the drop slows is the best k.
# ══════════════════════════════════════════════════════════════════════════════
print("\n── Elbow method (k = 2 … 9) ──")

inertias = []
K_RANGE  = range(2, 10)

for k in K_RANGE:
    km = KMeans(n_clusters=k, random_state=42, n_init=10)
    km.fit(X_scaled)
    inertias.append(km.inertia_)
    print(f"  k={k}  inertia={km.inertia_:.1f}")

# ══════════════════════════════════════════════════════════════════════════════
# TRAIN FINAL MODEL (k=4)
# ══════════════════════════════════════════════════════════════════════════════
K_BEST = 4
print(f"\n── Training K-Means with k={K_BEST} ──")

km = KMeans(n_clusters=K_BEST, random_state=42, n_init=10)
df["cluster"] = km.fit_predict(X_scaled)

joblib.dump(km, os.path.join(MODEL_DIR, "behaviour_clusters.pkl"))
print(f"K-Means saved → {MODEL_DIR}/behaviour_clusters.pkl")

# ══════════════════════════════════════════════════════════════════════════════
# CLUSTER PROFILES – mean sensor values per cluster
# ══════════════════════════════════════════════════════════════════════════════
cluster_profile = (
    df.groupby("cluster")[FEATURES + ["quality_num"]]
    .mean()
    .round(2)
)
print("\nCluster profiles (mean values):")
print(cluster_profile.to_string())

# Auto-name clusters based on their profile characteristics
cluster_names = {}
for c, row in cluster_profile.iterrows():
    if row["quality_num"] >= 1.6:
        cluster_names[c] = f"C{c}: Focused study"
    elif row["motion"] < 0.3:
        cluster_names[c] = f"C{c}: Away / Idle"
    elif row["soundLevel"] > 55:
        cluster_names[c] = f"C{c}: Noisy / Distracted"
    else:
        cluster_names[c] = f"C{c}: Moderate study"

print("\nCluster labels:")
for k, v in cluster_names.items():
    print(f"  {k} → {v}")

# Save cluster name map (convert int keys to str for JSON)
cluster_names_str = {str(k): v for k, v in cluster_names.items()}
with open(os.path.join(MODEL_DIR, "cluster_names.json"), "w") as f:
    json.dump(cluster_names_str, f, indent=2)
print(f"Names saved → {MODEL_DIR}/cluster_names.json")

# ══════════════════════════════════════════════════════════════════════════════
# PCA 2D – for cluster visualisation
# ══════════════════════════════════════════════════════════════════════════════
pca   = PCA(n_components=2, random_state=42)
X_pca = pca.fit_transform(X_filled)
df["pca1"] = X_pca[:, 0]
df["pca2"] = X_pca[:, 1]
var1, var2 = pca.explained_variance_ratio_ * 100

# ══════════════════════════════════════════════════════════════════════════════
# PLOT 1 – Elbow + PCA scatter + normalised profiles
# ══════════════════════════════════════════════════════════════════════════════
fig, axes = plt.subplots(1, 3, figsize=(18, 5))

# ── Elbow curve ───────────────────────────────────────────────────────────────
ax = axes[0]
ax.plot(list(K_RANGE), inertias, "bo-", lw=2, markersize=7)
ax.axvline(K_BEST, color="#e74c3c", ls="--", lw=1.8, label=f"Chosen k={K_BEST}")
ax.set_xlabel("Number of clusters (k)", fontsize=11)
ax.set_ylabel("Inertia (within-cluster SSE)", fontsize=11)
ax.set_title("K-Means elbow method", fontsize=12, fontweight="bold")
ax.legend(fontsize=10)

# ── PCA scatter coloured by cluster ───────────────────────────────────────────
ax2 = axes[1]
for c in range(K_BEST):
    mask = df["cluster"] == c
    ax2.scatter(df.loc[mask, "pca1"], df.loc[mask, "pca2"],
                alpha=0.35, s=10, color=CLUSTER_COLORS[c],
                label=cluster_names[c])
ax2.set_xlabel(f"PC1 ({var1:.1f}%)", fontsize=11)
ax2.set_ylabel(f"PC2 ({var2:.1f}%)", fontsize=11)
ax2.set_title("Behaviour clusters (PCA 2D projection)",
            fontsize=12, fontweight="bold")
ax2.legend(fontsize=8, markerscale=3)

# ── Normalised feature profiles per cluster ───────────────────────────────────
ax3 = axes[2]
feat_labels  = ["Temp", "Humidity", "Sound", "Motion", "Distance", "Quality"]
profile_data = cluster_profile[FEATURES + ["quality_num"]].copy()
pn = (profile_data - profile_data.min()) / (profile_data.max() - profile_data.min() + 1e-9)

x = np.arange(len(feat_labels))
w = 0.2
for i, (c, row) in enumerate(pn.iterrows()):
    ax3.bar(x + i * w, row.values, w,
            label=cluster_names[c], color=CLUSTER_COLORS[i], alpha=0.85)
ax3.set_xticks(x + w * 1.5)
ax3.set_xticklabels(feat_labels, fontsize=10)
ax3.set_ylabel("Normalised mean value", fontsize=11)
ax3.set_title("Cluster feature profiles (normalised)",
            fontsize=12, fontweight="bold")
ax3.legend(fontsize=8)

plt.tight_layout()
out1 = os.path.join(PLOT_DIR, "05_clustering.png")
plt.savefig(out1, dpi=140)
plt.close()
print(f"\nPlot saved → {out1}")

# ══════════════════════════════════════════════════════════════════════════════
# PLOT 2 – Quality pie charts per cluster
# ══════════════════════════════════════════════════════════════════════════════
fig, axes = plt.subplots(1, K_BEST, figsize=(16, 4))

for c in range(K_BEST):
    sub = df[df["cluster"] == c]["overallQuality"].value_counts()
    axes[c].pie(
        sub.values,
        labels=sub.index,
        colors=[PALETTE.get(l, "#aaa") for l in sub.index],
        autopct="%1.0f%%",
        startangle=90,
        textprops={"fontsize": 10}
    )
    axes[c].set_title(cluster_names[c], fontsize=10, fontweight="bold")

plt.suptitle("Study quality distribution within each behaviour cluster",
            fontsize=13, fontweight="bold")
plt.tight_layout()
out2 = os.path.join(PLOT_DIR, "05b_cluster_quality_pies.png")
plt.savefig(out2, dpi=140)
plt.close()
print(f"Plot saved → {out2}")

# ── Quick inference example ───────────────────────────────────────────────────
print("\n── Example: classify a live reading into a behaviour cluster ──")
sample_raw    = np.array([[24.5, 55.0, 35, 1, 42.0]])
sample_scaled = scaler.transform(sample_raw)
cluster_id    = km.predict(sample_scaled)[0]
label         = cluster_names_str[str(cluster_id)]

print(f"Input   : temp=24.5°C  hum=55%  sound=35dB  motion=1  dist=42cm")
print(f"Cluster : {cluster_id} → {label}")
