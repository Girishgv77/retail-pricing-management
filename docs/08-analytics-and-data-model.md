# Analytics and Country Data Model

## Country master

`countries` stores ISO-3166-1 alpha-2 code, display name, default currency, timezone and active status. `stores.countryCode` references the country code logically; MongoDB does not enforce foreign keys, so store creation/update APIs must validate the country master in a production write workflow.

## Store catalogue

Every store has a stable store ID, display name, country name/code, currency code, timezone and status. The autocomplete is server-side, debounced in the browser, prefix-matched, and bounded to 20 results by default (50 maximum).

## Pricing lifecycle

Pricing records include `effectiveDate`, optional `effectiveUntil`, lifecycle status (`SCHEDULED`, `ACTIVE`, `EXPIRED`), currency, version and update metadata. Seed data includes past, current and future effective months so lifecycle analytics are visible immediately. A production scheduler must transition statuses using each store's timezone and enforce non-overlapping effective periods for a store/SKU.

## Analytics API

`GET /api/analytics?country=<country-name>` returns summary counts, stores by country, pricing records by country, records by currency and records by effective month. Currency groups are record counts, not sums of unlike monetary amounts.

## Pricing audit history

`GET /api/pricing/:id/history` returns the latest 100 audit events for a pricing record. Price updates use optimistic concurrency (`version`) and create a before/after audit event. The demo writes the audit after the pricing update; production should use a MongoDB transaction on a replica set or an outbox/reconciliation pattern.
