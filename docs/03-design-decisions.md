# 3. Design Decisions

This document explains why the current implementation uses its selected technologies and patterns, along with trade-offs and production considerations.

| Decision | Rationale | Trade-off / consideration |
|---|---|---|
| React SPA | Interactive upload, search, history and edit experience; reusable components | Client-side bundle and state must be managed |
| TypeScript | Static typing across frontend and backend; improves refactoring and maintainability | Requires type definitions and build-time checks |
| Vite | Fast local development and straightforward SPA build | Production hosting/CDN configuration is still required |
| Material UI | Consistent accessible UI components, responsive layout, theme, dialogs, tables and feedback components | Theme and bundle customization may be needed |
| Debounced text search (400 ms) | Waits until the user pauses typing before requesting SKU/product-name matches, reducing unnecessary API traffic | Results are intentionally delayed briefly; server-side filtering and pagination remain authoritative |
| Snackbar toast feedback | Gives users transient success, warning and error feedback after uploads and edits without interrupting their workflow | Important validation details remain visible in the upload history as well |
| Redux Toolkit + RTK Query | Central API layer, request lifecycle, caching and tag-based invalidation | Server state and local UI state should not be mixed unnecessarily |
| Node.js + Express | Lightweight REST API and shared TypeScript/JavaScript ecosystem | Requires disciplined module boundaries and error handling |
| MongoDB + Mongoose | Document persistence, Decimal128, schema definitions and convenient Node integration | Relational reporting and complex joins may favor a relational database |
| Decimal128 for price | Avoids binary floating-point representation for stored decimal amounts | API serialization and currency-specific precision rules must be handled |
| Store + SKU + effective date as business key | Identifies a price for a product at a store for a date | Business must confirm whether multiple price types/channels/currencies need to be part of the key |
| Unique compound index | Enforces uniqueness at the database level, including concurrent requests | Index creation and duplicate-data migration must be managed |
| Server-side pagination | Avoids returning the full pricing dataset to the browser | Offset pagination becomes less efficient at very deep page numbers |
| Version-based optimistic concurrency | Detects stale edits without holding locks while users view records | A conflict requires user review; current implementation uses record-level conflicts |
| Partial-success CSV import | One invalid row does not block all valid rows; repeated business keys within one file are rejected, while existing database keys remain unchanged on re-import | Requires clear error reporting and confirmation that insert-if-absent is the intended business policy |
| Modular monolith | Simple local setup and deployment for the case-study scope | High-volume ingestion may need independent workers/services later |

## Frontend interaction behavior

- SKU and product-name filters are debounced by 400 ms before RTK Query receives updated search parameters. Store selection applies immediately.
- Pricing results continue to use server-side pagination; debounce reduces request frequency but does not move filtering or large datasets into the browser.
- Material UI Snackbar notifications communicate upload outcomes, validation warnings, save success and update conflicts. Loading indicators and empty states make asynchronous states explicit.

## Important implementation-specific behavior

1. CSV upload uses `csv-parse/sync` and processes rows sequentially in the API process.
2. Upload size is limited to 10 MB by Multer.
3. The current filename validation checks the `.csv` extension; production should also inspect content, enforce authorization and scan uploads.
4. Pricing upsert uses `$setOnInsert`. If the same `{storeId, sku, effectiveDate}` already exists in MongoDB, the existing price is not overwritten by a repeated feed. Repeated keys within one CSV are reported as failed rows; the first occurrence is processed. This is currently an insert-if-absent policy, not a feed-replacement policy.
5. The API returns the latest 50 upload jobs.
6. Pricing search uses offset pagination and regex matching for SKU/product name.
7. The price update checks `version` in the atomic update filter and increments it on success.
8. The audit document is created after the price update, without a transaction in the current code.
9. The current user identity is hardcoded as `demo-user`; it is not production authentication.

## Alternatives considered for a production evolution

- Background processing: object storage + durable queue + worker pool for large files.
- Audit consistency: MongoDB transaction for pricing and audit writes, or an outbox pattern where appropriate.
- Pagination: cursor/keyset pagination for deep or frequently changing datasets.
- Search: escaped/normalized search input, indexed exact/prefix search, or a dedicated search service if fuzzy search becomes a requirement.
- Authentication: OIDC/OAuth 2.0 identity provider and server-side RBAC/store-scope enforcement.
- Architecture: extract ingestion worker or other independently scaling capabilities only when workload and operational maturity justify it.


## Store selection for large catalogues

The UI uses MUI `Autocomplete` rather than a native select. Store search is debounced in the client and performed by the API, which returns a bounded result set (20 by default, 50 maximum) and a separate total count. Search is by store ID or store-name prefix. This prevents the browser from downloading and rendering all stores and keeps the selection usable as the catalogue grows.

## Query and import efficiency

The CSV importer resolves all distinct store IDs in one query and reuses the returned currency metadata while processing rows. The demo seed maintains 5 countries, 25 stores (five per country), 5 distinct products per store and 500 effective-date pricing records (four snapshots per store/product combination). It removes obsolete Australia demo stores and obsolete product/pricing rows within its deterministic demo catalogue; it must not be run against production data. Search input is escaped before it is used in a MongoDB regular expression so user-entered metacharacters are treated literally.


## Country-aware store and pricing search

Country metadata is maintained in a dedicated `countries` master collection and referenced logically by each Store document using ISO country code; Store also persists the display country name for efficient filtering and display. The country dropdown is loaded from the country master. The API applies country filtering to both store autocomplete and pricing queries. Pricing rows are enriched with country metadata for display in the table; country is not redundantly stored on every pricing record, so store metadata remains the source of truth. Existing store documents are backfilled from their ISO country code by `npm run migrate:countries`.

## Analytics and bordered dashboard cards

The Analytics page requests server-side aggregates rather than downloading pricing records and grouping them in the browser. It charts store counts by country, pricing record counts by country, record counts by currency, and records by effective month. Monetary values from different currencies are never added together. Dashboard and chart cards use visible borders for consistent visual grouping.
