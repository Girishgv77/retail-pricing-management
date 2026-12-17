# 2. Solution Architecture

## 2.1 Architecture style

The implementation is a **three-tier, modular-monolith MVP**:

1. Presentation tier: React single-page application.
2. Application/API tier: Node.js + Express REST API.
3. Data tier: MongoDB accessed through Mongoose.

The backend is one deployable process. Its route handlers currently contain the application workflows; a production refactor could separate routes, services, repositories and validators into dedicated modules without changing the overall architecture.

## 2.2 Component architecture

```mermaid
flowchart TB
    subgraph Browser[Browser - Presentation Tier]
      UI[React SPA]
      MUI[Material UI components]
      RTK[Redux Toolkit store]
      RTKQ[RTK Query API layer]
      CHARTS[Recharts analytics]
      UI --> MUI
      UI --> CHARTS
      UI --> RTKQ
      RTKQ --> RTK
    end

    subgraph Server[Node.js - Application Tier]
      EXPRESS[Express app / REST routes]
      MULTER[Multer upload middleware\n10 MB / 50k rows]
      CSV[CSV parser + row validation]
      PRICE[Pricing search and update logic]
      ANALYTICS[Country and pricing analytics]
      PREVIEW[CSV preview and validation]
      AUDIT[Price audit creation]
      EXPRESS --> MULTER
      MULTER --> CSV
      EXPRESS --> PRICE
      EXPRESS --> ANALYTICS
      EXPRESS --> PREVIEW
      PRICE --> AUDIT
    end

    subgraph Data[Data Tier]
      MONGO[(MongoDB)]
      COUNTRIES[(countries)]
      STORES[(stores)]
      PRODUCTS[(products)]
      PRICINGS[(pricings)]
      JOBS[(uploadjobs)]
      AUDITS[(pricingaudits)]
      MONGO --- COUNTRIES
      MONGO --- STORES
      MONGO --- PRODUCTS
      MONGO --- PRICINGS
      MONGO --- JOBS
      MONGO --- AUDITS
    end

    RTKQ <-->|HTTP JSON / multipart| EXPRESS
    CSV --> MONGO
    PRICE --> MONGO
    AUDIT --> MONGO
```

## 2.3 Main workflows

### A. CSV upload and persistence

```mermaid
sequenceDiagram
    actor User
    participant SPA as React SPA
    participant API as Express API
    participant Parser as CSV parser / validator
    participant DB as MongoDB

    User->>SPA: Select CSV
    SPA->>API: POST /api/uploads/preview (multipart file)
    API->>Parser: Parse and validate complete CSV
    API-->>SPA: Preview summary + first 20 rows
    User->>SPA: Confirm import
    SPA->>API: POST /api/uploads (multipart file)
    API->>API: Check file presence, .csv extension, 10 MB and 50,000 row limits
    API->>DB: Create UploadJob (PROCESSING)
    API->>Parser: Parse rows
    loop Each CSV row
      Parser->>Parser: Validate required fields, price and date
      Parser->>DB: Verify store exists
      alt Valid row and known store
        Parser->>DB: Upsert product and pricing record
      else Invalid row
        Parser->>Parser: Add row number and error message
      end
    end
    API->>DB: Update UploadJob totals, status and row errors
    API-->>SPA: 201 + upload job summary
    SPA-->>User: Show imported / failed counts
```

**Current implementation details:** `POST /api/uploads` uses Multer with a 10 MB file-size limit, `csv-parse/sync` to parse the file, validates rows sequentially, checks the store, upserts product/pricing data, updates an upload-job document and removes the temporary file. Partial success is supported. The preview endpoint validates the complete file and returns a summary plus the first 20 rows before the user confirms import. The import endpoint re-parses and revalidates the file rather than trusting preview output. Processing remains synchronous and sequential in the API request; this is intended for a demonstration feed, not large production imports.

### B. Search and pagination

```mermaid
sequenceDiagram
    actor User
    participant SPA as React SPA / RTK Query
    participant API as Express API
    participant DB as MongoDB
    User->>SPA: Enter store, SKU or product filters
    SPA->>API: GET /api/pricing?page=0&size=10&...
    API->>API: Build filter and constrain page size
    API->>DB: find(filter), sort, skip, limit
    API->>DB: countDocuments(filter)
    DB-->>API: Page items + total count
    API-->>SPA: {items, page, size, total}
    SPA-->>User: Render pricing table and page controls
```

The API supports country, store ID, SKU, product name, from-date, to-date, lifecycle status and price range filters. Price-range filtering requires a country or store scope so values from different currencies are not compared. Page size is constrained to a maximum of 100. The current implementation uses offset pagination (`skip` / `limit`).

### C. Price update and concurrency check

```mermaid
sequenceDiagram
    actor User
    participant SPA as React SPA
    participant API as Express API
    participant DB as MongoDB
    User->>SPA: Edit price
    SPA->>API: PATCH /api/pricing/:id {price, version}
    API->>API: Validate price and positive integer version
    API->>DB: Read current record for old price
    API->>DB: Atomic update where _id and version match; increment version
    alt Version matched
      DB-->>API: Updated document
      API->>DB: Create pricing audit record
      API-->>SPA: 200 updated record
    else Version did not match
      DB-->>API: No document matched
      API-->>SPA: 409 Conflict
    end
    SPA-->>User: Show success or ask user to refresh/review
```

The conditional `findOneAndUpdate` makes the version comparison and price update a single atomic document operation. The audit write currently happens after the price update and is not wrapped in a MongoDB transaction; see the limitations and production improvements.

## 2.4 Data model

| Collection | Key fields | Purpose |
|---|---|---|
| `countries` | `_id` (ISO country code), `countryName`, `currencyCode`, `timezone`, `status` | Country master |
| `stores` | `_id` (Store ID), `storeName`, `country`, `countryCode`, `currencyCode`, `timezone`, `status` | Store master and local currency/timezone context |
| `products` | `_id` (SKU), `productName` | Product master |
| `pricings` | `storeId`, `sku`, `productName`, `price` (Decimal128), `currencyCode`, `effectiveDate`, `effectiveUntil`, `status`, `version`, `updatedBy`, `updatedAt` | Store/SKU/effective-date price and lifecycle |
| `uploadjobs` | `fileName`, `status`, record counts, `errors`, `uploadedBy`, `createdAt` | Upload processing summary and row errors |
| `pricingaudits` | `pricingId`, `action`, `oldPrice`, `newPrice`, `actor`, `changedAt` | Price-change audit events |

### Indexes in the current model

- Unique compound index: `{ storeId: 1, sku: 1, effectiveDate: 1 }` on `pricings`.
- Supporting index: `{ storeId: 1, effectiveDate: -1 }`.
- Supporting index: `{ sku: 1, effectiveDate: -1 }`.
- Index on `storeId` and `sku` fields is also declared in the schema.
- `pricingaudits.pricingId` and `{ pricingId: 1, changedAt: -1 }` are indexed.
- Store country/name, country/status, and pricing lifecycle/effective-date indexes support filtering and analytics.

Indexes should be validated against actual query patterns and production data using query plans; additional indexes increase storage and write cost.

## 2.5 API surface

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Basic API health response |
| GET | `/api/countries` | Read active country master data |
| GET | `/api/stores` | Search stores with country scope and bounded autocomplete |
| GET | `/api/analytics` | Country, currency-count and effective-month analytics |
| POST | `/api/uploads/preview` | Validate CSV without writing pricing data; returns first 20 rows and summary |
| POST | `/api/uploads` | Upload and process a CSV file |
| GET | `/api/uploads` | Return the latest 50 upload jobs |
| GET | `/api/pricing` | Search and paginate pricing records |
| PATCH | `/api/pricing/:id` | Update price with version check |
| GET | `/api/pricing/:id/history` | Read latest pricing audit events |

## 2.6 Deployment view

For the case-study MVP, the SPA development server, Express API and MongoDB run locally. For production, deploy the SPA as static assets behind a CDN/web server, run multiple stateless API instances behind a load balancer, use a managed highly available MongoDB deployment, and move uploaded files to object storage. Large imports should be handled by durable queue-backed workers rather than in the API request process.
