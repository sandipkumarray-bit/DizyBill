"""Reorder suggestions using safety-stock + lead-time formula.

ROP = avg daily sales * lead time + safety stock
Recommended order qty = (avg daily sales * (lead time + review period)) - current stock
"""
from __future__ import annotations
from typing import List


REVIEW_PERIOD_DAYS = 14  # how often we reorder
SAFETY_FACTOR = 1.2      # 20% buffer


def reorder_suggestions(products: List[dict]) -> List[dict]:
    suggestions = []
    for p in products:
        try:
            stock = float(p.get("stock", 0))
            avg = float(p.get("avgDailySales", 0))
            lead = int(p.get("leadTimeDays", 7) or 7)
        except (TypeError, ValueError):
            continue

        if avg <= 0:
            continue

        # Target stock for the next (lead + review) days, with a 20% safety multiplier
        target = avg * (lead + REVIEW_PERIOD_DAYS) * SAFETY_FACTOR
        recommended = max(0.0, target - stock)
        days_until_stockout = int(stock / avg) if avg > 0 else None

        # Only suggest if the recommended quantity is meaningful
        if recommended <= 0:
            continue

        suggestions.append({
            "productId": str(p["id"]),
            "recommendedOrderQty": round(recommended, 2),
            "daysUntilStockout": days_until_stockout,
        })
    suggestions.sort(key=lambda x: x["daysUntilStockout"] if x["daysUntilStockout"] is not None else 99999)
    return suggestions
