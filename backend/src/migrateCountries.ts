import 'dotenv/config';
import mongoose from 'mongoose';
import { Country, Pricing, Store } from './models';

/** Backfill country master data and the display country name for legacy store records. */
async function migrateCountries() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/retail_pricing_demo');
  const displayNames = new Intl.DisplayNames(['en'], { type: 'region' });
  const stores = await Store.find().select('_id country countryCode currencyCode timezone').lean();
  const groups = new Map<string, { name: string; currency: string; timezone: string }>();
  for (const store of stores) {
    const code = String(store.countryCode || '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) { console.warn(`Skipped ${store._id}: invalid country code`); continue; }
    const name = store.country?.trim() || displayNames.of(code);
    if (!name || name === code) { console.warn(`Skipped ${store._id}: country name unavailable for ${code}`); continue; }
    if (!store.country) await Store.updateOne({ _id: store._id }, { $set: { country: name } });
    if (!groups.has(code)) groups.set(code, { name, currency: store.currencyCode || 'USD', timezone: store.timezone || 'UTC' });
  }
  for (const [code, data] of groups) await Country.updateOne({ _id: code }, { $setOnInsert: { _id: code, countryName: data.name, currencyCode: data.currency, timezone: data.timezone, status: 'ACTIVE' } }, { upsert: true });
  const now = new Date();
  const statusBackfill = await Pricing.updateMany({ status: { $exists: false } }, [{ $set: { status: { $cond: [{ $gt: ['$effectiveDate', now] }, 'SCHEDULED', 'ACTIVE'] } } }]);
  console.log(`Country migration complete. Checked ${stores.length} stores, ensured ${groups.size} country master record(s), and backfilled ${statusBackfill.modifiedCount} pricing status value(s).`);
  await mongoose.disconnect();
}
migrateCountries().catch(async error => { console.error('Country migration failed', error); await mongoose.disconnect(); process.exit(1); });
