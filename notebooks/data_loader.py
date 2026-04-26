"""
data_loader.py
──────────────
Shared utility imported by all 5 analysis scripts.
Loads desk_sensor_5000.csv and returns cleaned, ready-to-use objects.

Usage (in any analysis file):
    from data_loader import load_data
    df, X_filled, X_train, X_test, y_train, y_test = load_data()
"""

import warnings
warnings.filterwarnings("ignore")

import os
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split

# ── Constants shared across all scripts ───────────────────────────────────────
FEATURES = ["temperature", "humidity", "soundLevel", "motion", "distanceCm"]
PALETTE  = {"POOR": "#e74c3c", "MEDIUM": "#f39c12", "GOOD": "#2ecc71"}
DATA_PATH = "../Data/desk_sensor_5000_srilanka_balanced.csv"
PLOTS_DIR = "../plots"

# Numeric mapping: POOR=0  MEDIUM=1  GOOD=2
QUALITY_MAP = {"POOR": 0, "MEDIUM": 1, "GOOD": 2}


def load_data(path=DATA_PATH):
    """
    Load and prepare the desk sensor dataset.

    Returns
    -------
    df        : full DataFrame (with quality_num column added)
    X_filled  : feature matrix, NaN distance filled with median
    X_train   : 80 % training features
    X_test    : 20 % test features
    y_train   : training labels (text: POOR/MEDIUM/GOOD)
    y_test    : test labels
    """
    df = pd.read_csv(path, parse_dates=["timestamp"])

    # -1 from ultrasonic sensor means "out of range" → treat as missing
    df = df.replace(-1, np.nan)

    # Add numeric quality column for regression / clustering
    df["quality_num"] = df["overallQuality"].map(QUALITY_MAP)

    # Feature matrix: fill missing distance with median
    X        = df[FEATURES].copy()
    X_filled = X.fillna(X.median())

    y_cat = df["overallQuality"]

    # Stratified split so POOR/MEDIUM/GOOD proportions match in both sets
    X_train, X_test, y_train, y_test = train_test_split(
        X_filled, y_cat,
        test_size=0.2,
        random_state=42,
        stratify=y_cat
    )

    print(f"[data_loader] Loaded {len(df)} records")
    print(f"[data_loader] Class distribution:\n{df['overallQuality'].value_counts()}\n")

    return df, X_filled, X_train, X_test, y_train, y_test


def ensure_plots_dir(subdir=None):
    """Create plots/ directory (and optional sub-folder) if it doesn't exist."""
    path = PLOTS_DIR if not subdir else os.path.join(PLOTS_DIR, subdir)
    os.makedirs(path, exist_ok=True)
    return path
