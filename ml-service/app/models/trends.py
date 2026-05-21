"""Compute top growing / declining products by per-month linear regression slope."""
from __future__ import annotations
from typing import List, Dict, Tuple
import pandas as pd
import numpy as np


def top_products(items: List[dict], top_n: int = 5) -> Tuple[List[dict], List[dict]]:
    if not items:
        return [], []

    df = pd.DataFrame(items)
    # Aggregate monthly totals per product
    df["month_key"] = df["year"] * 12 + df["month"]
    grouped = df.groupby(["name", "month_key"], as_index=False).agg(
        total=("total", "sum"),
        quantity=("quantity", "sum"),
    )

    products: List[Dict] = []
    months_now = df["month_key"].max()

    for name, g in grouped.groupby("name"):
        g = g.sort_values("month_key")
        if len(g) < 2:
            continue
        x = g["month_key"].values.astype(float)
        y = g["total"].values.astype(float)
        # Slope via least squares
        try:
            slope, intercept = np.polyfit(x - x.min(), y, 1)
        except Exception:
            continue
        recent = float(g[g["month_key"] >= months_now - 1]["total"].sum())  # last 2 months
        older = float(y.sum()) - recent
        total = float(y.sum())
        if older > 0:
            growth = (recent - older) / older
        else:
            growth = 1.0 if recent > 0 else 0.0

        # Combine slope sign with growth ratio for ranking
        score = float(growth)
        products.append({
            "name": str(name),
            "growthRate": round(score, 3),
            "totalSpend": round(total, 2),
            "recentSpend": round(recent, 2),
            "_slope": slope,
        })

    if not products:
        return [], []

    growing = sorted(products, key=lambda p: (p["growthRate"], p["_slope"]), reverse=True)[:top_n]
    declining = sorted(products, key=lambda p: (p["growthRate"], p["_slope"]))[:top_n]
    for p in growing + declining:
        p.pop("_slope", None)
    return growing, declining
