"""Monthly expenditure forecasting using SARIMA when enough data is present,
falling back to simple exponential smoothing / mean for short histories."""
from __future__ import annotations
from typing import List, Tuple
import warnings
import pandas as pd
import numpy as np

warnings.filterwarnings("ignore")


def _next_year_month(year: int, month: int, step: int) -> Tuple[int, int]:
    m = month - 1 + step
    return year + m // 12, m % 12 + 1


def forecast_monthly(history: List[dict], horizon: int = 3) -> List[dict]:
    """history: [{year, month, total}, ...] (sorted oldest -> newest)
    Returns horizon forecast points with bounds."""
    if not history:
        return []

    series = pd.Series([float(h["total"]) for h in history])
    last = history[-1]
    last_year, last_month = int(last["year"]), int(last["month"])

    # Need at least 6 points for a reasonable model; else fall back to rolling mean
    if len(series) < 6 or series.std() == 0:
        avg = float(series.mean())
        lo = float(series.min())
        hi = float(series.max())
        return [
            {
                "year": _next_year_month(last_year, last_month, i + 1)[0],
                "month": _next_year_month(last_year, last_month, i + 1)[1],
                "total": round(avg, 2),
                "lowerBound": round(lo, 2),
                "upperBound": round(hi, 2),
            }
            for i in range(horizon)
        ]

    try:
        from statsmodels.tsa.statespace.sarimax import SARIMAX
        model = SARIMAX(
            series,
            order=(1, 1, 1),
            seasonal_order=(0, 1, 1, min(12, max(2, len(series) // 2))),
            enforce_stationarity=False,
            enforce_invertibility=False,
        )
        fit = model.fit(disp=False)
        forecast = fit.get_forecast(steps=horizon)
        mean = forecast.predicted_mean.values
        ci = forecast.conf_int(alpha=0.2).values  # 80% CI
        out = []
        for i in range(horizon):
            y, m = _next_year_month(last_year, last_month, i + 1)
            out.append(
                {
                    "year": y,
                    "month": m,
                    "total": float(round(max(0.0, mean[i]), 2)),
                    "lowerBound": float(round(max(0.0, ci[i][0]), 2)),
                    "upperBound": float(round(max(0.0, ci[i][1]), 2)),
                }
            )
        return out
    except Exception:
        # Fall back to exponential smoothing
        from statsmodels.tsa.holtwinters import SimpleExpSmoothing
        try:
            fit = SimpleExpSmoothing(series).fit(smoothing_level=0.5, optimized=False)
            mean = fit.forecast(horizon).values
            std = float(series.std())
            out = []
            for i in range(horizon):
                y, m = _next_year_month(last_year, last_month, i + 1)
                out.append(
                    {
                        "year": y,
                        "month": m,
                        "total": float(round(max(0.0, mean[i]), 2)),
                        "lowerBound": float(round(max(0.0, mean[i] - std), 2)),
                        "upperBound": float(round(mean[i] + std, 2)),
                    }
                )
            return out
        except Exception:
            avg = float(series.tail(3).mean())
            return [
                {
                    "year": _next_year_month(last_year, last_month, i + 1)[0],
                    "month": _next_year_month(last_year, last_month, i + 1)[1],
                    "total": round(avg, 2),
                    "lowerBound": round(avg * 0.8, 2),
                    "upperBound": round(avg * 1.2, 2),
                }
                for i in range(horizon)
            ]
