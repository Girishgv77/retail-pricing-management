# 6. Source Code and Local Runbook

## Repository structure

```text
retail-pricing-management/
├── backend/
│   ├── src/
│   │   ├── models.ts       # Mongoose schemas and indexes
│   │   ├── seed.ts         # Demo store/product/pricing data
│   │   └── server.ts       # Express API and case-study workflows
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.tsx        # SPA screens and interactions
│   │   ├── api.ts         # RTK Query endpoints and types
│   │   ├── store.ts       # Redux store configuration
│   │   └── main.tsx       # React entry point
│   └── package.json
├── docs/                  # Architecture and implementation documentation
├── sample-pricing.csv
├── docker-compose.yml
└── README.md
```

## Prerequisites

- Node.js 20 or later (recommended).
- npm.
- MongoDB running locally or a MongoDB connection string.
- Git for source control.

Docker is optional. If MongoDB Server is already installed and running locally, use that service; Docker is not required.

## 1. Configure backend

Open a terminal in the repository root:

```powershell
cd backend
Copy-Item .env.example .env
```

Ensure `backend/.env` contains a connection string for your local MongoDB:

```env
PORT=4000
MONGODB_URI=mongodb://127.0.0.1:27017/retail_pricing_demo
UPLOAD_DIR=uploads
CORS_ORIGINS=http://localhost:5173
```

Install dependencies and seed demo data if needed:

```powershell
npm install
npm run seed
npm run dev
```

The API should start at `http://localhost:4000`.

## 2. Start frontend

Open a second terminal at the repository root:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## 3. Verify API

```powershell
Invoke-RestMethod http://localhost:4000/api/health
Invoke-RestMethod http://localhost:4000/api/stores
```

## 4. Demo workflow

1. Open the Upload pricing tab and select `sample-pricing.csv` from the repository root.
2. Choose Preview and validate; review valid/invalid counts and the first 20 rows.
3. Choose Confirm and import; review partial-success counts in Upload history.
4. Open Pricing records and filter by country, store, SKU, product, effective date, status or price range.
5. Open Analytics and inspect store/pricing counts by country, records by currency and effective-month trend.
6. Edit a price, open its History, and verify the incremented version and audit record in MongoDB Compass.
7. Test concurrency by submitting the same record version twice: first update should succeed; second should return HTTP 409.

## Environment and secrets

- Do not commit `.env`, credentials, database dumps, uploaded files or `node_modules`.
- `.env` and runtime upload files are excluded by `.gitignore`.
- Keep `.env.example` in the repository with placeholder/local values only.

## Build checks

Run these before submission:

```powershell
cd backend
npm run build
```

In a separate terminal:

```powershell
cd frontend
npm run build
```

Record the actual results in the submission. Do not claim a build passed unless you ran it successfully on the final source revision.


### Backfill country for existing stores

If the database was seeded before the country field was introduced, run:

```bash
cd backend
npm run migrate:countries
```

The migration derives missing country display names from each store's ISO `countryCode`, creates missing country master records, and backfills a basic pricing lifecycle status for legacy pricing records. Verify the output and inspect both `countries` and `stores` collections in MongoDB Compass. The country dropdown is populated from the `countries` master collection.


## Demo seed dataset

The current demo seed creates 5 countries, 25 stores (5 per country), and exactly 5 distinct SKUs per store. It creates 4 effective-date snapshots per store/SKU pair, for 500 pricing documents. The sample CSV contains 125 rows (one current-month price for each store/SKU pair). Run the seed only against the dedicated demo database; it removes obsolete Australia demo stores and stale product/pricing rows from the deterministic demo catalogue.
