from __future__ import annotations
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .schemas import (
    MonthlyForecastRequest,
    MonthlyForecastResponse,
    ReorderRequest,
    ReorderResponse,
    TopProductsRequest,
    TopProductsResponse,
    AnomaliesRequest,
    AnomaliesResponse,
)
from .models.forecast import forecast_monthly
from .models.reorder import reorder_suggestions
from .models.trends import top_products
from .models.anomalies import detect_anomalies

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("digibill-ml")

app = FastAPI(
    title="DigiBill ML Service",
    description="Predictive analytics microservice for DigiBill: monthly forecasts, reorder suggestions, top products, anomaly detection.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok", "service": "digibill-ml"}


@app.post("/predict/monthly", response_model=MonthlyForecastResponse)
def predict_monthly(req: MonthlyForecastRequest):
    history = [h.model_dump() for h in req.history]
    history.sort(key=lambda x: (x["year"], x["month"]))
    forecast = forecast_monthly(history, horizon=req.horizon)
    return {"forecast": forecast}


@app.post("/predict/reorder", response_model=ReorderResponse)
def predict_reorder(req: ReorderRequest):
    products = [p.model_dump() for p in req.products]
    return {"suggestions": reorder_suggestions(products)}


@app.post("/predict/top-products", response_model=TopProductsResponse)
def predict_top_products(req: TopProductsRequest):
    items = [i.model_dump() for i in req.items]
    growing, declining = top_products(items)
    return {"topGrowing": growing, "topDeclining": declining}


@app.post("/predict/anomalies", response_model=AnomaliesResponse)
def predict_anomalies(req: AnomaliesRequest):
    history = [h.model_dump() for h in req.history]
    history.sort(key=lambda x: (x["year"], x["month"]))
    return {"anomalies": detect_anomalies(history)}
