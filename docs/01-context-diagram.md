# 1. Context Diagram

## Purpose

The Retail Pricing Management application allows authorized retail operations users to ingest store pricing feeds, search current and effective-dated prices, and correct pricing records.

## System context

```mermaid
flowchart LR
    U[Retail Administrator / Pricing Manager]
    SPA[Retail Pricing Management SPA\nReact + TypeScript]
    API[Retail Pricing API\nNode.js + Express]
    DB[(MongoDB\nretail_pricing)]
    CSV[CSV Pricing Feed\nfrom store / merchandising team]
    U -->|Upload CSV, search, edit| SPA
    CSV -->|Selected file| SPA
    SPA -->|HTTPS REST requests| API
    API -->|Read / write| DB
    API -->|Upload result, search results, update result| SPA
    SPA -->|Display status and pricing| U
```

## Actors and responsibilities

| Actor / system | Responsibility | Interaction |
|---|---|---|
| Retail administrator / pricing manager | Upload feeds, search prices, review upload results and edit prices | Uses the browser SPA |
| CSV pricing feed | Supplies Store ID, SKU, Product Name, Price and Date | Selected and uploaded by the user |
| Retail Pricing SPA | Provides upload, search, history and edit screens | Calls REST APIs; does not connect directly to MongoDB |
| Retail Pricing API | Validates requests and CSV rows, applies business rules, reads/writes data | Exposes `/api` endpoints |
| MongoDB | Persists stores, products, pricing records, upload jobs and price audit records | Accessed by the backend through Mongoose |

## System boundary and current scope

- The current MVP includes the browser SPA, Express API and MongoDB persistence.
- The CSV file is uploaded by a user; there is no automated store-to-system feed integration in this MVP.
- Authentication and role-based authorization are not implemented; the current code uses the demo actor `demo-user`.
- Object storage, a durable message queue, background workers, an identity provider and external monitoring are production extensions, not implemented components.
