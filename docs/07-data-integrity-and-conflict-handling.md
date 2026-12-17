# Data Integrity, Duplicate Feeds and Concurrent Price Updates

## Pricing identity and duplicate handling

A pricing record is uniquely identified by the compound key:

`storeId + sku + effectiveDate`

MongoDB enforces this with a unique compound index. The upload flow applies these rules:

1. Required values and the non-negative numeric price/date are validated for each CSV row.
2. A repeated compound key later in the same CSV is rejected as a duplicate row and appears in the upload job's error list. The first valid occurrence is the candidate row for insertion.
3. If that key already exists in MongoDB from an earlier upload, `$setOnInsert` leaves the existing price unchanged. The row is counted as processed successfully; importing the same feed again is therefore idempotent and does not overwrite an edited price.
4. If concurrent uploads race to insert the same key, the unique index is the final protection. A duplicate-key database error is reported for the affected row.

The upload response reports total, successful and failed row counts. `COMPLETED_WITH_ERRORS` indicates that at least one row succeeded and at least one row failed; `FAILED` indicates no rows succeeded.

## Price edit conflict handling

Each pricing record has a numeric `version`, initially `1`. The client submits both the proposed price and the version it last read. The update is an atomic compare-and-set operation:

```ts
Pricing.findOneAndUpdate(
  { _id: pricingId, version: submittedVersion },
  { $set: { price: nextPrice }, $inc: { version: 1 } },
  { new: true }
);
```

- If the submitted version still matches, the update succeeds and the version increments.
- If another user has already updated that record, the version no longer matches. No record is changed by this update and the API returns `409 Conflict`.
- The UI should tell the user the record changed, refresh the latest value, and let them review/reapply their intended change. It should not silently overwrite the other user's update.

The version check is record-level. If two users edit different fields on the same record, this implementation still treats the second update as stale. That is a deliberate simple conflict policy for this MVP.

## Audit consistency limitation

The price update and audit insert are currently separate database operations. If the price update succeeds but audit insertion fails, the price may already be changed while the request returns an error. A production implementation should wrap both writes in a MongoDB transaction (with a replica set) or use a durable outbox pattern.
