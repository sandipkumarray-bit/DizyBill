"""Detect outlier months via IsolationForest (when enough data) else z-score."""
from __future__ import annotations
from typing import List
import numpy as np


def detect_anomalies(history: List[dict]) -> List[dict]:
    if not history:
        return []

    values = np.array([float(h["total"]) for h in history], dtype=float)
    if values.size < 4 or values.std() == 0:
        return []

    anomalies: List[dict] = []

    if values.size >= 6:
        try:
            from sklearn.ensemble import IsolationForest
            iso = IsolationForest(contamination=0.2, random_state=42)
            X = values.reshape(-1, 1)
            iso.fit(X)
            scores = -iso.score_samples(X)  # higher = more anomalous
            preds = iso.predict(X)
            mean = float(values.mean())
            for i, h in enumerate(history):
                if preds[i] == -1:
                    anomalies.append({
                        "year": int(h["year"]),
                        "month": int(h["month"]),
                        "total": float(round(values[i], 2)),
                        "score": float(round(scores[i], 3)),
                        "direction": "high" if values[i] >= mean else "low",
                    })
        except Exception:
            anomalies = []

    if not anomalies:
        mean = float(values.mean())
        std = float(values.std(ddof=1))
        if std == 0:
            return []
        for i, h in enumerate(history):
            z = (values[i] - mean) / std
            if abs(z) >= 2:
                anomalies.append({
                    "year": int(h["year"]),
                    "month": int(h["month"]),
                    "total": float(round(values[i], 2)),
                    "score": float(round(z, 2)),
                    "direction": "high" if z > 0 else "low",
                })
    return anomalies
