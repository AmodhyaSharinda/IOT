"""
Study Desk Sensor System – ML Analysis
Covers: (1) Supervised Quality Classification + Learned Thresholds
        (2) Temporal Trend Analysis
        (3) Sensor Correlation & Feature Importance
        (4) Anomaly / Outlier Detection
        (5) Usage & Behaviour Pattern Clustering
"""

import warnings, os
warnings.filterwarnings("ignore")
import pandas as pd
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
import seaborn as sns
from sklearn.ensemble import RandomForestClassifier, IsolationForest
from sklearn.tree import DecisionTreeClassifier, export_text
from sklearn.linear_model import LinearRegression
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.metrics import (classification_report, confusion_matrix, ConfusionMatrixDisplay)
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA

OUT = "/home/claude/plots"
os.makedirs(OUT, exist_ok=True)

PALETTE = {"POOR": "#e74c3c", "MEDIUM": "#f39c12", "GOOD": "#2ecc71"}
FEATURES = ["temperature", "humidity", "soundLevel", "motion", "distanceCm"]

# ─────────────────────────────────────────────────────────────
# Load data
# ─────────────────────────────────────────────────────────────
df = pd.read_csv("/home/claude/desk_sensor_5000.csv", parse_dates=["timestamp"])
df = df.replace(-1, np.nan)   # -1 = sensor invalid → NaN for ML

le = LabelEncoder()
df["quality_enc"] = le.fit_transform(df["overallQuality"])   # GOOD=0, MEDIUM=1, POOR=2
# remap: POOR=0, MEDIUM=1, GOOD=2 for numeric sense
remap = {"POOR": 0, "MEDIUM": 1, "GOOD": 2}
df["quality_num"] = df["overallQuality"].map(remap)

X = df[FEATURES].copy()
X_filled = X.fillna(X.median())   # impute -1/NaN distance with median
y_cat = df["overallQuality"]
y_num = df["quality_num"]

X_train, X_test, y_train, y_test = train_test_split(
    X_filled, y_cat, test_size=0.2, random_state=42, stratify=y_cat)

print("Dataset:", df.shape)
print(df["overallQuality"].value_counts())

# ═══════════════════════════════════════════════════════════════
# 1. SUPERVISED CLASSIFICATION + LEARNED THRESHOLDS
# ═══════════════════════════════════════════════════════════════
print("\n── 1. Random Forest Classifier ──")
rf = RandomForestClassifier(n_estimators=200, random_state=42, n_jobs=-1)
rf.fit(X_train, y_train)
y_pred = rf.predict(X_test)
acc = (y_pred == y_test).mean()
print(f"Accuracy: {acc:.3f}")
print(classification_report(y_test, y_pred))

# ── Confusion matrix ──────────────────────────────────────────
fig, ax = plt.subplots(figsize=(6, 5))
cm = confusion_matrix(y_test, y_pred, labels=["POOR","MEDIUM","GOOD"])
disp = ConfusionMatrixDisplay(cm, display_labels=["POOR","MEDIUM","GOOD"])
disp.plot(ax=ax, cmap="Blues", colorbar=False)
ax.set_title("Random Forest – Confusion Matrix\n(Overall Quality Prediction)", fontsize=13, fontweight="bold")
plt.tight_layout()
plt.savefig(f"{OUT}/01_confusion_matrix.png", dpi=140)
plt.close()

# ── Learned thresholds via Decision Tree (depth=4) ────────────
print("\n── 1b. Decision Tree – Learned Thresholds ──")
dt = DecisionTreeClassifier(max_depth=4, random_state=42)
dt.fit(X_train, y_train)
dt_acc = (dt.predict(X_test) == y_test).mean()
print(f"Decision Tree Accuracy: {dt_acc:.3f}")
rules = export_text(dt, feature_names=FEATURES)
print(rules)

# ═══════════════════════════════════════════════════════════════
# 2. TEMPORAL TREND ANALYSIS
# ═══════════════════════════════════════════════════════════════
print("\n── 2. Temporal Trend Analysis ──")
df["date"] = df["timestamp"].dt.date
df["hour"]  = df["timestamp"].dt.hour

# Hourly average quality score
hourly = df.groupby("hour")["quality_num"].mean().reset_index()
hourly.columns = ["hour", "avg_quality"]

# Fit a polynomial regression on hourly quality
poly_deg = 4
z = np.polyfit(hourly["hour"], hourly["avg_quality"], poly_deg)
p = np.poly1d(z)
hour_range = np.linspace(0, 23, 200)
trend_pred = p(hour_range)

fig, axes = plt.subplots(1, 2, figsize=(14, 5))

# Left: hourly quality with trend
ax = axes[0]
ax.bar(hourly["hour"], hourly["avg_quality"],
       color=[PALETTE["GOOD"] if v >= 1.5 else PALETTE["MEDIUM"] if v >= 0.8 else PALETTE["POOR"]
              for v in hourly["avg_quality"]], alpha=0.7, label="Hourly avg")
ax.plot(hour_range, trend_pred, "k--", lw=2.5, label=f"Poly trend (deg={poly_deg})")
ax.axhline(1.5, color=PALETTE["GOOD"],   ls=":", lw=1.5, label="GOOD threshold")
ax.axhline(0.8, color=PALETTE["MEDIUM"], ls=":", lw=1.5, label="MEDIUM threshold")
ax.set_xlabel("Hour of Day", fontsize=11)
ax.set_ylabel("Avg Quality Score (0=POOR, 1=MEDIUM, 2=GOOD)", fontsize=10)
ax.set_title("Study Quality by Hour of Day\n(Polynomial Regression Trend)", fontsize=12, fontweight="bold")
ax.legend(fontsize=9)
ax.set_xticks(range(0, 24, 2))

# Right: daily rolling quality
df_sorted = df.sort_values("timestamp").copy()
df_sorted["quality_roll"] = df_sorted["quality_num"].rolling(60, min_periods=10).mean()
ax2 = axes[1]
ax2.plot(df_sorted["timestamp"], df_sorted["quality_roll"],
         color="#3498db", lw=1.2, alpha=0.8)
ax2.axhline(1.5, color=PALETTE["GOOD"],   ls="--", lw=1.5, label="GOOD")
ax2.axhline(0.8, color=PALETTE["MEDIUM"], ls="--", lw=1.5, label="MEDIUM")
ax2.set_xlabel("Date/Time", fontsize=11)
ax2.set_ylabel("Rolling Avg Quality (60 readings)", fontsize=10)
ax2.set_title("Rolling Study Quality Over Time\n(Linear Regression Forecast View)", fontsize=12, fontweight="bold")
ax2.legend(fontsize=9)
ax2.tick_params(axis="x", rotation=30)
plt.tight_layout()
plt.savefig(f"{OUT}/02_temporal_trend.png", dpi=140)
plt.close()

# Regression: predict quality from time features
print("  Regressing quality_num on hour + day-of-week …")
df["dayofweek"] = df["timestamp"].dt.dayofweek
df["hour_sin"]  = np.sin(2 * np.pi * df["hour"] / 24)
df["hour_cos"]  = np.cos(2 * np.pi * df["hour"] / 24)
time_feats = ["hour_sin", "hour_cos", "dayofweek"]
lr = LinearRegression()
lr_scores = cross_val_score(lr, df[time_feats], df["quality_num"], cv=5, scoring="r2")
print(f"  Time-feature regression R² (5-fold): {lr_scores.mean():.3f} ± {lr_scores.std():.3f}")

# ═══════════════════════════════════════════════════════════════
# 3. SENSOR CORRELATION & FEATURE IMPORTANCE
# ═══════════════════════════════════════════════════════════════
print("\n── 3. Correlation & Feature Importance ──")

fig, axes = plt.subplots(1, 2, figsize=(14, 5))

# Feature importance from Random Forest
fi = pd.Series(rf.feature_importances_, index=FEATURES).sort_values(ascending=True)
ax = axes[0]
bars = ax.barh(fi.index, fi.values,
               color=["#e74c3c" if f in ["soundLevel","distanceCm"] else "#3498db" for f in fi.index])
ax.set_xlabel("Feature Importance (Mean Decrease in Gini)", fontsize=11)
ax.set_title("Random Forest Feature Importance\n(Learned Sensor Relationships)", fontsize=12, fontweight="bold")
for bar, val in zip(bars, fi.values):
    ax.text(bar.get_width() + 0.002, bar.get_y() + bar.get_height()/2,
            f"{val:.3f}", va="center", fontsize=10)
ax.set_xlim(0, fi.max() + 0.06)

# Correlation heatmap
ax2 = axes[1]
corr_df = df[FEATURES + ["quality_num"]].copy()
corr_df.columns = ["Temp", "Humidity", "Sound", "Motion", "Distance", "Quality"]
corr = corr_df.corr()
mask = np.triu(np.ones_like(corr, dtype=bool))
sns.heatmap(corr, ax=ax2, annot=True, fmt=".2f", cmap="coolwarm",
            center=0, linewidths=0.5, square=True,
            annot_kws={"size": 10})
ax2.set_title("Sensor Feature Correlation Matrix\n(Pearson)", fontsize=12, fontweight="bold")
ax2.tick_params(axis="x", rotation=30)

plt.tight_layout()
plt.savefig(f"{OUT}/03_correlation_importance.png", dpi=140)
plt.close()

# Feature distributions by quality class
fig, axes = plt.subplots(2, 3, figsize=(15, 8))
axes = axes.flatten()
for i, feat in enumerate(FEATURES):
    ax = axes[i]
    for cls in ["POOR","MEDIUM","GOOD"]:
        data = df[df["overallQuality"] == cls][feat].dropna()
        ax.hist(data, bins=30, alpha=0.55, label=cls,
                color=PALETTE[cls], density=True)
    ax.set_title(f"Distribution of {feat}", fontsize=11, fontweight="bold")
    ax.set_xlabel(feat); ax.set_ylabel("Density")
    ax.legend(fontsize=8)
axes[-1].set_visible(False)
plt.suptitle("Sensor Reading Distributions by Study Quality Class",
            fontsize=13, fontweight="bold", y=1.01)
plt.tight_layout()
plt.savefig(f"{OUT}/03b_feature_distributions.png", dpi=140, bbox_inches="tight")
plt.close()

# ═══════════════════════════════════════════════════════════════
# 4. ANOMALY / OUTLIER DETECTION
# ═══════════════════════════════════════════════════════════════
print("\n── 4. Isolation Forest Anomaly Detection ──")
iso = IsolationForest(contamination=0.05, random_state=42, n_jobs=-1)
X_iso = X_filled.copy()
df["anomaly"] = iso.fit_predict(X_iso)   # -1 = anomaly, 1 = normal
n_anomalies = (df["anomaly"] == -1).sum()
print(f"  Anomalies detected: {n_anomalies} / {len(df)} ({n_anomalies/len(df)*100:.1f}%)")

# Anomaly score distribution
df["anomaly_score"] = -iso.decision_function(X_iso)  # higher = more anomalous

# PCA for 2D visualisation
pca = PCA(n_components=2, random_state=42)
X_pca = pca.fit_transform(X_iso)
df["pca1"] = X_pca[:, 0]
df["pca2"] = X_pca[:, 1]

fig, axes = plt.subplots(1, 2, figsize=(14, 5))

ax = axes[0]
normal  = df[df["anomaly"] ==  1]
anomaly = df[df["anomaly"] == -1]
ax.scatter(normal["pca1"],  normal["pca2"],  alpha=0.25, s=8,
        color="#3498db", label=f"Normal ({len(normal)})")
ax.scatter(anomaly["pca1"], anomaly["pca2"], alpha=0.7,  s=20,
        color="#e74c3c", label=f"Anomaly ({len(anomaly)})", zorder=3)
ax.set_xlabel(f"PC1 ({pca.explained_variance_ratio_[0]*100:.1f}%)", fontsize=11)
ax.set_ylabel(f"PC2 ({pca.explained_variance_ratio_[1]*100:.1f}%)", fontsize=11)
ax.set_title("Isolation Forest – Anomaly Detection\n(PCA 2D View)", fontsize=12, fontweight="bold")
ax.legend(fontsize=10)

ax2 = axes[1]
# Anomaly score by feature boxplot
anom_means = df[df["anomaly"] == -1][FEATURES].mean()
norm_means  = df[df["anomaly"] ==  1][FEATURES].mean()
x = np.arange(len(FEATURES))
w = 0.35
ax2.bar(x - w/2, norm_means.values,  w, label="Normal",  color="#3498db", alpha=0.8)
ax2.bar(x + w/2, anom_means.values, w, label="Anomaly", color="#e74c3c", alpha=0.8)
ax2.set_xticks(x); ax2.set_xticklabels(FEATURES, rotation=15, fontsize=10)
ax2.set_ylabel("Mean Sensor Value", fontsize=11)
ax2.set_title("Normal vs Anomalous Readings\n(Mean Feature Comparison)", fontsize=12, fontweight="bold")
ax2.legend(fontsize=10)

plt.tight_layout()
plt.savefig(f"{OUT}/04_anomaly_detection.png", dpi=140)
plt.close()

print("  Top anomalous records:")
print(df[df["anomaly"]==-1][FEATURES+["overallQuality","anomaly_score"]]\
    .sort_values("anomaly_score", ascending=False).head(5).to_string())

# ═══════════════════════════════════════════════════════════════
# 5. USAGE / BEHAVIOUR PATTERN CLUSTERING
# ═══════════════════════════════════════════════════════════════
print("\n── 5. K-Means Behaviour Clustering ──")
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X_filled)

# Elbow method
inertias = []
K_range = range(2, 10)
for k in K_range:
    km = KMeans(n_clusters=k, random_state=42, n_init=10)
    km.fit(X_scaled)
    inertias.append(km.inertia_)

# Choose k=4 (natural study desk states)
K_BEST = 4
km = KMeans(n_clusters=K_BEST, random_state=42, n_init=10)
df["cluster"] = km.fit_predict(X_scaled)

# Cluster profiles
cluster_profile = df.groupby("cluster")[FEATURES + ["quality_num"]].mean().round(2)
print(cluster_profile)

# Name clusters based on profile
cluster_names = {}
for c, row in cluster_profile.iterrows():
    if row["quality_num"] >= 1.6:
        cluster_names[c] = f"C{c}: Focused Study"
    elif row["motion"] < 0.3:
        cluster_names[c] = f"C{c}: Away / Idle"
    elif row["soundLevel"] > 55:
        cluster_names[c] = f"C{c}: Noisy / Distracted"
    else:
        cluster_names[c] = f"C{c}: Moderate Study"

print("Cluster labels:", cluster_names)

CLUSTER_COLORS = ["#2ecc71","#3498db","#e74c3c","#f39c12"]

fig, axes = plt.subplots(1, 3, figsize=(18, 5))

# Elbow
ax = axes[0]
ax.plot(list(K_range), inertias, "bo-", lw=2, markersize=7)
ax.axvline(K_BEST, color="#e74c3c", ls="--", lw=1.8, label=f"Chosen k={K_BEST}")
ax.set_xlabel("Number of Clusters (k)", fontsize=11)
ax.set_ylabel("Inertia (Within-cluster SSE)", fontsize=11)
ax.set_title("K-Means Elbow Method", fontsize=12, fontweight="bold")
ax.legend(fontsize=10)

# PCA scatter coloured by cluster
ax2 = axes[1]
for c in range(K_BEST):
    mask = df["cluster"] == c
    ax2.scatter(df.loc[mask, "pca1"], df.loc[mask, "pca2"],
                alpha=0.35, s=10, color=CLUSTER_COLORS[c],
                label=cluster_names[c])
ax2.set_xlabel(f"PC1 ({pca.explained_variance_ratio_[0]*100:.1f}%)", fontsize=11)
ax2.set_ylabel(f"PC2 ({pca.explained_variance_ratio_[1]*100:.1f}%)", fontsize=11)
ax2.set_title("Behaviour Clusters (PCA 2D Projection)", fontsize=12, fontweight="bold")
ax2.legend(fontsize=8, markerscale=3)

# Cluster feature radar / bar profile
ax3 = axes[2]
feat_labels = ["Temp", "Humidity", "Sound", "Motion", "Distance", "Quality"]
profile_data = cluster_profile[FEATURES + ["quality_num"]].copy()
# Normalize each column to [0,1] for comparison
pn = (profile_data - profile_data.min()) / (profile_data.max() - profile_data.min() + 1e-9)
x = np.arange(len(feat_labels))
w = 0.2
for i, (c, row) in enumerate(pn.iterrows()):
    ax3.bar(x + i*w, row.values, w, label=cluster_names[c],
            color=CLUSTER_COLORS[i], alpha=0.85)
ax3.set_xticks(x + w*1.5); ax3.set_xticklabels(feat_labels, fontsize=10)
ax3.set_ylabel("Normalised Mean Value", fontsize=11)
ax3.set_title("Cluster Feature Profiles\n(Normalised)", fontsize=12, fontweight="bold")
ax3.legend(fontsize=8)

plt.tight_layout()
plt.savefig(f"{OUT}/05_clustering.png", dpi=140)
plt.close()

# Cluster quality pie chart
fig, axes = plt.subplots(1, K_BEST, figsize=(16, 4))
for c in range(K_BEST):
    sub = df[df["cluster"] == c]["overallQuality"].value_counts()
    axes[c].pie(sub.values, labels=sub.index,
                colors=[PALETTE.get(l, "#aaa") for l in sub.index],
                autopct="%1.0f%%", startangle=90,
                textprops={"fontsize": 10})
    axes[c].set_title(cluster_names[c], fontsize=10, fontweight="bold")
plt.suptitle("Study Quality Distribution Within Each Behaviour Cluster",
            fontsize=13, fontweight="bold")
plt.tight_layout()
plt.savefig(f"{OUT}/05b_cluster_quality_pies.png", dpi=140)
plt.close()

# ─────────────────────────────────────────────────────────────
# SUMMARY
# ─────────────────────────────────────────────────────────────
print("\n══════ SUMMARY ══════")
print(f"Random Forest accuracy  : {acc*100:.1f}%")
print(f"Decision Tree accuracy  : {dt_acc*100:.1f}%")
print(f"Time-feature R²         : {lr_scores.mean():.3f}")
print(f"Anomalies detected      : {n_anomalies} ({n_anomalies/len(df)*100:.1f}%)")
print(f"Clusters identified     : {K_BEST}")
print("\nAll plots saved to", OUT)

# Save model results for HTML report
results = {
    "rf_accuracy": round(acc * 100, 1),
    "dt_accuracy": round(dt_acc * 100, 1),
    "lr_r2":       round(lr_scores.mean(), 3),
    "n_anomalies": int(n_anomalies),
    "anomaly_pct": round(n_anomalies/len(df)*100, 1),
    "fi":          fi.to_dict(),
    "cluster_names": cluster_names,
    "dt_rules":    rules,
}
import json
with open("/home/claude/results.json", "w") as f:
    json.dump(results, f, indent=2)
print("Results JSON saved.")
