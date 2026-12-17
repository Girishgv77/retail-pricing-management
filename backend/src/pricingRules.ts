export interface PricingCsvRow {
  'Store ID'?: string;
  SKU?: string;
  'Product Name'?: string;
  Price?: string;
  Date?: string;
}

export type PricingRowValidation =
  | { valid: true; value: { storeId: string; sku: string; productName: string; price: number; effectiveDate: Date } }
  | { valid: false; message: string };

/** Validate and normalize one row from the pricing CSV feed. */
export function validatePricingCsvRow(row: PricingCsvRow): PricingRowValidation {
  const storeId = row['Store ID']?.trim();
  const sku = row.SKU?.trim();
  const productName = row['Product Name']?.trim();
  const rawPrice = row.Price?.trim();
  const rawDate = row.Date?.trim();
  const price = rawPrice ? Number(rawPrice) : Number.NaN;
  const effectiveDate = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? new Date(`${rawDate}T00:00:00.000Z`) : new Date(Number.NaN);
  const validCalendarDate = !Number.isNaN(effectiveDate.getTime()) && effectiveDate.toISOString().slice(0, 10) === rawDate;

  if (!storeId || storeId.length > 64 || !sku || sku.length > 64 || !productName || productName.length > 200 ||
      !rawPrice || !/^\d+(\.\d{1,2})?$/.test(rawPrice) || !Number.isFinite(price) || price < 0 || price > 999999999.99 ||
      !validCalendarDate) {
    return { valid: false, message: 'Invalid row: required fields, identifier/name lengths, ISO date (YYYY-MM-DD), or price up to 999,999,999.99 with at most 2 decimals are required' };
  }

  return { valid: true, value: { storeId, sku, productName, price, effectiveDate } };
}

/** Stable identity for the unique store + SKU + effective-date business key. */
export function pricingIdentityKey(storeId: string, sku: string, effectiveDate: Date): string {
  return `${storeId.trim()}|${sku.trim()}|${effectiveDate.toISOString()}`;
}

/** Atomic optimistic-concurrency predicate used by MongoDB updates. */
export function buildVersionMatch(id: string, version: number): { _id: string; version: number } {
  return { _id: id, version };
}

/** Returns true for a repeated key in the same feed; records first occurrence otherwise. */
export function isDuplicatePricingKey(seenKeys: Set<string>, key: string): boolean {
  if (seenKeys.has(key)) return true;
  seenKeys.add(key);
  return false;
}


/** Escape user input before embedding it in a MongoDB regular-expression query. */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Build a bounded, prefix-based store lookup; one-character searches return no results. */
export function buildStoreSearchFilter(search: string): Record<string, unknown> {
  const normalized = search.trim();
  if (!normalized) return {};
  if (normalized.length < 2) return { _id: { $exists: false } };
  const prefix = `^${escapeRegex(normalized)}`;
  return { $or: [{ _id: { $regex: prefix, $options: 'i' } }, { storeName: { $regex: prefix, $options: 'i' } }] };
}
