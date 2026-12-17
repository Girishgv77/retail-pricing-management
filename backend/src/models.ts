import mongoose, { Schema } from 'mongoose';

const CountrySchema = new Schema({
  _id: { type: String, required: true }, // ISO-3166-1 alpha-2 code
  countryName: { type: String, required: true, unique: true },
  currencyCode: { type: String, required: true, minlength: 3, maxlength: 3 },
  timezone: { type: String, required: true },
  status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE', index: true }
}, { versionKey: false });

const StoreSchema = new Schema({
  _id: { type: String },
  storeName: { type: String, required: true, trim: true },
  country: { type: String, required: true, index: true },
  countryCode: { type: String, required: true, uppercase: true, minlength: 2, maxlength: 2 },
  currencyCode: { type: String, required: true, uppercase: true, minlength: 3, maxlength: 3 },
  timezone: { type: String, required: true },
  status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE', index: true }
}, { versionKey: false });
StoreSchema.index({ storeName: 1 });
StoreSchema.index({ country: 1, storeName: 1 });

const ProductSchema = new Schema({
  _id: { type: String },
  productName: { type: String, required: true, trim: true },
  category: { type: String, default: 'General' }
}, { versionKey: false });

const PricingSchema = new Schema({
  storeId: { type: String, required: true, index: true },
  sku: { type: String, required: true, index: true },
  productName: { type: String, required: true },
  price: { type: mongoose.Schema.Types.Decimal128, required: true },
  currencyCode: { type: String, required: true },
  effectiveDate: { type: Date, required: true },
  effectiveUntil: { type: Date, default: null },
  status: { type: String, enum: ['SCHEDULED', 'ACTIVE', 'EXPIRED'], default: 'ACTIVE', index: true },
  version: { type: Number, default: 1, required: true },
  updatedBy: { type: String, default: 'demo-user' },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: false });
PricingSchema.index({ storeId: 1, sku: 1, effectiveDate: 1 }, { unique: true });
PricingSchema.index({ storeId: 1, effectiveDate: -1 });
PricingSchema.index({ sku: 1, effectiveDate: -1 });
PricingSchema.index({ status: 1, effectiveDate: 1 });

const UploadJobSchema = new Schema({
  fileName: { type: String, required: true },
  status: { type: String, enum: ['PROCESSING', 'COMPLETED', 'COMPLETED_WITH_ERRORS', 'FAILED'], required: true },
  totalRecords: { type: Number, default: 0 },
  successRecords: { type: Number, default: 0 },
  failedRecords: { type: Number, default: 0 },
  errors: [{ row: Number, message: String }],
  errorsTruncated: { type: Boolean, default: false },
  uploadedBy: { type: String, default: 'demo-user' },
  createdAt: { type: Date, default: Date.now },
  completedAt: Date
});
UploadJobSchema.index({ createdAt: -1 });

const AuditSchema = new Schema({
  pricingId: { type: Schema.Types.ObjectId, required: true, index: true },
  action: { type: String, required: true },
  oldPrice: String,
  newPrice: String,
  actor: String,
  changedAt: { type: Date, default: Date.now }
});
AuditSchema.index({ pricingId: 1, changedAt: -1 });

export const Country = mongoose.model('Country', CountrySchema);
export const Store = mongoose.model('Store', StoreSchema);
export const Product = mongoose.model('Product', ProductSchema);
export const Pricing = mongoose.model('Pricing', PricingSchema);
export const UploadJob = mongoose.model('UploadJob', UploadJobSchema);
export const PricingAudit = mongoose.model('PricingAudit', AuditSchema);
