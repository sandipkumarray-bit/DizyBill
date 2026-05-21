# DigiBill — Frontend (React + Vite)

A modern, responsive web client for **DigiBill** — Invoice Digitization & Supplier Ledger Management for small retailers (Kirana stores).

---

## Tech Stack

| Layer | Tech |
|-------|------|
| Framework | **React 18** |
| Build tool | **Vite 5** |
| Routing | React Router v6 |
| HTTP | Axios (with JWT interceptor) |
| Forms | React Hook Form |
| Notifications | react-hot-toast |
| Charts | Recharts |
| OCR | Tesseract.js (lazy-loaded only when scanning) |
| Styling | Tailwind CSS + custom utility classes |
| Icons | lucide-react |
| Date utilities | date-fns |

---

## Project Structure

```
frontend/
├── index.html
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── .env.example
├── public/
│   └── favicon.svg
└── src/
    ├── main.jsx                  # React + Router + AuthProvider bootstrapping
    ├── App.jsx                   # Route table + Public/Private guards
    │
    ├── api/                      # Axios client + per-resource API modules
    │   ├── client.js             # baseURL, JWT injection, error unwrapping
    │   ├── auth.js
    │   ├── suppliers.js
    │   ├── bills.js
    │   ├── payments.js
    │   └── dashboard.js
    │
    ├── context/
    │   └── AuthContext.jsx       # token + user persistence, login/logout
    │
    ├── components/
    │   ├── layout/
    │   │   ├── AppLayout.jsx     # shell (sidebar + topbar + <Outlet/>)
    │   │   ├── Sidebar.jsx
    │   │   └── Topbar.jsx
    │   └── ui/
    │       ├── PageHeader.jsx
    │       ├── Spinner.jsx
    │       ├── Modal.jsx
    │       ├── ConfirmDialog.jsx
    │       ├── EmptyState.jsx
    │       └── StatusBadge.jsx
    │
    ├── pages/
    │   ├── auth/
    │   │   ├── LoginPage.jsx
    │   │   └── RegisterPage.jsx
    │   ├── dashboard/
    │   │   └── DashboardPage.jsx       # KPIs + charts + upcoming dues
    │   ├── suppliers/
    │   │   ├── SuppliersPage.jsx
    │   │   ├── SupplierDetailPage.jsx
    │   │   └── SupplierFormModal.jsx
    │   ├── bills/
    │   │   ├── BillsPage.jsx           # list / filter / paginate
    │   │   ├── BillFormPage.jsx        # create+edit, line items, OCR
    │   │   └── BillDetailPage.jsx      # view + payments + OTP verify
    │   ├── settings/
    │   │   └── SettingsPage.jsx
    │   └── NotFoundPage.jsx
    │
    ├── utils/format.js           # currency / date helpers
    ├── constants/index.js        # enums shared with backend
    └── styles/index.css          # Tailwind layers + component classes
```

---

## Features

### Authentication
* JWT-based login / register
* Token persisted in `localStorage`; auto-attached on every request
* Auto-logout on 401; profile re-validation on app start

### Dashboard
* **KPIs**: Monthly spend, total outstanding, bill count
* **Monthly trend** line chart (last 6 months)
* **Top suppliers** pie chart
* **Top products** bar chart
* **Upcoming dues** — bills nearing/past due date

### Suppliers
* List with search and total spent / outstanding per supplier
* Add / edit modal
* Supplier detail page with their bills

### Bills
* Paged list with search, supplier, status & date-range filters
* **Create / edit**: supplier picker, line items table, computed totals
* **OCR scan**: upload an invoice photo → Tesseract.js extracts the total + date and pre-fills the form
* **Detail**: line items, payment history, scanned image preview, delete

### Payments
* Record payments inline from the bill detail page
* Multiple methods (Cash / UPI / Bank / Cheque / Other)
* **Two-player OTP verification** for cash payments
  * Server generates a 6-digit OTP on cash payment
  * Shopkeeper reads OTP to supplier → either party verifies
  * Bill balance only adjusts after verification
  * Resend / regenerate OTP supported

### UX touches
* Toast notifications for every action
* Form validation with friendly errors
* Empty / loading / refreshing states everywhere
* Full keyboard support (ESC closes modals)
* Mobile-responsive layout (Tailwind breakpoints)

---

## Prerequisites

* **Node.js 18+** (LTS recommended) and **npm 9+**.

---

## Configuration

Copy `.env.example` to `.env` and adjust if needed:

```env
# Base URL of the DigiBill backend API
VITE_API_BASE_URL=http://localhost:5050/api

# Host root used to resolve uploaded image URLs returned by the API
VITE_API_HOST=http://localhost:5050
```

---

## Run Locally

```bash
# Install dependencies
npm install

# Start the Vite dev server (default port 5173)
npm run dev
```

Open <http://localhost:5173>. **The backend API must be running at `VITE_API_BASE_URL` (default `http://localhost:5050`).**

---

## Production Build

```bash
# Output goes to dist/
npm run build

# Optional: preview the production build locally
npm run preview
```

The `dist/` folder is a fully static SPA — host it anywhere:

| Target | Notes |
|--------|-------|
| **Nginx / Apache** | Serve `dist/` as a static site. Add an SPA-fallback rewrite so all unknown paths return `index.html`. |
| **Vercel / Netlify / Cloudflare Pages** | Set build command `npm run build`, output dir `dist`. Add a redirect rule: `/* → /index.html (200)`. |
| **Azure Static Web Apps** | Same as above; commit a `staticwebapp.config.json` if needed. |
| **Docker (nginx)** | See sample Dockerfile below. |

### Sample Nginx config

```nginx
server {
  listen 80;
  root /usr/share/nginx/html;
  location / {
    try_files $uri /index.html;
  }
}
```

### Sample `Dockerfile`

```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY ./nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

---

## CORS

The backend ships with `Cors:AllowedOrigins` allowing `http://localhost:5173`. Add your production origin to the backend's `appsettings.json` before deploying.

---

## Common Issues

| Symptom | Fix |
|---------|-----|
| Network errors / `ERR_CONNECTION_REFUSED` | Backend not running, or `VITE_API_BASE_URL` is wrong. |
| 401 immediately after login | Backend `Jwt:SecretKey` changed — clear `localStorage` and log in again. |
| CORS blocked in browser console | Add the frontend origin to backend `Cors:AllowedOrigins`. |
| Image preview broken | `VITE_API_HOST` must point to the backend root (no `/api` suffix). |
| OCR is slow on first scan | Tesseract loads its WASM/training data on first use (~few MB). Subsequent scans are fast. |
| Refresh on `/bills/xyz` shows 404 | Add an SPA fallback rewrite (see deployment section). |

---

## Scripts

| Command | What it does |
|---------|--------------|
| `npm run dev`     | Start Vite dev server (HMR) |
| `npm run build`   | Build static production bundle into `dist/` |
| `npm run preview` | Preview the production bundle locally |
| `npm run lint`    | ESLint check (zero warnings allowed) |

---

## License

Educational use under the DigiBill academic project (Netaji Subhash Engineering College, 2025).
