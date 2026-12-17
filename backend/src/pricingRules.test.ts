import assert from 'node:assert/strict';
import test from 'node:test';
import { buildStoreSearchFilter, buildVersionMatch, escapeRegex, isDuplicatePricingKey, pricingIdentityKey, validatePricingCsvRow } from './pricingRules';

test('validates and normalizes a valid CSV pricing row', () => {
  const result = validatePricingCsvRow({ 'Store ID': ' STORE101 ', SKU: ' SKU001 ', 'Product Name': ' iPhone 17 ', Price: '79999.00', Date: '2026-12-01' });
  assert.equal(result.valid, true);
  if (result.valid) {
    assert.equal(result.value.storeId, 'STORE101');
    assert.equal(result.value.sku, 'SKU001');
    assert.equal(result.value.price, 79999);
    assert.equal(result.value.effectiveDate.toISOString(), '2026-12-01T00:00:00.000Z');
  }
});

test('rejects missing fields, non-numeric prices and negative prices', () => {
  for (const row of [
    { 'Store ID': '', SKU: 'SKU001', 'Product Name': 'Phone', Price: '10', Date: '2026-12-01' },
    { 'Store ID': 'STORE101', SKU: 'SKU001', 'Product Name': 'Phone', Price: 'abc', Date: '2026-12-01' },
    { 'Store ID': 'STORE101', SKU: 'SKU001', 'Product Name': 'Phone', Price: '-1', Date: '2026-12-01' },
    { 'Store ID': 'STORE101', SKU: 'SKU001', 'Product Name': 'Phone', Price: '10', Date: 'not-a-date' },
    { 'Store ID': 'STORE101', SKU: 'SKU001', 'Product Name': 'Phone', Price: '1.234', Date: '2026-12-01' },
    { 'Store ID': 'STORE101', SKU: 'SKU001', 'Product Name': 'Phone', Price: '10', Date: '2026-02-30' },
    { 'Store ID': 'STORE101', SKU: 'SKU001', 'Product Name': 'Phone', Price: '1e3', Date: '2026-12-01' }
  ]) assert.equal(validatePricingCsvRow(row).valid, false);
});

test('builds the same identity for equivalent trimmed business keys', () => {
  const date = new Date('2026-12-01T00:00:00.000Z');
  assert.equal(pricingIdentityKey(' STORE101 ', ' SKU001 ', date), pricingIdentityKey('STORE101', 'SKU001', date));
  assert.notEqual(pricingIdentityKey('STORE101', 'SKU001', date), pricingIdentityKey('STORE102', 'SKU001', date));
});

test('uses both record id and version for optimistic concurrency', () => {
  assert.deepEqual(buildVersionMatch('pricing-id-1', 3), { _id: 'pricing-id-1', version: 3 });
});

test('marks only later occurrences of the same key as duplicate rows', () => {
  const seen = new Set<string>();
  assert.equal(isDuplicatePricingKey(seen, 'STORE101|SKU001|2026-12-01'), false);
  assert.equal(isDuplicatePricingKey(seen, 'STORE101|SKU001|2026-12-01'), true);
  assert.equal(isDuplicatePricingKey(seen, 'STORE101|SKU002|2026-12-01'), false);
});


test('escapes regular-expression metacharacters in search text', () => {
  assert.equal(escapeRegex('store.*(west)'), String.raw`store\.\*\(west\)`);
});

test('builds bounded store prefix searches and avoids one-character searches', () => {
  assert.deepEqual(buildStoreSearchFilter(''), {});
  assert.deepEqual(buildStoreSearchFilter('a'), { _id: { $exists: false } });
  assert.deepEqual(buildStoreSearchFilter('bang'), {
    $or: [
      { _id: { $regex: '^bang', $options: 'i' } },
      { storeName: { $regex: '^bang', $options: 'i' } }
    ]
  });
});
