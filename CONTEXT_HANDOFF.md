# DigiBill — Full Context Handoff

> Paste this entire file as the first message in your new Claude account so it has complete context to continue from where we left off.

---

## 1. What the project is

**DigiBill** is an academic group project (Group 5) — a small-business billing, inventory & analytics platform with three personas:

- **Shopkeeper** — records bills from suppliers, tracks payments, runs sales (POS), manages inventory, sees dashboards + ML predictions.
- **Supplier** — links to shopkeepers, pushes digital invoices directly into their ledger, sees their own dashboard (on-time payment rate, top shopkeepers).
- **System** — a Python ML microservice that returns monthly forecasts, reorder suggestions, top-growth products, and anomalies.

Tech stack:
- **Backend**: .NET 8 Web API, Clean Architecture (Domain → Application → Infrastructure → API), EF Core 8, SQL Server.
- **Frontend**: React 18 + Vite 5 + Tailwind, React Router 6, lazy-loaded routes, Tesseract.js for OCR.
- **ML**: Python 3.14 + FastAPI + SARIMA + IsolationForest + numpy heuristics.

Project root: `C:\Users\2479793\Desktop\DigiBill`

---

## 2. Architecture overview

```
backend/
  src/
    DigiBill.Domain/         entities + enums (no deps)
    DigiBill.Application/    DTOs, interfaces, services, validators, AutoMapper profiles
    DigiBill.Infrastructure/ EF Core, DbContext, repositories, JWT, password hashing, CacheInvalidator, PredictionClient (HttpClient to Python ML)
    DigiBill.API/            Controllers, Program.cs, appsettings, middleware, health checks

frontend/
  src/
    pages/{auth,bills,suppliers,payments,dashboard,inventory,sales,predictions,locks,notifications,supplier}/
    components/{layout,ui}/
    api/                     axios clients per resource
    context/AuthContext.jsx
    utils/format.js
  vite.config.js             manualChunks for vendor splitting

ml-service/
  app/
    main.py                  FastAPI app with 4 endpoints + /health
    schemas.py               Pydantic models
    models/{forecast,reorder,trends,anomalies}.py
  requirements.txt           pandas>=2.2, scikit-learn>=1.5, statsmodels, fastapi, uvicorn

seed_demo_data.py            Standalone script — calls live API to seed every table
```

Ports:
- Backend API: **http://localhost:5050**
- Frontend dev: **http://localhost:5173** (allowed: 5173, 5174, 5175, 127.0.0.1:5174)
- ML service: **http://localhost:8001**

---

## 3. What we have built — feature checklist

### Domain entities
User (with `Role` enum: Shopkeeper/Supplier), Supplier, Bill, BillItem, Payment, Product, Sale, SaleItem, Notification, SupplierLink, LedgerLock, DigitalInvoice (Bill with `IsDigital=true`).

### Backend services (all in `DigiBill.Application/Services/`)
- **AuthService** — register/login/me, JWT, role-aware.
- **SupplierService** — CRUD + stats per supplier.
- **BillService** — CRUD, search, AutoUpdateInventoryFromPurchaseAsync (bumps product stock from bill line items by matching name), IsLocked guards on Update/Delete.
- **PaymentService** — record, PayNow (simulated `txn_…` ref), verify; emits `PaymentReceived` notifications.
- **DashboardService** — totals, monthly trend, top suppliers; **cached 2 min via ICacheInvalidator (tag: "dashboard")**.
- **ProductService** — CRUD, AdjustStock, GetLowStock, GetCategories.
- **SaleService** — Create (validates+decrements stock), Delete (restores stock), GetById uses **AsSplitQuery**.
- **NotificationService** — CRUD, mark-read, mark-all-read, GenerateDueRemindersAsync (DueReminder for bills due in 3 days, OverDue for past-due, LowStock for products ≤ reorder level).
- **LedgerLockService** — request (BCrypt-hashed OTP, computes TotalLocked, notifies linked supplier), confirm (validates OTP, sets `IsLocked=true` on covered bills when both parties confirm).
- **SupplierLinkService** — searchShopkeepers, requestLink, respond (auto-creates Supplier entity in shopkeeper's ledger on accept), revoke.
- **DigitalInvoiceService** — supplier pushes Bill (`IsDigital=true`, `CreatedBySupplierUserId=...`) into shopkeeper's ledger + notification.
- **SupplierDashboardService** — on-time rate, top shopkeepers, monthly invoiced/collected; **cached 2 min (tag: "supplier-dashboard")**.
- **PredictionService** — 4 methods, each **cached 10 min via ICacheInvalidator (tag: "predictions")**; calls Python ML via `IPredictionClient`; falls back to statistical heuristics if ML is offline.

### Backend infrastructure
- **CacheInvalidator** (singleton, `Infrastructure/Services/CacheInvalidator.cs`) — token-based invalidation using `IMemoryCache` + `CancellationChangeToken` + `ConcurrentDictionary<string, CancellationTokenSource>`. Tag format: `user:{userId:N}:{entity}`.
- **PredictionClient** — HttpClient (60 s timeout), JSON serialization, graceful empty returns on failure.
- **JWT** — `MapInboundClaims=false`, explicit `RoleClaimType = ClaimTypes.Role`.

### Backend Program.cs (industry-standard pipeline)
- Serilog (Console + File sink)
- **Security headers middleware** — HSTS (HTTPS only), X-Frame-Options=DENY, X-Content-Type-Options=nosniff, Referrer-Policy=no-referrer, Permissions-Policy
- **Response compression** — Brotli > Gzip, EnableForHttps
- **ProblemDetails** (RFC 7807) via global ExceptionHandler middleware
- **Swagger** (dev only)
- **CORS** — allowlist from `appsettings.json:Cors:AllowedOrigins`
- **Rate limiter** — auth policy (fixed window 10/min per IP), global token bucket 200/min
- **Authentication / Authorization** — JWT bearer
- **OutputCache** — base policy 60 s + PerUser policy
- Controllers + Health checks (`/healthz/ready`, `/healthz/live`)
- **Health checks**:
  - `database` (AddDbContextCheck) — tag `ready`
  - `ml-service` (custom MlServiceHealthCheck) — failureStatus=`Degraded`, tag `ready`

### Frontend pages
- Auth: Login, Register (with Role select Shopkeeper/Supplier)
- Shopkeeper: Dashboard, Bills (list, create/edit with **Tesseract OCR upload**, detail with **Pay Now** modal + locked-bill indicator), Suppliers (list, detail with **Lock a month** modal), Payments, Inventory/Products, Sales (POS), Predictions (recharts AreaChart forecast, reorder table, anomaly list, growing/declining BarCharts), Ledger Locks, Notifications.
- Supplier: SupplierHomePage (dashboard), LinkedShopkeepersPage, FindShopkeepersPage, SendInvoicePage, SentInvoicesPage, IncomingLockRequestsPage.
- Shared UI: PageHeader, Spinner, NotificationBell (polls 120 s, **pauses when tab hidden via visibility-change listener**), Sidebar (role-aware nav), Topbar.
- **React.lazy** + Suspense on every route — initial bundle dropped from 814 KB → 30 KB (gzip 9 KB). recharts (383 KB) only loads on chart pages.
- Vite manualChunks: vendor-react / vendor-charts / vendor-forms / vendor-icons / vendor-utils.

### ML service (Python FastAPI)
- `POST /forecast` — SARIMA → ExpSmoothing → mean fallback chain.
- `POST /reorder` — safety-stock formula: `target = avgDailySales × (leadTime + 14) × 1.2`.
- `POST /trends` — per-product numpy polyfit, sorts by growth rate.
- `POST /anomalies` — IsolationForest when ≥6 points, else z-score ≥ 2σ.
- `GET /health`.

### Seed script
`seed_demo_data.py` — calls live API (must be running) with `PYTHONIOENCODING=utf-8`:
- 2 shopkeepers + 1 supplier
- 5 suppliers per shopkeeper, 12 products (2 low-stock), 24 bills (8 months), mixed payments, 8 sales
- Supplier linked to both shopkeepers, 4 digital invoices, ledger locks

---

## 4. Build/run commands

```powershell
# Backend
cd C:\Users\2479793\Desktop\DigiBill\backend
dotnet build -c Release                                 # last verified: 0 errors, 2 warnings
dotnet run --project src/DigiBill.API                   # → http://localhost:5050

# Frontend
cd C:\Users\2479793\Desktop\DigiBill\frontend
npm install
npm run dev                                             # → http://localhost:5173

# ML service
cd C:\Users\2479793\Desktop\DigiBill\ml-service
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8001

# Seed
$env:PYTHONIOENCODING="utf-8"
python seed_demo_data.py
```

---

## 5. Errors we hit + fixes (so the new account doesn't re-debug them)

| Error | Cause | Fix |
|---|---|---|
| `taskkill /F` fails in Git Bash | Git Bash parses `/F` as a path | Use PowerShell `Stop-Process -Force` |
| CS1061 `AddHttpClient` not found | Missing package | Added `Microsoft.Extensions.Http` 8.0.0 to Infrastructure.csproj |
| CS1061 `AsSplitQuery` not found in Application | Missing package | Added `Microsoft.EntityFrameworkCore.Relational` 8.0.10 to Application.csproj |
| CS1061 `AddDbContextCheck` not found | Missing package | Added `Microsoft.Extensions.Diagnostics.HealthChecks.EntityFrameworkCore` 8.0.10 to API.csproj |
| CS0108 `Request` hides ControllerBase.Request | Method name collision | Renamed to `RequestLock()` and `RequestLink()` |
| AutoMapper NU1903 warning | AutoMapper 12.0.1 is known-vulnerable | Cosmetic — upgrading breaks DI syntax. Left as-is. |
| Python 3.14 pip install failures | Pinned `pandas==2.2.3`, `scikit-learn==1.5.2` don't have 3.14 wheels | Relaxed to `pandas>=2.2`, `scikit-learn>=1.5` etc. |
| ML service 15 s timeout on SARIMA first call | First call is slow | Bumped `PredictionClient` timeout 15 s → 60 s |
| `UnicodeEncodeError` in seed script (Windows cp1252) | Default Windows console encoding | Run with `PYTHONIOENCODING=utf-8` |
| CORS error from `http://localhost:5174` | Allowlist only had 5173 | Added 5174, 5175, 127.0.0.1:5174 to `appsettings.json:Cors:AllowedOrigins`; restart backend |
| Wrong supplier entity ID in LedgerLock test | Used arbitrary supplier instead of the auto-created one from the link | Use `GET /api/supplier-links/my` to fetch correct `supplierEntityId` |
| Access denied on `taskkill PID 23944` | Backend process owned by user terminal session | User must close that terminal manually before `dotnet run` again |

---

## 6. Current state (as of session end)

**Built & verified**: Backend `dotnet build -c Release` → 0 errors, 2 warnings. Frontend `npm run build` works (initial 30 KB chunk). ML service runs on Python 3.14.

**Running**: ML service was running last we checked. Backend needs **manual restart** — the old process (PID 23944) is locked under the user's terminal and `taskkill` returns `Access is denied`. Frontend was running.

**Last user question** (answered, no code change): "How does the OCR work?" → Tesseract.js (WASM, local, no LLM), trained on printed text only, fails on paper photos because there's no preprocessing.

**Just-started work** (interrupted before any code was written): The user picked **Option A — add canvas-based image preprocessing** (grayscale, upscale, contrast boost, Otsu binarization) before passing the image to Tesseract.js. I had created task #29 and marked it `in_progress` but had not written any code yet.

---

## 7. Remaining work — pick up here

### ✅ Recently completed (Phase 2 — OCR + reports + sharing)

| # | Item | Where |
|---|---|---|
| 29 | OCR canvas preprocessing (Otsu) | `frontend/src/utils/imagePreprocess.js` |
| 30 | Vision-LLM OCR (Claude) with Tesseract fallback | `backend/.../ClaudeVisionOcrService.cs`, `OcrController.cs`, `frontend/src/api/ocr.js` |
| 31 | Smarter local OCR parser — supplier/billNo/lineItems | `frontend/src/utils/ocrParse.js` |
| 32 | PDF invoice generation (jspdf + autotable) | `frontend/src/utils/billPdf.js` → button on BillDetailPage |
| 33 | WhatsApp share button on bills | BillDetailPage `handleShareWhatsApp` |
| 34 | CSV export (bills + products) | `frontend/src/utils/csv.js` → BillsPage + ProductsPage |
| 35 | GST monthly report + per-supplier breakdown | `ReportsService.cs`, `ReportsController.cs`, `GstReportPage.jsx`, route `/reports/gst` |

To enable handwritten-bill OCR via Claude Vision, set in `appsettings.json`:
```json
"VisionOcr": { "Provider": "Claude", "ApiKey": "sk-ant-…", "Model": "claude-sonnet-4-5" }
```
With an empty key the system silently falls back to Tesseract+Otsu preprocessing.

### Still not built (would need external accounts / large effort)

- Real Razorpay/Stripe payment gateway (needs merchant account)
- Real SMTP/Twilio for email/SMS notifications (needs keys)
- Cloud image storage (S3/Azure Blob)
- Bank reconciliation (needs Setu/Plaid aggregator)
- Forgot-password flow (UI is straightforward; needs email sender first)
- Multi-language UI (separate translation pass)
- Image deskew via Hough transform (would marginally help Tesseract on rotated photos)

### Optional follow-ups (not asked yet, but obvious)

- **Restart backend cleanly** so the new optimization layer (cache, compression, rate limiting, security headers) is actually live. User needs to close the terminal owning PID 23944 first.
- **Add deskew** (Hough transform on canvas) — would handle camera-angle skew. Complex, skip unless asked.
- **Option C** if Option A still isn't good enough: replace Tesseract with a multimodal LLM call (Claude/GPT-4o Vision) that returns structured JSON directly. User declined this in favor of A.
- **Run the seed script again** after restart to repopulate, since DB may have changed under the new schema.
- **Demo prep** — the project is academic. A README walkthrough of the 3-service architecture for the submission would help.

---

## 8. Key file paths cheat-sheet

```
backend/src/DigiBill.API/Program.cs                                  # full pipeline
backend/src/DigiBill.API/HealthChecks/MlServiceHealthCheck.cs        # ML health
backend/src/DigiBill.API/appsettings.json                            # CORS, Prediction:BaseUrl, JWT, ConnStr
backend/src/DigiBill.Application/Services/*.cs                       # all 13 services
backend/src/DigiBill.Application/Interfaces/ICacheInvalidator.cs     # caching contract
backend/src/DigiBill.Infrastructure/Services/CacheInvalidator.cs     # token-based impl
backend/src/DigiBill.Infrastructure/Services/PredictionClient.cs     # HttpClient to ML

frontend/vite.config.js                                              # manualChunks
frontend/src/App.jsx                                                 # all React.lazy routes
frontend/src/pages/bills/BillFormPage.jsx                            # ⬅ OCR lives here, line 113
frontend/src/components/ui/NotificationBell.jsx                      # 120 s + visibility-aware
frontend/src/components/layout/Sidebar.jsx                           # role-aware nav

ml-service/app/main.py                                               # FastAPI endpoints
ml-service/app/models/forecast.py                                    # SARIMA chain

seed_demo_data.py                                                    # seeds every table
HANDOFF.md                                                           # original project handoff (still relevant)
CONTEXT_HANDOFF.md                                                   # this file
```

---

## 9. How to brief the new account

Paste this whole file as message 1, then say:

> "Continue from section 7 'Remaining work — pick up here'. Implement `frontend/src/utils/imagePreprocess.js` with the Otsu-threshold pipeline described, wire it into `BillFormPage.jsx` handleImage, and verify the frontend still builds. Don't touch anything else unless I ask."

That's all the context the new account needs.
