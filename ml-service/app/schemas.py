from __future__ import annotations
from typing import Optional, List
from uuid import UUID
from pydantic import BaseModel, Field


class MonthHistoryPoint(BaseModel):
    year: int
    month: int = Field(ge=1, le=12)
    total: float


class MonthlyForecastRequest(BaseModel):
    history: List[MonthHistoryPoint]
    horizon: int = Field(default=3, ge=1, le=12)


class MonthlyForecastPoint(BaseModel):
    year: int
    month: int
    total: float
    lowerBound: float
    upperBound: float


class MonthlyForecastResponse(BaseModel):
    forecast: List[MonthlyForecastPoint]


class ReorderInputProduct(BaseModel):
    id: UUID
    name: str
    stock: float
    avgDailySales: float
    leadTimeDays: int = 7


class ReorderRequest(BaseModel):
    products: List[ReorderInputProduct]


class ReorderSuggestion(BaseModel):
    productId: UUID
    recommendedOrderQty: float
    daysUntilStockout: Optional[int] = None


class ReorderResponse(BaseModel):
    suggestions: List[ReorderSuggestion]


class ProductMonthItem(BaseModel):
    name: str
    year: int
    month: int
    quantity: float
    total: float


class TopProductsRequest(BaseModel):
    items: List[ProductMonthItem]


class TopProduct(BaseModel):
    name: str
    growthRate: float
    totalSpend: float
    recentSpend: float


class TopProductsResponse(BaseModel):
    topGrowing: List[TopProduct]
    topDeclining: List[TopProduct]


class AnomaliesRequest(BaseModel):
    history: List[MonthHistoryPoint]


class Anomaly(BaseModel):
    year: int
    month: int
    total: float
    score: float
    direction: str


class AnomaliesResponse(BaseModel):
    anomalies: List[Anomaly]
