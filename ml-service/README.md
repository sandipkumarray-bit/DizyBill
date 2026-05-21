# DigiBill ML Service

Predictive analytics microservice (Python + FastAPI) for DigiBill.

## Endpoints

- `GET  /health` – service health check
- `POST /predict/monthly` – monthly expenditure forecast (SARIMA / exp. smoothing fallback)
- `POST /predict/reorder` – product reorder suggestions (safety stock + lead time)
- `POST /predict/top-products` – top growing / declining products
- `POST /predict/anomalies` – outlier month detection (IsolationForest / z-score fallback)

## Run locally

```bash
cd ml-service
python -m venv .venv
.venv\Scripts\activate         # Windows
# source .venv/bin/activate    # macOS/Linux
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
```

Then point the .NET backend's `Prediction:BaseUrl` (in `appsettings.json`) at this service:
```
"Prediction": { "BaseUrl": "http://localhost:8001" }
```

## Docker

```bash
docker build -t digibill-ml .
docker run -p 8001:8001 digibill-ml
```

## Notes

- All endpoints return structured JSON.
- If the model can't produce a sensible answer (too little data), the service still returns an empty list rather than erroring.
- The .NET backend has graceful fallbacks: if the ML service is offline, predictions revert to simple heuristics so the UI never breaks.
