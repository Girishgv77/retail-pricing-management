# Retail Pricing Management

[![Build and test](https://github.com/Girishgv77/retail-pricing-management/actions/workflows/ci.yml/badge.svg)](https://github.com/Girishgv77/retail-pricing-management/actions/workflows/ci.yml)

A full-stack single-page application for retail pricing feed ingestion, pricing search, price maintenance and optimistic concurrency control.

## Documentation

The architecture and implementation documentation is in [`docs/`](docs/):

1. [Context Diagram](docs/01-context-diagram.md)
2. [Solution Architecture](docs/02-solution-architecture.md)
3. [Design Decisions](docs/03-design-decisions.md)
4. [Non-Functional Requirements](docs/04-non-functional-requirements.md)
5. [Assumptions, Scope and Limitations](docs/05-assumptions-and-scope.md)
6. [Source Code and Local Runbook](docs/06-source-code-and-runbook.md)
7. [Data Integrity, Duplicate Feeds and Conflict Handling](docs/07-data-integrity-and-conflict-handling.md)
8. [Analytics and Country Data Model](docs/08-analytics-and-data-model.md)

The diagrams use Mermaid and render directly in GitHub Markdown.


## Application screenshots

Screenshots are stored in [`screenshots/`](screenshots/). Capture these from the running application using safe sample data and add the resulting PNG files before final submission:

| Screen | Screenshot |
|---|---|
| Pricing dashboard | `screenshots/pricing-dashboard.png` |
| CSV upload | `screenshots/csv-upload.png` |
| Upload history | `screenshots/upload-history.png` |
| Edit/conflict feedback (optional) | `screenshots/edit-price-conflict.png` |

See [`screenshots/README.md`](screenshots/README.md) for capture guidance. No mock or generated UI images are presented as real application screenshots.

## Technology stack

- **Frontend:** React 18, TypeScript, Vite, Material UI, Redux Toolkit, RTK Query and Recharts.
- **Backend:** Node.js, Express, TypeScript, Multer, csv-parse, Zod, Helmet and express-rate-limit.
- **Database:** MongoDB with Mongoose.

## Application capabilities

- Apply baseline HTTP security headers and per-IP API/upload rate limits (in-memory demo limiter; use a shared store in a multi-instance deployment).
- Upload CSV feeds with the required columns: `Store ID, SKU, Product Name, Price, Date`.
- Validate rows and support partial success; invalid rows are included in the upload job error summary.
- Persist upload job history.
- Maintain a country master and 25 demo stores (five stores in each of five countries), with exactly five distinct products assigned to every store, country-aware store autocomplete and a Country column in pricing results.
- Search pricing by country, store, SKU, product name, effective-date range, lifecycle status and price range; free-text filters are debounced.
- View an Analytics page with bordered KPI cards and country/store, pricing volume, currency record-count and effective-month charts.
- Inspect pricing audit history and use version-based optimistic concurrency for price edits.
- Model active, scheduled and expired effective-date pricing records.
- Use server-side pagination.
- Edit a price with version-based optimistic concurrency control (`409 Conflict` for stale versions).
- Create a pricing audit record after a successful price update (the demo write is not transactional).
- Provide a responsive Material UI workspace, CSS Grid layouts (without the deprecated MUI Grid component), loading and empty states, and top-center auto-closing Snackbar notifications.

- Keep the frontend organized into focused components for the header, dashboard stats, pricing search/table, CSV upload, upload history, edit dialog and toast notifications. Shared TypeScript interfaces and types live in `frontend/src/types/index.ts`.
- Use a reusable `useDebounce<T>` hook for free-text search filters; the default delay is 400 ms and pending timers are cleaned up when values change or the component unmounts.
- Reject duplicate pricing keys within a single CSV file; preserve existing database records on repeat uploads through insert-only semantics.
- Protect price edits with an atomic version check and return `409 Conflict` for stale updates.

## Frontend structure

```text
frontend/src/
├── components/
│   ├── AppHeader.tsx
│   ├── AnalyticsPage.tsx
│   ├── DashboardStats.tsx
│   ├── EditPriceDialog.tsx
│   ├── PageIntro.tsx
│   ├── PricingSearchPanel.tsx
│   ├── PricingTable.tsx
│   ├── ToastMessage.tsx
│   ├── UploadHistoryPanel.tsx
│   └── UploadPanel.tsx
├── hooks/
│   └── useDebounce.ts
├── App.tsx
├── api.ts
├── main.tsx
└── store.ts
```

`App.tsx` acts as the page/container: it owns application state, calls RTK Query hooks and passes data/callbacks into presentational components. `useDebounce` is generic and can be reused for other values beyond search strings.

## Run locally

See [Local Runbook](docs/06-source-code-and-runbook.md) for the complete Windows/PowerShell instructions. Docker is optional; an existing local MongoDB service can be used.

Quick start, assuming MongoDB is running:

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run seed
npm run dev
```

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Backend API: `http://localhost:4000`. Set `VITE_API_BASE_URL` in `frontend/.env` only when the API is hosted elsewhere.

## Tests and continuous integration

GitHub Actions runs frontend unit tests and a production build, backend unit tests and a TypeScript build, plus a repository hygiene check on pushes to `main` and pull requests. Run the test suites locally with `npm test` in both `frontend/` and `backend/`.

## Demo data

A sample feed is provided in [`sample-pricing.csv`](sample-pricing.csv).

## Scope and production considerations

This is a production-oriented case-study reference, not a certified production deployment. The CSV importer still runs synchronously in the API process; uploaded files are temporarily stored locally; identity is a hardcoded `demo-user`; OIDC/RBAC, a durable queue, object storage, transactional audit writes, production telemetry, HA and backup/DR are not included. Review the NFR status matrix before describing this as production-ready.

## Security

Do not commit `.env`, credentials, database dumps, uploaded files or `node_modules`. The `.gitignore` excludes environment files and runtime upload contents; only `.env.example` templates are allowed. CI checks tracked files for common secret and local-artifact filenames. If a secret was committed previously, removing the file is not enough: rotate the exposed credential and clean the Git history if needed.

## Store search and performance

The store filter uses a debounced MUI Autocomplete backed by `GET /api/stores?search=<term>&limit=20`. The API returns at most 20 matching stores (maximum limit 50), matches store ID or store-name prefixes, and returns the total store count separately. A selected store remains selected even when the autocomplete result page changes. This avoids downloading the complete store catalogue into the browser. The API requires at least two characters for a non-empty search.

The CSV importer preloads the distinct store metadata referenced by a feed in one database query rather than looking up a store for every row. Pricing search escapes user-provided regular-expression characters before constructing MongoDB filters.


## Country and store filtering

- Store documents persist both a human-readable `country` (for example, `India`) and ISO `countryCode` (for example, `IN`), alongside the store name, currency and timezone.
- The country filter is populated from the `countries` master collection. Selecting a country narrows the server-side store autocomplete and pricing results.
- Store autocomplete remains server-side and capped at 20 results by default (50 maximum), searching store ID or store-name prefixes.
- Pricing results include the store's country, displayed in the Country column. Country filtering is applied by the API, not only in the browser.
- Existing databases can backfill the new `country` field using `cd backend && npm run migrate:countries`. This uses each store's existing ISO country code. Review the migration output before relying on the country filter.
- The demo seed contains 5 countries, 25 stores (5 per country), 5 shared product master records and exactly 5 distinct products per store. Four effective-date snapshots are generated per store/product combination, giving 500 pricing records. The seed removes obsolete Australia demo stores and obsolete product/pricing rows for its deterministic demo catalogue; do not run it against a production database. `sample-pricing.csv` contains 125 rows: one current-month row for each store/product combination.
