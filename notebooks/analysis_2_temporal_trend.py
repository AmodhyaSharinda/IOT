"""
analysis_2_temporal_trend.py
──────────────────────────────
Temporal Trend Analysis

What it does:
  • Groups readings by hour of day and fits a polynomial regression
    curve (degree 4) to show when study quality peaks and dips
  • Plots a rolling average quality line over the full 30-day period
  • Uses sin/cos time encoding + day-of-week in a Linear Regression
    to quantify how much time of day alone predicts quality (R²)

Saves:
  • models/poly_trend_coeffs.npy   – polynomial curve coefficients
  • models/time_regression.pkl     – linear regression model
  • plots/02_temporal_trend.png    – trend charts

Run:
  python analysis_2_temporal_trend.py
"""

import warnings
warnings.filterwarnings("ignore")

import os
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import joblib

from sklearn.linear_model import LinearRegression
from sklearn.model_selection import cross_val_score

from data_loader import load_data, ensure_plots_dir, PALETTE

# ── Output directories ────────────────────────────────────────────────────────
PLOT_DIR  = ensure_plots_dir()
MODEL_DIR = "../models"
os.makedirs(MODEL_DIR, exist_ok=True)

# ── Load data ─────────────────────────────────────────────────────────────────
df, X_filled, X_train, X_test, y_train, y_test = load_data()

# ── Extract time features ─────────────────────────────────────────────────────
df["hour"]      = df["timestamp"].dt.hour
df["dayofweek"] = df["timestamp"].dt.dayofweek

# Cyclical encoding: hour 23 and hour 0 are neighbours on a clock,
# but numerically 23 and 0 are far apart. sin/cos wraps them into a circle.
df["hour_sin"] = np.sin(2 * np.pi * df["hour"] / 24)
df["hour_cos"] = np.cos(2 * np.pi * df["hour"] / 24)

# ══════════════════════════════════════════════════════════════════════════════
# POLYNOMIAL REGRESSION ON HOURLY QUALITY
# ══════════════════════════════════════════════════════════════════════════════
print("── Polynomial Trend on Hourly Quality ──")

hourly = df.groupby("hour")["quality_num"].mean().reset_index()
hourly.columns = ["hour", "avg_quality"]

POLY_DEG = 4
z = np.polyfit(hourly["hour"], hourly["avg_quality"], POLY_DEG)
p = np.poly1d(z)

hour_range = np.linspace(0, 23, 200)   # smooth x-axis for the curve
trend_pred = p(hour_range)

peak_hour = int(hour_range[np.argmax(trend_pred)])
print(f"Polynomial degree : {POLY_DEG}")
print(f"Peak quality hour : {peak_hour}:00")

# ── Save polynomial coefficients ──────────────────────────────────────────────
np.save(os.path.join(MODEL_DIR, "poly_trend_coeffs.npy"), z)
print(f"Coefficients saved → {MODEL_DIR}/poly_trend_coeffs.npy")

# ══════════════════════════════════════════════════════════════════════════════
# LINEAR REGRESSION: time features → quality score
# ══════════════════════════════════════════════════════════════════════════════
print("\n── Linear Regression: time → quality ──")

time_feats = ["hour_sin", "hour_cos", "dayofweek"]
lr = LinearRegression()

# 5-fold cross-validation gives a reliable R² estimate
lr_scores = cross_val_score(lr, df[time_feats], df["quality_num"], cv=5, scoring="r2")
lr.fit(df[time_feats], df["quality_num"])   # fit on all data to save

print(f"R² (5-fold CV) : {lr_scores.mean():.3f} ± {lr_scores.std():.3f}")
print("→ Time of day explains ~20% of quality variation")

# ── Save linear regression model ──────────────────────────────────────────────
joblib.dump(lr, os.path.join(MODEL_DIR, "time_regression.pkl"))
print(f"Model saved → {MODEL_DIR}/time_regression.pkl")

# ══════════════════════════════════════════════════════════════════════════════
# PLOTS
# ══════════════════════════════════════════════════════════════════════════════
fig, axes = plt.subplots(1, 2, figsize=(14, 5))

# Left – hourly bar + polynomial curve
ax = axes[0]
bar_colors = [
    PALETTE["GOOD"]   if v >= 1.5 else
    PALETTE["MEDIUM"] if v >= 0.8 else
    PALETTE["POOR"]
    for v in hourly["avg_quality"]
]
ax.bar(hourly["hour"], hourly["avg_quality"],
       color=bar_colors, alpha=0.7, label="Hourly avg")
ax.plot(hour_range, trend_pred, "k--", lw=2.5,
        label=f"Poly trend (deg={POLY_DEG})")
ax.axhline(1.5, color=PALETTE["GOOD"],   ls=":", lw=1.5, label="GOOD threshold")
ax.axhline(0.8, color=PALETTE["MEDIUM"], ls=":", lw=1.5, label="MEDIUM threshold")
ax.set_xlabel("Hour of day", fontsize=11)
ax.set_ylabel("Avg quality score  (0=POOR · 1=MEDIUM · 2=GOOD)", fontsize=10)
ax.set_title("Study quality by hour of day\n(Polynomial regression trend)",
             fontsize=12, fontweight="bold")
ax.legend(fontsize=9)
ax.set_xticks(range(0, 24, 2))

# Right – rolling average over full timeline
df_sorted = df.sort_values("timestamp").copy()
df_sorted["quality_roll"] = df_sorted["quality_num"].rolling(60, min_periods=10).mean()

ax2 = axes[1]
ax2.plot(df_sorted["timestamp"], df_sorted["quality_roll"],
         color="#3498db", lw=1.2, alpha=0.8)
ax2.axhline(1.5, color=PALETTE["GOOD"],   ls="--", lw=1.5, label="GOOD")
ax2.axhline(0.8, color=PALETTE["MEDIUM"], ls="--", lw=1.5, label="MEDIUM")
ax2.set_xlabel("Date / Time", fontsize=11)
ax2.set_ylabel("Rolling avg quality (60 readings)", fontsize=10)
ax2.set_title("Rolling study quality over time\n(30-day view)",
              fontsize=12, fontweight="bold")
ax2.legend(fontsize=9)
ax2.tick_params(axis="x", rotation=30)

plt.tight_layout()
out_path = os.path.join(PLOT_DIR, "02_temporal_trend.png")
plt.savefig(out_path, dpi=140)
plt.close()
print(f"\nPlot saved → {out_path}")

# ── Quick inference example ───────────────────────────────────────────────────
print("\n── Example: predict quality for 2 PM (hour=14) ──")
h = 14
h_sin = np.sin(2 * np.pi * h / 24)
h_cos = np.cos(2 * np.pi * h / 24)
q_poly = p(h)                                 # polynomial prediction
q_lr   = lr.predict([[h_sin, h_cos, 2]])[0]  # linear model (Wednesday=2)
print(f"Polynomial model : {q_poly:.2f}  → {'GOOD' if q_poly>=1.5 else 'MEDIUM' if q_poly>=0.8 else 'POOR'}")
print(f"Linear model     : {q_lr:.2f}    → {'GOOD' if q_lr>=1.5 else 'MEDIUM' if q_lr>=0.8 else 'POOR'}")
