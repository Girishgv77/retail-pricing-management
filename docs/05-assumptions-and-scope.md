# 5. Assumptions, Scope and Limitations

## Business assumptions

1. Each incoming CSV contains the required columns: `Store ID`, `SKU`, `Product Name`, `Price`, `Date`.
2. A store must already exist in the store master before a pricing row for that store can be imported.
3. SKU is the product identifier in this MVP. Product name is stored as descriptive data.
4. A pricing record is uniquely identified by `{storeId, sku, effectiveDate}`.
5. A store has a configured country, currency and timezone; imported prices use that store's currency.
6. Price must be numeric and non-negative. More complete currency-specific decimal precision rules require business confirmation.
7. Partial success is acceptable: valid rows are persisted while invalid rows are reported.
8. The current re-import behavior is insert-if-absent because the upload uses `$setOnInsert`. A duplicate business key later in the same CSV is reported as a failed row; an existing database key is left unchanged on re-import. Whether a later feed should replace an existing price is a business decision that must be confirmed.
9. The CSV demo contract accepts ISO calendar dates in `YYYY-MM-DD` format and non-negative prices with at most two decimal places. Country/currency-specific minor-unit rules and timezone/effective-date semantics still require business confirmation.
10. Price edits are record-level changes; any stale version is rejected and requires the user to refresh and review.

## Technical assumptions

1. The MVP runs as a single Express process connected to a MongoDB instance.
2. The CSV file is small enough for synchronous parsing within the request; current upload limit is 10 MB.
3. The current frontend and backend are developed locally and communicate with the configured API base URL. Analytics aggregates are counts by currency; they are not cross-currency monetary totals.
4. `demo-user` is a placeholder identity and does not represent an authenticated user.
5. Store and product master data are seeded or maintained separately from the upload flow.

## Implemented scope

- React single-page application with pricing, analytics, upload and upload-history views.
- Country master, six-country/five-store-per-country seed catalogue, country-aware autocomplete and Country column.
- Country and currency record-count analytics charts; lifecycle summary for active, scheduled and expired pricing.
- Pricing audit-history endpoint and UI; advanced server-side date/status/price filters.
- CSV preview before import (full-file validation, first 20 rows displayed), strict required headers, row-level validation and partial success.
- Store existence check and product/pricing upsert.
- Upload job persistence and latest-upload history.
- Pricing search by country, store, SKU, product name, effective-date range, status and min/max price.
- Server-side offset pagination.
- Price editing using version-based optimistic concurrency.
- Price audit record creation after successful price update.
- MongoDB persistence for stores, products, pricing, upload jobs and audit records.

## Out of scope / not implemented in the MVP

- Production identity provider, login, RBAC and store-level authorization. Baseline Helmet headers and per-IP rate limiting are included, but these do not replace authentication or edge/WAF controls.
- Automated feed delivery from store systems or third-party integrations.
- Object storage, durable queue, background worker pool and resumable uploads.
- Production malware scanning and content-signature validation for uploaded files.
- Transactional guarantee between pricing update and audit insertion.
- Audit retention policy and atomic audit/pricing consistency (the demo exposes recent history but writes audit separately).
- Production-grade localization, currency conversion and country-specific tax/pricing rules.
- Distributed tracing, centralized metrics/logging and alerting. Basic per-IP rate limiting is included but uses in-memory state.
- API integration, end-to-end, load and security test suites; CI currently runs focused unit tests and build verification but does not deploy the application.
- Multi-region deployment, database sharding and disaster-recovery runbooks.

## Known implementation limitations to disclose

- Upload processing is synchronous and sequential; large imports can occupy an API request for too long.
- `$setOnInsert` means re-uploading an existing business key does not replace the stored price.
- Upload preview and processing enforce extension, size, row-count, CSV structure and row validation; malware scanning and file-signature/content inspection are not included.
- The API uses a hardcoded `demo-user`; CORS is environment-configurable. The in-memory rate limiter is not shared across multiple API instances.
- The update endpoint reads the current record, performs an atomic version-conditional update, then writes the audit record separately. If audit insertion fails after the price update, the price may already be changed while the request reports an error. A transaction/outbox design is recommended for production.
- Current search uses escaped regex filters and offset pagination; performance must be validated with realistic data volumes. Deep pagination should move to keyset pagination if needed.
- Currency-specific minor-unit precision, FX policy and timezone-aware activation rules require business confirmation before production.
