# DigiBill — Project Handoff / Context Document

> Paste this entire document at the start of a new chat to continue exactly where we left off.

---

## ⚡ Status (latest session)

All features in this document — both backend **and** frontend — are now implemented:

- ✅ EF configurations (Notification, SupplierLink) + User Role + Bill IsDigital/IsLocked/CreatedBySupplierUserId
- ✅ Migration `AddFutureFeatures` applied to SSMS
- ✅ Backend services + controllers: Notifications, Products, Sales, Pay-Now, LedgerLock (+ Bill locking guards), Multi-role auth, SupplierLinks, DigitalInvoices, SupplierDashboard, Predictions (proxy with graceful fallbacks)
- ✅ Auto-inventory: `BillService.CreateAsync` now bumps stock + updates last purchase price for matching products
- ✅ PaymentReceived notification side-effect on `VerifyAsync` and `PayNowAsync`
- ✅ Python FastAPI ML microservice in `ml-service/` (SARIMA forecast, reorder, top-products, anomalies) + Dockerfile + README
- ✅ Frontend: role-aware shell, NotificationBell in topbar, Role select on register
- ✅ Frontend shopkeeper pages: Inventory (+ form/adjust modals), Sales (list + form), Predictions (4 charts), LedgerLocks list, LockMonthModal on SupplierDetailPage, Pay Now button on BillDetailPage, Notifications page
- ✅ Frontend supplier pages: SupplierHomePage, LinkedShopkeepers, FindShopkeepers, SendInvoice, SentInvoices, IncomingLockRequests
- ✅ New API client modules: `products.js`, `sales.js`, `predictions.js`, `notifications.js`, `ledgerLocks.js`, `supplierLinks.js`, `supplierDashboard.js`, `digitalInvoices.js`
- ✅ `dotnet build` → 0 errors. `npm run build` → 0 errors.

**Run the system:**

```bash
# 1) Backend
cd backend
dotnet run --project src/DigiBill.API
#  → http://localhost:5050 (Swagger at /swagger)

# 2) ML service (optional — backend has fallbacks if offline)
cd ml-service
python -m venv .venv && .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --port 8001 --reload

# 3) Frontend
cd frontend
npm install
npm run dev
#  → http://localhost:5173
```

---

## 1. Project Overview

**DigiBill** — Invoice Digitization & Supplier Ledger Management for small Indian retailers (Kirana stores). Based on the academic project PDF at `C:\Users\2479793\Downloads\DigiBill (grp-5).pdf`.

**Stack the user explicitly chose:**
- Frontend: **React 18 + Vite + Tailwind**
- Backend: **.NET 8 Web API, Clean Architecture**
- Database: **Microsoft SQL Server (SSMS) + EF Core 8**
- AI/Predictive Analytics: **Separate Python FastAPI microservice** (user's choice — chose this over ML.NET / pure C# stats)
- Supplier-side ecosystem: **Yes, full implementation** (user's explicit choice)

**Project root:** `C:\Users\2479793\Desktop\DigiBill\`

```
DigiBill/
├── backend/         (.NET 8 Web API, Clean Architecture)
├── frontend/        (React 18 + Vite)
├── ml-service/      (Python FastAPI ML — NOT YET CREATED, see Section 5)
└── HANDOFF.md       (this file)
```

---

## 2. What Is ✅ COMPLETE and WORKING

### Backend (`backend/`)

Clean Architecture, 4 projects:
- `DigiBill.Domain` — entities (`User`, `Supplier`, `Bill`, `BillItem`, `Payment`, `BaseEntity`) + enums (`PaymentStatus`, `PaymentMethod`)
- `DigiBill.Application` — DTOs, Interfaces, Services, AutoMapper, FluentValidation, ApiResponse/AppException/PagedResult
- `DigiBill.Infrastructure` — `ApplicationDbContext`, EF configurations, EF migration `InitialCreate`, JWT, BCrypt, file storage
- `DigiBill.API` — Controllers (Auth, Suppliers, Bills, Payments, Dashboard), middleware, Serilog, Swagger, JWT bearer, CORS

**Verified working:**
- `dotnet build` → 0 errors (only cosmetic AutoMapper NU1903 vulnerability warning)
- `dotnet ef database update` → DB created in SSMS at `DigiBillDb`
- `dotnet run --project src/DigiBill.API` → listens on `http://localhost:5050`
- Swagger UI loads cleanly (was 500 before, fixed by wrapping `IFormFile` in `BillImageUploadDto`)
- End-to-end smoke test PASSED:
  - `POST /api/auth/register` → 200 (test user `test@digibill.com` / `Test@1234` exists in DB)
  - `POST /api/auth/login` → 200, JWT issued
  - `GET /api/dashboard/summary` → 200, fields match frontend (`currentMonthSpend`, `totalOutstanding`, …)
  - `POST /api/suppliers` + `GET /api/suppliers` → 200, fields match frontend (`totalSpend`, `totalOutstanding`, `totalBills`, `recentBills`)

### Frontend (`frontend/`)

React 18 + Vite + Tailwind + Recharts + Tesseract.js (lazy-loaded) + react-hot-toast.

**Pages all built and wired:**
- `auth/LoginPage.jsx`, `auth/RegisterPage.jsx`
- `dashboard/DashboardPage.jsx` (KPIs + 3 charts + upcoming dues)
- `suppliers/SuppliersPage.jsx`, `SupplierDetailPage.jsx`, `SupplierFormModal.jsx`
- `bills/BillsPage.jsx` (paged list w/ filters), `BillFormPage.jsx` (create+edit + OCR), `BillDetailPage.jsx` (payments + OTP modal)
- `settings/SettingsPage.jsx`
- `NotFoundPage.jsx`

**Verified working:**
- `npm install` → 398 packages, OK
- `npm run build` → 2810 modules transformed, 0 errors
- Vite dev server runs at `http://localhost:5173`

### Bugs FIXED in previous session

1. Swagger 500 caused by `[FromForm] IFormFile` → wrapped in `BillImageUploadDto` ✅
2. EF query-filter warnings → added matching `HasQueryFilter(x => !x.IsDeleted)` to Bill, BillItem, Supplier, Payment ✅
3. DTO field name mismatches between backend (`TotalSpent`, `TotalDue`, `TotalMonthlyExpenditure`, `MonthName`, `SupplierName`) and frontend (`totalSpend`, `totalOutstanding`, `currentMonthSpend`, `label`, `name`) → backend DTOs renamed ✅
4. Login DTO: frontend sent `identifier`, backend wanted `emailOrPhone` → frontend updated ✅
5. `BillDetailPage` OTP-response handling treated as string but was object → fixed ✅
6. `Spinner.jsx` missing `InlineSpinner` export → added ✅

### Documentation

- `backend/README.md` — comprehensive (stack, architecture, SQL Server connection-string variants, all endpoints, migration commands, deployment, troubleshooting)
- `frontend/README.md` — comprehensive (stack, structure, features, scripts, deployment, troubleshooting)

---

## 3. What Is 🟡 PARTIALLY DONE (Future-Scope Features the user asked to add)

We started adding **all "Future Work" features from the PDF** in the previous session but only got partway through the **backend Domain + EF configuration layer** before the user interrupted to switch to a new chat.

### Domain entities — CREATED but no service/controller/migration yet

Files created in `backend/src/DigiBill.Domain/`:
- `Enums/UserRole.cs` — `Shopkeeper`, `Supplier`
- `Enums/NotificationType.cs` — `DueReminder`, `OverDue`, `PaymentReceived`, `LowStock`, `DigitalInvoice`, `LedgerLockRequest`, `LedgerLockConfirmed`, `System`
- `Enums/SupplierLinkStatus.cs` — `Pending`, `Active`, `Rejected`, `Revoked`
- `Entities/Product.cs` — Id, UserId, Name, Sku, Category, Unit, StockQuantity, ReorderLevel, LastPurchasePrice, SellingPrice
- `Entities/Sale.cs` — contains both `Sale` and `SaleItem` classes
- `Entities/LedgerLock.cs` — UserId, SupplierId, Year, Month, TotalLocked, ShopkeeperConfirmed, SupplierConfirmed, OtpHash, OtpExpiresAt
- `Entities/Notification.cs` — UserId, Type, Title, Message, Link, RelatedEntityId, IsRead
- `Entities/SupplierLink.cs` — SupplierUserId, ShopkeeperUserId, SupplierEntityId, Status, Message

**Modified entities:**
- `Entities/User.cs` — added `Role` (UserRole), navigation collections for `Products`, `Sales`, `Notifications`
- `Entities/Bill.cs` — added `IsDigital`, `CreatedBySupplierUserId`, `IsLocked` (Bill already had `IsScanned`)

### DbContext — UPDATED

- `Infrastructure/Data/ApplicationDbContext.cs` — added DbSets for Products, Sales, SaleItems, LedgerLocks, Notifications, SupplierLinks
- `Application/Interfaces/IApplicationDbContext.cs` — same DbSets added to interface

### EF Configurations — PARTIALLY CREATED (2 of 4 needed)

Created:
- `Infrastructure/Data/Configurations/ProductConfiguration.cs` ✅
- `Infrastructure/Data/Configurations/SaleConfiguration.cs` ✅ (contains both SaleConfiguration and SaleItemConfiguration)
- `Infrastructure/Data/Configurations/LedgerLockConfiguration.cs` ✅

**MISSING — need to create:**
- `Infrastructure/Data/Configurations/NotificationConfiguration.cs`
- `Infrastructure/Data/Configurations/SupplierLinkConfiguration.cs`
- Update `UserConfiguration.cs` to add `Role` column config (just `.Property(u => u.Role).HasConversion<int>()`)
- Update `BillConfiguration.cs` to add `IsDigital`, `IsLocked`, `CreatedBySupplierUserId` columns + index

---

## 4. What Is ❌ NOT YET STARTED (Remaining Work)

### Backend additions needed

For each feature: DTOs → Interface → Service → Controller → register in DI.

#### A. Inventory (Smart Inventory feature)
- `Application/DTOs/Product/ProductDto.cs` — ProductDto, CreateProductDto, UpdateProductDto, StockAdjustmentDto
- `Application/Interfaces/IProductService.cs`
- `Application/Services/ProductService.cs` — CRUD + adjustStock + listLowStock
- `Application/Validators/ProductValidators.cs`
- `API/Controllers/ProductsController.cs` — GET, POST, PUT, DELETE, GET /low-stock, POST /{id}/adjust-stock
- Also: `BillService.CreateAsync` should auto-link/auto-create products and bump `StockQuantity += quantity`, set `LastPurchasePrice = unitPrice` (purchase = stock in)

#### B. Sales (POS)
- `Application/DTOs/Sale/SaleDto.cs` — SaleDto, CreateSaleDto, SaleItemDto, CreateSaleItemDto
- `Application/Interfaces/ISaleService.cs`
- `Application/Services/SaleService.cs` — Create sale → decrement `Product.StockQuantity`, fail if insufficient stock
- `Application/Validators/SaleValidators.cs`
- `API/Controllers/SalesController.cs`

#### C. Pay-Now (Simulated Payment Gateway — PDF §6)
- New DTO: `PayNowRequestDto { BillId, Amount, GatewayReference?, Notes? }`
- Add to `IPaymentService` + `PaymentService`: `PayNowAsync` that creates a verified payment (no OTP), records a fake `txn_<guid>` gateway reference, marks bill paid.
- Add endpoint `POST /api/payments/pay-now` in `PaymentsController`
- README note: "Replace with actual Razorpay/UPI Intent SDK before production"

#### D. Notifications
- `Application/DTOs/Notification/NotificationDto.cs`
- `Application/Interfaces/INotificationService.cs`
- `Application/Services/NotificationService.cs` — list (paged), mark-read, mark-all-read, delete, **GenerateDueReminders(userId)** — called from dashboard summary endpoint to create LowStock/DueReminder/OverDue notifications for that user
- `API/Controllers/NotificationsController.cs` — GET, POST /{id}/read, POST /read-all, DELETE /{id}
- **Inside BillService.CreateAsync**: also create a `PaymentReceived`-like notification when payment is verified (already in PaymentService.VerifyAsync — add notification side effect)

#### E. Ledger Lock (PDF §3 Enhanced Security)
- `Application/DTOs/LedgerLock/LedgerLockDto.cs` — LedgerLockDto, RequestLockDto { SupplierId, Year, Month }, ConfirmLockDto { LockId, Otp }
- `Application/Interfaces/ILedgerLockService.cs`
- `Application/Services/LedgerLockService.cs`:
  - `RequestAsync` — shopkeeper requests lock for (supplier, year, month). Computes TotalLocked/TotalPaidAtLock from bills in that period. Generates 6-digit OTP, hashes it (BCrypt), expires in 24h. Creates a `LedgerLockRequest` notification for the linked supplier user.
  - `ConfirmAsync` — either party submits OTP. Sets their confirmed flag. When both confirmed → mark all bills in that period `IsLocked = true`.
  - `GetForSupplierAsync` — list locks for a supplier.
- Modify `BillService.UpdateAsync` / `DeleteAsync` to throw if `bill.IsLocked == true`
- `API/Controllers/LedgerLocksController.cs`

#### F. Multi-role + Supplier-side (PDF §2 — biggest piece)
- Modify `RegisterRequestDto` to accept `Role` (default Shopkeeper)
- Modify `AuthService.RegisterAsync` to accept Role
- Modify `JwtTokenService.GenerateToken` to include `role` claim
- Modify `UserDto` to expose `Role`
- New services:
  - `SupplierLinkService` — `SearchShopkeepersAsync(query)` (by shop name/phone), `RequestLinkAsync(shopkeeperUserId)`, `RespondToLinkAsync(linkId, accept)`, `GetMyLinksAsync()` (returns both incoming + outgoing depending on role)
  - `DigitalInvoiceService` — supplier-only. `CreateDigitalInvoiceAsync(dto)` → creates a `Bill` in the linked shopkeeper's ledger with `IsDigital=true`, `CreatedBySupplierUserId=current user`, and creates a `DigitalInvoice` notification.
  - `SupplierDashboardService` — for supplier-role users: total invoices sent, total paid/unpaid by linked shopkeepers, top-paying shopkeepers, on-time payment rate.
- Controllers:
  - `SupplierLinksController` — GET /search?q=, POST /request, POST /{id}/respond, GET /my
  - `SupplierInvoicesController` — POST (create digital invoice), GET (list invoices I've sent)
  - `SupplierDashboardController` — GET /summary
- Authorization: use `[Authorize(Roles = "Supplier")]` or a custom policy

#### G. Predictions — proxy to Python service
- `Application/Interfaces/IPredictionClient.cs` — abstraction for HTTP call to FastAPI
- `Infrastructure/Services/PredictionClient.cs` — `HttpClient` based; endpoints:
  - `MonthlyForecastAsync(userId)` — sends user's last 12 months of bill totals, gets back forecast for next 3 months
  - `ReorderSuggestionsAsync(userId)` — sends product stock + recent sales velocity, gets back suggestions
  - `TopProductsAsync(userId)` — sends bill items, gets back top growing/declining
  - `AnomaliesAsync(userId)` — sends monthly totals, gets back outlier months
- `Application/Services/PredictionService.cs` — aggregates user's data from DB, calls `IPredictionClient`, returns formatted DTOs
- `API/Controllers/PredictionsController.cs`
- Register `HttpClient` in `Infrastructure/DependencyInjection.cs` with base URL from config (`Prediction:BaseUrl`)
- `appsettings.json` add: `"Prediction": { "BaseUrl": "http://localhost:8001" }`

#### H. EF migration + build verification
- After all entities/configs done, run:
  ```bash
  dotnet ef migrations add AddFutureFeatures --project src/DigiBill.Infrastructure --startup-project src/DigiBill.API
  dotnet ef database update --project src/DigiBill.Infrastructure --startup-project src/DigiBill.API
  ```
- Then `dotnet build` and smoke-test all new endpoints.

### Frontend additions needed

#### A. Role-aware shell
- `context/AuthContext.jsx` already stores `user`. `user.role` becomes `'Shopkeeper'` or `'Supplier'` after backend change.
- `components/layout/Sidebar.jsx` — render different nav arrays based on `user.role`
- `App.jsx` — route guard: supplier role can't access shopkeeper-only pages and vice versa. Use `<RoleRoute roles={['Shopkeeper']}>...</RoleRoute>` wrapper.
- `pages/auth/RegisterPage.jsx` — add a Role select (Shopkeeper / Supplier)

#### B. Shopkeeper-side new pages
- `pages/inventory/ProductsPage.jsx` + `ProductFormModal.jsx` — list, add, edit, delete; show low-stock badge
- `pages/sales/SalesPage.jsx` + `SaleFormPage.jsx` — POS-style: pick products → quantities → totals → record
- `pages/predictions/PredictionsPage.jsx` — charts: forecast (line), reorder suggestions (table), top growing products (bar), anomalies (highlight)
- `pages/locks/LedgerLocksPage.jsx` (optional list view)
- On `SupplierDetailPage`: add "Lock month" button → modal with year/month → calls `/ledger-locks/request` → shows OTP to share with supplier → modal to confirm OTP
- On `BillDetailPage`: add **Pay Now** button next to "Record payment" → calls `/payments/pay-now`
- `components/ui/NotificationBell.jsx` in Topbar — badge with unread count, dropdown shows recent 10 notifications, click to mark read + navigate to `notification.link`

#### C. Supplier-side new pages
- `pages/supplier/SupplierHomePage.jsx` — different dashboard (invoices sent / paid / pending, on-time payment rate, top customers)
- `pages/supplier/LinkedShopkeepersPage.jsx` — list + search/request new link
- `pages/supplier/SendInvoicePage.jsx` — create a digital invoice (similar to BillFormPage but recipient is a linked shopkeeper)
- `pages/supplier/SentInvoicesPage.jsx`
- `pages/supplier/IncomingLockRequestsPage.jsx` — confirm OTPs from shopkeepers

#### D. New API client modules in `frontend/src/api/`
- `products.js`, `sales.js`, `predictions.js`, `notifications.js`, `ledgerLocks.js`, `supplierLinks.js`, `supplierDashboard.js`, `digitalInvoices.js`

### Python FastAPI ML Microservice (NEW, `ml-service/`)

User explicitly chose this over ML.NET or pure C# stats.

Structure:
```
ml-service/
├── app/
│   ├── main.py              # FastAPI app
│   ├── models/
│   │   ├── forecast.py      # Prophet or statsmodels SARIMA for monthly forecast
│   │   ├── reorder.py       # safety stock + lead time + EOQ
│   │   ├── trends.py        # product growth rate (linear regression on monthly qty)
│   │   └── anomalies.py     # IsolationForest or z-score
│   ├── schemas.py           # Pydantic request/response DTOs
│   └── config.py
├── requirements.txt         # fastapi, uvicorn, pandas, scikit-learn, prophet, statsmodels, pydantic
├── Dockerfile
├── README.md
└── .env.example
```

Endpoints:
- `POST /predict/monthly` — body: `{ history: [{month, total}, ...] }`, returns `{ forecast: [{month, total, lowerBound, upperBound}, ...] }`
- `POST /predict/reorder` — body: `{ products: [{id, name, stock, avgDailySales, leadTimeDays}, ...] }`, returns `{ suggestions: [{productId, recommendedOrderQty, daysUntilStockout}, ...] }`
- `POST /predict/top-products` — body: `{ items: [{name, month, quantity, total}, ...] }`, returns `{ topGrowing: [...], topDeclining: [...] }`
- `POST /predict/anomalies` — body: `{ history: [{month, total}, ...] }`, returns `{ anomalies: [{month, total, score}] }`

Run locally: `uvicorn app.main:app --reload --port 8001`

The .NET backend's `PredictionClient` calls this at `http://localhost:8001` (configurable).

---

## 5. Architectural Decisions Already Made (don't change these)

1. **SQL Server (not SQLite)** — user uses SSMS
2. **JWT auth** — token in `localStorage`, axios interceptor
3. **Clean Architecture (4 projects)** — Domain ← Application ← Infrastructure ← API
4. **AutoMapper 12.0.1** — has NU1903 vulnerability warning, cosmetic, IGNORE
5. **EF Core soft delete** — every entity has `BaseEntity.IsDeleted` + `HasQueryFilter`
6. **camelCase JSON** — configured in Program.cs via `JsonNamingPolicy.CamelCase`
7. **`JsonStringEnumConverter`** — enums serialize as strings in JSON (the frontend already uses numeric enums; check that this is consistent — currently the frontend reads `paymentStatus` as a number via `PAYMENT_STATUS_LABEL[status]` and reads enum names too via `paymentStatusName`)
8. **OTP flow** — server generates 6-digit, stores plaintext in `Payment.VerificationOtp`, expires in 10 minutes. (LedgerLock will hash the OTP since shopkeeper + supplier are different parties.)
9. **File uploads** — `wwwroot/uploads/`, returned as relative URL; frontend resolves with `VITE_API_HOST`
10. **Tesseract.js** — lazy-loaded only when user uploads a bill image (kept main bundle small)

---

## 6. Critical Environment Notes

### Backend
- Connection string in `backend/src/DigiBill.API/appsettings.json` → `ConnectionStrings:DefaultConnection`
- JWT secret in same file, `Jwt:SecretKey` (any string is fine for dev)
- CORS origins: `Cors:AllowedOrigins`. Default includes `http://localhost:5173`.
- API listens on `http://localhost:5050` (configured in `Properties/launchSettings.json`)
- Logs to `src/DigiBill.API/logs/digibill-YYYYMMDD.log`

### Frontend
- `frontend/.env` already created with `VITE_API_BASE_URL=http://localhost:5050/api` and `VITE_API_HOST=http://localhost:5050`
- Dev server on `http://localhost:5173`

### Test user already exists in DB
- email: `test@digibill.com`
- password: `Test@1234`

---

## 7. Recommended Order of Operations for the Next Session

1. **Finish remaining EF configurations** (Notification, SupplierLink, update User + Bill configs)
2. **Generate migration `AddFutureFeatures`** and apply
3. **Build backend** — verify it compiles
4. **Add backend services + controllers in this order** (each one builds on the previous):
   1. Notifications (small, used by everything else)
   2. Products (foundational for Sales)
   3. Sales (POS)
   4. Pay-Now (small, two-line change to PaymentService)
   5. LedgerLock (needs Notifications)
   6. Multi-role / Supplier-side (biggest)
   7. Predictions (depends on Python service)
5. **Build Python FastAPI service** (can do in parallel)
6. **Wire backend `PredictionClient` → Python service**
7. **Frontend: role-aware shell + Topbar NotificationBell**
8. **Frontend: shopkeeper-side new pages (Products, Sales, Predictions, Pay-Now button, LedgerLock UI)**
9. **Frontend: supplier-side pages**
10. **Final smoke test**

---

## 8. Useful Snippets / Patterns Already Established

### API response envelope (already in use)
```csharp
return Ok(ApiResponse<List<T>>.SuccessResponse(data, "Optional message."));
```
Frontend `unwrap()` automatically strips this envelope.

### Multi-tenant scoping pattern (use for every new service)
```csharp
private Guid UserId => _currentUser.UserId ?? throw new UnauthorizedException();

// Then in every query:
var query = _db.Whatever.Where(x => x.UserId == userId && !x.IsDeleted);
```

### Adding a service to DI (already in `Application/DependencyInjection.cs` and `Infrastructure/DependencyInjection.cs`)
```csharp
services.AddScoped<IProductService, ProductService>();
```

### Frontend page template (always follow this shape)
```jsx
import PageHeader from '../../components/ui/PageHeader.jsx';
import { FullPageSpinner } from '../../components/ui/Spinner.jsx';
// ... API + toast

export default function MyPage() {
  const [loading, setLoading] = useState(true);
  // ... load on mount
  if (loading) return <FullPageSpinner />;
  return (
    <>
      <PageHeader title="X" subtitle="Y" actions={<button className="btn-primary">+ Add</button>} />
      <div className="card">{/* content */}</div>
    </>
  );
}
```

---

## 9. Open Bugs / Things to Double-Check

- None known. Last verified everything was working: backend builds clean, frontend builds clean, all CRUD + OTP flow tested via curl.
- The AutoMapper NU1903 warning is cosmetic; will appear on every build. To suppress, would need to upgrade to AutoMapper 13 + adjust DI (low priority).

---

## 10. How to Continue in a New Chat

Paste this entire `HANDOFF.md` plus this instruction:

> "Continue building the DigiBill project at `C:\Users\2479793\Desktop\DigiBill\`. The current state is in HANDOFF.md (attached). Pick up at Section 7 step 1 (finish EF configurations for Notification + SupplierLink, update User + Bill configs, then generate migration). Work systematically. Show me build output after each major change. Stop and ask if scope is unclear."

That should restore complete context for the next agent.

---

_Last updated by previous Claude agent. All paths are Windows-style (`C:\Users\...`). User is on Windows, terminal is bash (Git Bash). Do not break that assumption._

---

"Continue building the DigiBill project at C:\Users\2479793\Desktop\DigiBill\. The current state is in HANDOFF.md (attached). Pick up at Section 7 step 1 (finish EF configurations for Notification + SupplierLink, update User + Bill configs, then generate migration). Work systematically. Show me build output after each major change. Stop and ask if scope is unclear."
