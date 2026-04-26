"""
analysis_3_correlation.py
──────────────────────────
Sensor Correlation & Feature Importance

What it does:
  • Extracts feature importance scores from the trained Random Forest
    showing which sensor contributes most to quality predictions
  • Computes a Pearson correlation matrix across all 5 sensors + quality
  • Plots overlapping histograms for each sensor split by quality class
    so you can see which sensor values separate POOR / MEDIUM / GOOD

Saves:
  • models/feature_importance.csv         – importance scores as CSV
  • models/sensor_correlation.csv         – correlation matrix as CSV
  • plots/03_correlation_importance.png   – importance bar + heatmap
  • plots/03b_feature_distributions.png   – per-sensor histograms

Note:
  This script retrains the Random Forest so it can run standalone.
  If you already ran analysis_1_classification.py you can load the
  saved model instead (see the commented block at the bottom).

Run:
  python analysis_3_correlation.py
"""

import warnings
warnings.filterwarnings("ignore")

import os
import pandas as pd
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns

from sklearn.ensemble import RandomForestClassifier

from data_loader import load_data, ensure_plots_dir, FEATURES, PALETTE

# ── Output directories ────────────────────────────────────────────────────────
PLOT_DIR  = ensure_plots_dir()
MODEL_DIR = "../models"
os.makedirs(MODEL_DIR, exist_ok=True)

# ── Load data ─────────────────────────────────────────────────────────────────
df, X_filled, X_train, X_test, y_train, y_test = load_data()

# ── Train Random Forest (or load from file if already saved) ──────────────────
RF_PATH = os.path.join(MODEL_DIR, "rf_classifier.pkl")
try:
    import joblib
    rf = joblib.load(RF_PATH)
    print(f"Loaded existing RF model from {RF_PATH}")
except FileNotFoundError:
    print("No saved RF model found — training a new one …")
    rf = RandomForestClassifier(n_estimators=200, random_state=42, n_jobs=-1)
    rf.fit(X_train, y_train)

# ══════════════════════════════════════════════════════════════════════════════
# FEATURE IMPORTANCE
# ══════════════════════════════════════════════════════════════════════════════
print("\n── Feature Importance (Random Forest) ──")

fi = pd.Series(rf.feature_importances_, index=FEATURES).sort_values(ascending=False)
print(fi.to_string())

fi.to_csv(os.path.join(MODEL_DIR, "feature_importance.csv"), header=["importance"])
print(f"\nImportance saved → {MODEL_DIR}/feature_importance.csv")

# ══════════════════════════════════════════════════════════════════════════════
# PEARSON CORRELATION MATRIX
# ══════════════════════════════════════════════════════════════════════════════
print("\n── Pearson Correlation Matrix ──")

corr_df = df[FEATURES + ["quality_num"]].copy()
corr_df.columns = ["Temp", "Humidity", "Sound", "Motion", "Distance", "Quality"]
corr = corr_df.corr()
print(corr.round(2).to_string())

corr.to_csv(os.path.join(MODEL_DIR, "sensor_correlation.csv"))
print(f"\nCorrelation matrix saved → {MODEL_DIR}/sensor_correlation.csv")

# ══════════════════════════════════════════════════════════════════════════════
# PLOT 1 – Feature importance bar + heatmap
# ══════════════════════════════════════════════════════════════════════════════
fig, axes = plt.subplots(1, 2, figsize=(14, 5))

# Horizontal bar chart
fi_sorted = fi.sort_values(ascending=True)   # ascending so longest bar is on top
ax = axes[0]
bar_colors = [
    "#e74c3c" if f in ["soundLevel", "distanceCm"] else "#3498db"
    for f in fi_sorted.index
]
bars = ax.barh(fi_sorted.index, fi_sorted.values, color=bar_colors)
ax.set_xlabel("Feature importance (mean decrease in Gini)", fontsize=11)
ax.set_title("Random Forest feature importance\n(Learned sensor relationships)",
            fontsize=12, fontweight="bold")
for bar, val in zip(bars, fi_sorted.values):
    ax.text(bar.get_width() + 0.002,
            bar.get_y() + bar.get_height() / 2,
            f"{val:.3f}", va="center", fontsize=10)
ax.set_xlim(0, fi_sorted.max() + 0.06)

# Heatmap
ax2 = axes[1]
sns.heatmap(corr, ax=ax2, annot=True, fmt=".2f", cmap="coolwarm",
            center=0, linewidths=0.5, square=True,
            annot_kws={"size": 10})
ax2.set_title("Sensor feature correlation matrix\n(Pearson)",
              fontsize=12, fontweight="bold")
ax2.tick_params(axis="x", rotation=30)

plt.tight_layout()
out1 = os.path.join(PLOT_DIR, "03_correlation_importance.png")
plt.savefig(out1, dpi=140)
plt.close()
print(f"\nPlot saved → {out1}")

# ══════════════════════════════════════════════════════════════════════════════
# PLOT 2 – Per-sensor histograms split by quality class
# ══════════════════════════════════════════════════════════════════════════════
fig, axes = plt.subplots(2, 3, figsize=(15, 8))
axes = axes.flatten()

for i, feat in enumerate(FEATURES):
    ax = axes[i]
    for cls in ["POOR", "MEDIUM", "GOOD"]:
        data = df[df["overallQuality"] == cls][feat].dropna()
        ax.hist(data, bins=30, alpha=0.55, label=cls,
                color=PALETTE[cls], density=True)
    ax.set_title(f"Distribution of {feat}", fontsize=11, fontweight="bold")
    ax.set_xlabel(feat)
    ax.set_ylabel("Density")
    ax.legend(fontsize=8)

axes[-1].set_visible(False)   # hide the 6th empty subplot

plt.suptitle("Sensor reading distributions by study quality class",
            fontsize=13, fontweight="bold", y=1.01)
plt.tight_layout()
out2 = os.path.join(PLOT_DIR, "03b_feature_distributions.png")
plt.savefig(out2, dpi=140, bbox_inches="tight")
plt.close()
print(f"Plot saved → {out2}")

# ── Summary printout ──────────────────────────────────────────────────────────
print("\n── Interpretation ──")
top_sensor = fi.index[0]
print(f"Most important sensor  : {top_sensor}  ({fi[top_sensor]:.3f})")
print(f"Least important sensor : {fi.index[-1]}  ({fi[fi.index[-1]]:.3f})")
print(f"Quality vs Distance correlation : {corr.loc['Distance','Quality']:.2f}")
print(f"Quality vs Sound    correlation : {corr.loc['Sound','Quality']:.2f}")
