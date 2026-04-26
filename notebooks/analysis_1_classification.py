"""
analysis_1_classification.py
─────────────────────────────
Supervised Quality Classification + Learned Thresholds

What it does:
  • Trains a Random Forest Classifier (200 trees) on the 5 sensor readings
    to predict study quality: POOR / MEDIUM / GOOD
  • Trains a Decision Tree (depth 4) to extract human-readable,
    data-learned thresholds (replacing hard-coded C++ rules)

Saves:
  • models/rf_classifier.pkl       – Random Forest model
  • models/dt_classifier.pkl       – Decision Tree model
  • plots/01_confusion_matrix.png  – confusion matrix chart

Run:
  python analysis_1_classification.py
"""

import warnings
warnings.filterwarnings("ignore")

import os
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import joblib

from sklearn.ensemble import RandomForestClassifier
from sklearn.tree import DecisionTreeClassifier, export_text
from sklearn.metrics import classification_report, confusion_matrix, ConfusionMatrixDisplay

from data_loader import load_data, ensure_plots_dir, FEATURES

# ── Output directories ────────────────────────────────────────────────────────
PLOT_DIR  = ensure_plots_dir()
MODEL_DIR = "../models"
os.makedirs(MODEL_DIR, exist_ok=True)

# ── Load data ─────────────────────────────────────────────────────────────────
df, X_filled, X_train, X_test, y_train, y_test = load_data()

# ══════════════════════════════════════════════════════════════════════════════
# RANDOM FOREST CLASSIFIER
# ══════════════════════════════════════════════════════════════════════════════
print("── Training Random Forest ──")

rf = RandomForestClassifier(
    n_estimators=200,   # 200 trees vote together
    random_state=42,    # reproducible results
    n_jobs=-1           # use all CPU cores
)
rf.fit(X_train, y_train)

y_pred = rf.predict(X_test)
acc    = (y_pred == y_test).mean()

print(f"Accuracy : {acc*100:.1f}%")
print(classification_report(y_test, y_pred))

# ── Confusion matrix plot ─────────────────────────────────────────────────────
fig, ax = plt.subplots(figsize=(6, 5))
cm   = confusion_matrix(y_test, y_pred, labels=["POOR", "MEDIUM", "GOOD"])
disp = ConfusionMatrixDisplay(cm, display_labels=["POOR", "MEDIUM", "GOOD"])
disp.plot(ax=ax, cmap="Blues", colorbar=False)
ax.set_title("Random Forest – Confusion Matrix\n(Overall Quality Prediction)",
            fontsize=13, fontweight="bold")
plt.tight_layout()
plt.savefig(os.path.join(PLOT_DIR, "01_confusion_matrix.png"), dpi=140)
plt.close()
print(f"Plot saved → {PLOT_DIR}/01_confusion_matrix.png")

# ══════════════════════════════════════════════════════════════════════════════
# DECISION TREE – LEARNED THRESHOLDS
# ══════════════════════════════════════════════════════════════════════════════
print("\n── Training Decision Tree (depth=4) ──")

dt = DecisionTreeClassifier(max_depth=4, random_state=42)
dt.fit(X_train, y_train)

dt_acc = (dt.predict(X_test) == y_test).mean()
print(f"Decision Tree Accuracy : {dt_acc*100:.1f}%")

# Print the human-readable rules the tree learned
rules = export_text(dt, feature_names=FEATURES)
print("\nLearned Thresholds (Decision Tree Rules):")
print(rules)

# ── Save both models ──────────────────────────────────────────────────────────
joblib.dump(rf, os.path.join(MODEL_DIR, "rf_classifier.pkl"))
joblib.dump(dt, os.path.join(MODEL_DIR, "dt_classifier.pkl"))
print(f"\nModels saved → {MODEL_DIR}/rf_classifier.pkl")
print(f"            → {MODEL_DIR}/dt_classifier.pkl")

# ── Quick inference example ───────────────────────────────────────────────────
print("\n── Example Prediction ──")
sample = np.array([[24.5, 55.0, 35, 1, 42.0]])   # one live reading
pred   = rf.predict(sample)[0]
proba  = rf.predict_proba(sample)[0]
labels = rf.classes_
print(f"Input  : temp=24.5°C  hum=55%  sound=35dB  motion=1  dist=42cm")
print(f"Result : {pred}")
print(f"Confidence : { {l: f'{p*100:.1f}%' for l, p in zip(labels, proba)} }")
