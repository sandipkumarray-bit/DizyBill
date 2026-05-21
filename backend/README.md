# DigiBill — Backend (.NET 8 Web API)

A clean-architecture **.NET 8 Web API** that powers DigiBill — an Invoice Digitization & Supplier Ledger Management application for the unorganized retail (Kirana) sector.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | .NET 8.0 |
| Web API | ASP.NET Core 8 |
| ORM | Entity Framework Core 8 |
| Database | **Microsoft SQL Server** (LocalDB / Express / Developer) |
| Auth | JWT Bearer (HMAC-SHA256) |
| Password Hashing | BCrypt |
| Validation | FluentValidation |
| Mapping | AutoMapper |
| Logging | Serilog (Console + File) |
| API Docs | Swagger / OpenAPI |

---

## Project Structure (Clean Architecture)

```
backend/
├── DigiBill.sln
├── src/
│   ├── DigiBill.Domain/          # Pure C# - entities & enums
│   │   ├── Entities/
│   │   │   ├── BaseEntity.cs
│   │   │   ├── User.cs
│   │   │   ├── Supplier.cs
│   │   │   ├── Bill.cs
│   │   │   ├── BillItem.cs
│   │   │   └── Payment.cs
│   │   └── Enums/
│   │       ├── PaymentStatus.cs
│   │       └── PaymentMethod.cs
│   │
│   ├── DigiBill.Application/     # Business logic, DTOs, interfaces
│   │   ├── Common/               # ApiResponse, AppException, PagedResult
│   │   ├── DTOs/                 # Request/response models
│   │   ├── Interfaces/           # IAuthService, IBillService, …
│   │   ├── Services/             # AuthService, BillService, …
│   │   ├── Mappings/             # AutoMapper profile
│   │   ├── Validators/           # FluentValidation rules
│   │   └── DependencyInjection.cs
│   │
│   ├── DigiBill.Infrastructure/  # EF Core, JWT, password hashing, file storage
│   │   ├── Data/
│   │   │   ├── ApplicationDbContext.cs
│   │   │   ├── Configurations/   # IEntityTypeConfiguration
│   │   │   └── Migrations/       # EF Core migrations
│   │   ├── Services/             # JwtTokenService, PasswordHasher, FileStorageService
│   │   └── DependencyInjection.cs
│   │
│   └── DigiBill.API/             # Web host
│       ├── Controllers/          # Auth / Suppliers / Bills / Payments / Dashboard
│       ├── Middleware/           # Global exception handler
│       ├── Filters/              # ValidationFilter
│       ├── Services/             # CurrentUserService (HttpContext-based)
│       ├── Properties/launchSettings.json
│       ├── wwwroot/uploads/      # Uploaded bill images
│       ├── appsettings.json
│       └── Program.cs
```

**Dependency direction** (no inward leak): `Domain ← Application ← Infrastructure ← API`.

---

## Prerequisites

1. **.NET 8 SDK** (or .NET 10 SDK — it can build net8.0 targets, since the .NET 8 runtime is present).
   <https://dotnet.microsoft.com/download/dotnet/8.0>
2. **SQL Server** — any edition works:
   - SQL Server Express (free)
   - SQL Server Developer (free for non-prod)
   - SQL Server LocalDB (lightweight, ships with Visual Studio)
3. **SQL Server Management Studio (SSMS)** — for inspecting the DB.
4. **EF Core CLI tool**:
   ```bash
   dotnet tool install --global dotnet-ef --version 8.0.10
   ```

---

## Configuration

### 1. Update the connection string

Open `src/DigiBill.API/appsettings.json` and adjust `ConnectionStrings:DefaultConnection`:

| Setup | Example connection string |
|-------|--------------------------|
| **Local SQL Server (Windows Auth)** | `Server=localhost;Database=DigiBillDb;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=true` |
| **SQL Server Express** | `Server=localhost\\SQLEXPRESS;Database=DigiBillDb;Trusted_Connection=True;TrustServerCertificate=True` |
| **LocalDB** | `Server=(localdb)\\MSSQLLocalDB;Database=DigiBillDb;Trusted_Connection=True` |
| **SQL Auth** | `Server=localhost;Database=DigiBillDb;User Id=sa;Password=YourStrong!Passw0rd;TrustServerCertificate=True` |

### 2. Replace the JWT secret

In `appsettings.json` change `Jwt:SecretKey` to a **random 64+ character string** before deploying. The default value will refuse to start.

```json
"Jwt": {
  "Issuer": "DigiBill",
  "Audience": "DigiBillClient",
  "SecretKey": "<a-very-long-random-secret>",
  "ExpiryMinutes": 1440
}
```

### 3. CORS

`Cors:AllowedOrigins` already permits the Vite dev URL (`http://localhost:5173`). Add your production origin before deploying.

---

## Run Locally

```bash
# 1. From the backend/ folder, restore packages
dotnet restore

# 2. Apply migrations (creates the DigiBillDb database)
dotnet ef database update --project src/DigiBill.Infrastructure --startup-project src/DigiBill.API

# 3. Run the API
dotnet run --project src/DigiBill.API
```

The API listens on **http://localhost:5050** by default. Swagger UI: **http://localhost:5050/swagger**.

> The API **also auto-runs `Migrate()` on startup**, so the DB will be created/updated on first launch. The explicit `dotnet ef database update` step is optional but recommended for prod.

---

## API Endpoints (high level)

All endpoints below require a `Bearer <token>` header except `/auth/register` and `/auth/login`.

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/register` | Shopkeeper signup |
| POST | `/api/auth/login` | Login (email or phone + password) |
| GET  | `/api/auth/me` | Current user profile |
| GET  | `/api/suppliers` | List suppliers (with totals & dues) |
| GET  | `/api/suppliers/{id}` | Supplier detail |
| POST | `/api/suppliers` | Create supplier |
| PUT  | `/api/suppliers/{id}` | Update supplier |
| DELETE | `/api/suppliers/{id}` | Soft-delete supplier (blocked if open bills) |
| GET  | `/api/bills` | Paged bill list (filters: search, supplier, status, date range) |
| GET  | `/api/bills/{id}` | Full bill (items + supplier) |
| POST | `/api/bills` | Create bill (items + totals computed server-side) |
| PUT  | `/api/bills/{id}` | Update bill |
| DELETE | `/api/bills/{id}` | Soft-delete bill |
| POST | `/api/bills/upload-image` | Upload a scanned image (multipart/form-data) |
| GET  | `/api/payments/by-bill/{billId}` | Payment history for a bill |
| POST | `/api/payments` | Record a payment (cash → returns OTP) |
| POST | `/api/payments/verify` | Verify an OTP for a cash payment |
| POST | `/api/payments/{id}/resend-otp` | Regenerate the OTP |
| DELETE | `/api/payments/{id}` | Delete payment (reverses if verified) |
| GET  | `/api/dashboard/summary` | All KPIs in one call |
| GET  | `/api/dashboard/monthly-trend` | Monthly expenditure trend |
| GET  | `/api/dashboard/supplier-spend` | Top suppliers by spend |
| GET  | `/api/dashboard/product-spend` | Top products by spend |
| GET  | `/api/dashboard/upcoming-dues` | Bills due within N days |
| GET  | `/health` | Health check |

### Standard response envelope

```json
{
  "success": true,
  "message": "OK",
  "data": { ... },
  "errors": null
}
```

### OTP flow (Two-Player Verification)

1. Shopkeeper records a **Cash** payment → API returns a 6-digit OTP and stores it on the payment (status: *AwaitingVerification*; bill balance not yet adjusted).
2. The shopkeeper reads the OTP to the supplier.
3. Either party submits the OTP via `/api/payments/verify` → server marks the payment verified and applies it to the bill balance.

OTPs expire after **10 minutes**; use `/resend-otp` to regenerate.

---

## Database Migrations

```bash
# Add a new migration after model changes
dotnet ef migrations add <Name> \
    --project src/DigiBill.Infrastructure \
    --startup-project src/DigiBill.API \
    --output-dir Data/Migrations

# Apply migrations
dotnet ef database update \
    --project src/DigiBill.Infrastructure \
    --startup-project src/DigiBill.API

# Revert to a previous migration
dotnet ef database update <PreviousMigrationName> \
    --project src/DigiBill.Infrastructure \
    --startup-project src/DigiBill.API
```

---

## Production / Deployment

### 1. Override settings via environment variables

```bash
ConnectionStrings__DefaultConnection="Server=...;Database=DigiBillDb;User Id=...;Password=...;TrustServerCertificate=True"
Jwt__SecretKey="<a-very-long-secret-from-vault>"
Cors__AllowedOrigins__0="https://digibill.example.com"
ASPNETCORE_ENVIRONMENT="Production"
```

### 2. Publish a self-contained build

```bash
dotnet publish src/DigiBill.API -c Release -o ./publish
```

### 3. Host options

* **IIS / Windows Service** — `dotnet publish` and point IIS at the publish folder.
* **Docker** — add a `Dockerfile` (sample below) and deploy anywhere container runs.
* **Azure App Service / AWS Elastic Beanstalk** — works with default publish output.

**Sample `Dockerfile`** (place next to `DigiBill.sln`):

```dockerfile
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY . .
RUN dotnet publish src/DigiBill.API -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app/publish .
EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080
ENTRYPOINT ["dotnet", "DigiBill.API.dll"]
```

---

## Architectural Notes

* **Multi-tenant by user** — every read/write is scoped by `UserId` resolved from the JWT (via `ICurrentUserService`). No data leaks across shopkeepers.
* **Soft delete** — entities inherit `BaseEntity.IsDeleted`. The user entity uses a `HasQueryFilter`; other entities filter manually inside services to keep ownership checks explicit.
* **Server-authoritative totals** — bill subtotals/totals are recomputed in `BillService` from line items, so the client can't fabricate balances.
* **Concurrency / consistency** — payments mutate the parent `Bill.AmountPaid` & `PaymentStatus` atomically within a single `SaveChangesAsync`.
* **Validation order** — `ValidationFilter` → controller → service. Service-layer guards (e.g. "amount > due") run regardless of client-side validation.
* **Future-proof OTP** — `OtpService` logic lives inside `PaymentService` today; swap to Twilio/MSG91 by injecting a notification provider — no controller change required.

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `Cannot open server '.' requested by the login` | Update `DefaultConnection` to your SQL Server instance name. |
| `A network-related or instance-specific error occurred` | Make sure the SQL Server service is running and TCP/IP is enabled (SQL Server Configuration Manager). |
| `Login failed for user` | Wrong credentials — switch to `Trusted_Connection=True` or check SQL auth password. |
| `Jwt:SecretKey is not configured` | Set a value in `appsettings.json` or env var. |
| CORS blocked in browser | Add the frontend origin to `Cors:AllowedOrigins`. |
| Migration warnings about query filters | Cosmetic — global filter on `User` triggers them; not blocking. |

---

## License

For educational use under the DigiBill academic project (Netaji Subhash Engineering College, 2025).
