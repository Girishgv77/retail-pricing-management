# Non-Functional Requirements – Retail Pricing Management

## 1. Scale and workload assumptions

- Initial estate: 3,000 stores across multiple countries.
- Demonstration seed: 5 countries × 5 stores = 25 stores, 5 distinct products per store (125 store/product combinations), 4 effective-date versions per combination (500 pricing records).
- Production workload must be sized from measured peak traffic, not the store count alone. Capacity planning must include daily feed volume, concurrent price editors, API request rate, retention, and reporting workloads.
- Prices are stored as MongoDB `Decimal128`; values from different currencies must never be summed or compared as if they shared one currency.

## 2. NFR catalogue

| Category | Requirement / target to validate | Design / mitigation | Current implementation status |
|---|---|---|---|
| Availability | Target 99.9% monthly availability for the production service | Multi-AZ application instances, MongoDB replica set, health checks, rolling deployment, tested recovery | Health endpoint exists; HA deployment is not included |
| Performance | Target p95 read API latency < 500 ms under agreed peak load; p95 write < 1 s excluding large imports | Indexed query patterns, bounded autocomplete, server-side pagination, aggregation endpoints, caching and load tests | Indexes, bounded store lookup, pagination and analytics aggregation exist; no measured SLO yet |
| Scalability | Support 3,000+ stores and growth in pricing history without returning full collections | Stateless API, pagination, country/store scoping, compound indexes, asynchronous import workers when volume requires | API-side filtering/pagination exists; imports still run synchronously |
| Data integrity | No duplicate `(storeId, sku, effectiveDate)` records; no silent lost update | Unique compound index, insert-only upsert for repeated feed keys, version-based optimistic concurrency, audit events | Unique index, insert-only upsert and version check exist |
| Consistency | Pricing change and its audit event must be committed together | MongoDB transaction on replica set or transactional outbox; reconciliation for failed events | Audit is currently written after price update; not atomic in standalone local MongoDB |
| Security | Authenticated access, least privilege, encrypted transport and secret management | OIDC/OAuth2, RBAC by country/store, TLS, secrets vault, MongoDB network restrictions, security headers, audit access | Demo identity is hardcoded; real authentication/RBAC/TLS deployment are not included |
| Privacy | Minimize personal data and retain audit evidence per policy | Store actor IDs, avoid personal data in feed logs, retention policy, encryption at rest, data classification | Demo actor is `demo-user`; retention and encryption depend on deployment |
| Import safety | Reject invalid schema, unsafe file size/type and malformed rows; never partially corrupt existing prices | File-size cap, CSV schema validation, row validation, duplicate detection, job state, bounded error reporting, retry-safe idempotency key | 10 MB cap, extension check, row validation and duplicate detection exist; preview, queue, idempotency key and object storage are not implemented |
| Resilience | Recover from transient DB/network errors without duplicate application | Retry with bounded exponential backoff, idempotency keys, dead-letter queue, health/readiness checks | Health endpoint exists; durable retries/queue are future work |
| Observability | Trace requests and imports; alert on failures, latency, conflicts and queue age | Structured JSON logs, request/correlation IDs, metrics, distributed tracing, dashboards and alert thresholds | Basic server logging and health endpoint only |
| Usability | Responsive, accessible UI with clear empty/loading/error states | MUI components, keyboard support, accessible labels, skeletons, confirmation for destructive actions | Responsive MUI interface, loading/empty/error states; formal accessibility audit pending |
| Compatibility | Supported current Chrome, Edge, Firefox and Safari; API versioning | Browser matrix, automated E2E tests, `/api/v1` versioning strategy | React/Vite SPA; formal browser/E2E matrix not included |
| Maintainability | Modular code, typed contracts, tests and automated quality gates | TypeScript, component boundaries, domain validation, CI, code review and migration scripts | TypeScript, unit tests and GitHub Actions build workflow included; broader integration/E2E coverage pending |
| Backup / DR | Define RPO/RTO with business owners (example target RPO 15 min, RTO 4 h) | Automated point-in-time backups, restore drills, cross-region recovery plan | Must be configured and tested in target infrastructure |
| Compliance | Country-specific retention, tax/currency and data-residency rules | Legal review, region-aware hosting, retention schedules and currency master governance | Country, currency and timezone master data modeled; jurisdictional compliance is not certified |

## 3. API and database performance strategy

1. Store autocomplete returns at most 20 results by default and 50 maximum. Search is prefix-based and requires two characters. It never downloads the entire store catalogue.
2. Pricing search is server-side and paginated. The API caps page size at 100.
3. Core indexes include the unique store/SKU/effective-date key, store/effective-date, SKU/effective-date, country/store-name, and pricing lifecycle status/effective date.
4. Query plans must be checked with MongoDB `explain('executionStats')` against production-like data. Case-insensitive regex searches may not fully use ordinary indexes; for larger catalogues, use normalized search fields or Atlas Search.
5. Analytics returns counts grouped by country and currency. It intentionally avoids cross-currency monetary totals. Any future monetary chart must normalize values using an approved FX source and an explicit valuation timestamp.
6. For deep pagination at much larger data volumes, replace `skip/limit` with cursor/range pagination using a stable compound sort key.

## 4. Import pipeline – production target

The current demo accepts a CSV up to 10 MB and processes it in the API process. For production:

- Upload to private object storage using a short-lived signed URL; verify content, extension, size and checksum.
- Create an import job with an idempotency key and enqueue a durable message.
- A worker streams the CSV, validates headers and rows, batches writes, and records row-level errors without holding an HTTP request open.
- Use insert-only or explicit update semantics selected by the business, never an accidental overwrite.
- Store a bounded error sample plus a downloadable error report in object storage.
- Support cancellation, retry, timeout, dead-letter handling, job ownership and progress polling.
- Reconcile imported, skipped, rejected and failed counts before marking a job complete.

## 5. Security controls required before production

- Integrate enterprise identity (OIDC/OAuth2); remove `demo-user` and derive the actor from a verified token.
- Enforce role and scope on every API endpoint (global admin, country manager, store manager, read-only auditor).
- Add rate limiting, Helmet/security headers, request IDs, strict origin configuration and TLS termination.
- Validate all path/query/body inputs; cap request sizes and reject unknown CSV headers according to a documented compatibility policy.
- Use separate least-privilege database users, network allowlists, encrypted backups and secret rotation.
- Define audit retention, access review, vulnerability scanning, dependency updates and incident response.

## 6. Test and acceptance strategy

- Unit tests: CSV validation, date boundaries, duplicate identity, price range validation, currency handling, version conflicts and country/store scoping.
- Integration tests: MongoDB indexes, upload partial success, retry/idempotency, history, analytics aggregation and concurrent edits.
- E2E tests: country filter → store autocomplete → pricing result; invalid date/price range; upload errors; edit conflict; analytics empty state.
- Load tests: 3,000 stores, realistic pricing history, concurrent search/edit requests and peak import volume. Capture p50/p95/p99 latency, CPU, memory, DB query execution time and error rate.
- Resilience tests: DB unavailable, worker restart, duplicate message, interrupted upload and restore from backup.

## 7. Production readiness statement

This repository is a functional case-study application and a production-oriented reference design, not a certified production deployment. It includes useful safeguards but does not yet provide enterprise authentication/authorization, durable asynchronous imports, transactional audit writes, deployment HA, full observability, backup/DR automation or measured load-test evidence. Those must be completed and verified in the target environment before production release.
