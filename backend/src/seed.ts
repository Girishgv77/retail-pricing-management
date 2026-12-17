import "dotenv/config";
import mongoose from "mongoose";
import { Country, Product, Pricing, Store } from "./models";

const countries = [
  {
    code: "IN",
    name: "India",
    currency: "INR",
    timezone: "Asia/Kolkata",
    cities: ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai"],
  },
  {
    code: "GB",
    name: "United Kingdom",
    currency: "GBP",
    timezone: "Europe/London",
    cities: ["London", "Manchester", "Birmingham", "Leeds", "Glasgow"],
  },
  {
    code: "US",
    name: "United States",
    currency: "USD",
    timezone: "America/New_York",
    cities: ["New York", "Chicago", "Austin", "Seattle", "Boston"],
  },
  {
    code: "AE",
    name: "United Arab Emirates",
    currency: "AED",
    timezone: "Asia/Dubai",
    cities: ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Al Ain"],
  },
  {
    code: "SG",
    name: "Singapore",
    currency: "SGD",
    timezone: "Asia/Singapore",
    cities: ["Orchard", "Tampines", "Jurong", "Woodlands", "Marina Bay"],
  },
];

const products = [
  ["SKU001", "iPhone 17", "Mobiles"],
  ["SKU002", "Samsung 4K TV", "Electronics"],
  ["SKU003", "MacBook Air", "Computers"],
  ["SKU004", "Sony Headphones", "Audio"],
  ["SKU005", "Apple Watch", "Wearables"],
] as const;

const basePrices: Record<string, number[]> = {
  INR: [79999, 45999, 99999, 12999, 42999],
  GBP: [799, 459, 999, 129, 429],
  USD: [899, 499, 1099, 149, 449],
  AED: [3299, 1899, 4499, 599, 1799],
  SGD: [1299, 699, 1599, 199, 649],
};

const storeTypes = ["Central", "Mall", "High Street", "West", "Flagship"];
const monthOffsets = [0];

async function seed() {
  try {
    await mongoose.connect(
      process.env.MONGODB_URI ||
        "mongodb://127.0.0.1:27017/retail_pricing_demo",
    );

    const stores = countries.flatMap((country) =>
      country.cities.map((city, index) => ({
        _id: `${country.code}-STORE-${String(index + 1).padStart(3, "0")}`,
        storeName: `${city} ${storeTypes[index]}`,
        country: country.name,
        countryCode: country.code,
        currencyCode: country.currency,
        timezone: country.timezone,
        status: "ACTIVE" as const,
      })),
    );

    const storeIds = stores.map((store) => store._id);
    const productSkus = products.map(([sku]) => sku);
    const oldAustraliaStoreIds = Array.from(
      { length: 5 },
      (_, index) => `AU-STORE-${String(index + 1).padStart(3, "0")}`,
    );

    // Remove only obsolete records belonging to this deterministic demo seed.
    await Pricing.deleteMany({ storeId: { $in: oldAustraliaStoreIds } });
    await Store.deleteMany({ _id: { $in: oldAustraliaStoreIds } });
    await Country.deleteOne({ _id: "AU" });
    await Pricing.deleteMany({
      storeId: { $in: storeIds },
      sku: { $nin: productSkus },
    });
    await Product.deleteMany({ _id: { $nin: productSkus } });

    await Country.bulkWrite(
      countries.map((country) => ({
        updateOne: {
          filter: { _id: country.code },
          update: {
            $set: {
              countryName: country.name,
              currencyCode: country.currency,
              timezone: country.timezone,
              status: "ACTIVE" as const,
            },
          },
          upsert: true,
        },
      })),
    );

    await Store.bulkWrite(
      stores.map(({ _id, ...fields }) => ({
        updateOne: {
          filter: { _id },
          update: { $set: fields },
          upsert: true,
        },
      })),
    );

    await Product.bulkWrite(
      products.map(([sku, productName, category]) => ({
        updateOne: {
          filter: { _id: sku },
          update: { $set: { productName, category } },
          upsert: true,
        },
      })),
    );

    const now = new Date();
    const pricingDocs: any[] = [];

    stores.forEach((store, storeIndex) => {
      const prices = basePrices[store.currencyCode];

      products.forEach(([sku, productName], productIndex) => {
        monthOffsets.forEach((monthOffset) => {
          const effectiveDate = new Date(
            Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + monthOffset, 1),
          );
          const multiplier =
            1 + ((storeIndex % 5) - 2) * 0.012 + monthOffset * 0.004;
          const amount = Math.max(0, prices[productIndex] * multiplier);
          const status =
            monthOffset > 0
              ? ("SCHEDULED" as const)
              : monthOffset === 0
                ? ("ACTIVE" as const)
                : ("EXPIRED" as const);

          pricingDocs.push({
            storeId: store._id,
            sku,
            productName,
            price: mongoose.Types.Decimal128.fromString(amount.toFixed(2)),
            currencyCode: store.currencyCode,
            effectiveDate,
            status,
            version: 1,
            updatedBy: "seed",
            updatedAt: now,
          });
        });
      });
    });

    await Pricing.bulkWrite(
      pricingDocs.map((record) => ({
        updateOne: {
          filter: {
            storeId: record.storeId,
            sku: record.sku,
            effectiveDate: record.effectiveDate,
          },
          update: { $setOnInsert: record },
          upsert: true,
        },
      })),
      { ordered: false },
    );

    console.log(`
Seed completed:
- Countries: ${countries.length}
- Stores: ${stores.length} (5 per country)
- Products: ${products.length} (5 per store)
- Store/product combinations: ${stores.length * products.length}
- Effective-date snapshots: ${monthOffsets.length}
- Pricing records ensured: ${pricingDocs.length}
`);
  } catch (error) {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

void seed();
