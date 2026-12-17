import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';
import { z } from 'zod';
import { Country, Pricing, PricingAudit, Product, Store, UploadJob } from './models';
import { buildStoreSearchFilter, buildVersionMatch, escapeRegex, isDuplicatePricingKey, pricingIdentityKey, validatePricingCsvRow } from './pricingRules';

const app = express();
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map(value => value.trim());
app.use(cors({ origin: (origin, callback) => { if (!origin || allowedOrigins.includes(origin)) return callback(null, true); return callback(new Error('Origin not allowed by CORS')); }, credentials: true }));
app.use(helmet());
app.use(express.json({ limit: '1mb' }));
app.disable('x-powered-by');
const apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false });
const uploadLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false });
app.use('/api', apiLimiter);
const uploadDir = path.resolve(process.env.UPLOAD_DIR || 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });
const upload = multer({ dest: uploadDir, limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 0, parts: 1 } });
const previewUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 0, parts: 1 } });

app.get('/api/health', async (_req, res) => {
  const databaseReady = mongoose.connection.readyState === 1;
  res.status(databaseReady ? 200 : 503).json({ status: databaseReady ? 'ok' : 'degraded', database: databaseReady ? 'connected' : 'disconnected', timestamp: new Date().toISOString() });
});

app.get('/api/countries', async (_req, res, next) => {
  try {
    const countries = await Country.find({ status: 'ACTIVE' }).select('_id countryName currencyCode timezone').sort({ countryName: 1 }).lean();
    res.json(countries.map(country => ({ countryCode: country._id, name: country.countryName, currencyCode: country.currencyCode, timezone: country.timezone })));
  } catch (e) { next(e); }
});

// Analytics deliberately reports record counts by country/currency; it never sums unlike currencies.
app.get('/api/analytics', async (req, res, next) => {
  try {
    const country = typeof req.query.country === 'string' ? req.query.country.trim() : '';
    const storeFilter: any = { status: 'ACTIVE' };
    if (country) storeFilter.country = country;
    const stores = await Store.find(storeFilter).select('_id country countryCode currencyCode').lean();
    const storeIds = stores.map(store => store._id);
    const pricingFilter: any = storeIds.length ? { storeId: { $in: storeIds } } : { _id: { $exists: false } };
    const [pricingCount, activeCount, scheduledCount, expiredCount, uploadCount, failedUploads, byCountry, byCurrency, monthlyTrend] = await Promise.all([
      Pricing.countDocuments(pricingFilter),
      Pricing.countDocuments({ ...pricingFilter, status: 'ACTIVE' }),
      Pricing.countDocuments({ ...pricingFilter, status: 'SCHEDULED' }),
      Pricing.countDocuments({ ...pricingFilter, status: 'EXPIRED' }),
      UploadJob.countDocuments({}),
      UploadJob.countDocuments({ status: { $in: ['FAILED', 'COMPLETED_WITH_ERRORS'] } }),
      Store.aggregate([{ $match: storeFilter }, { $group: { _id: '$country', stores: { $sum: 1 }, countryCode: { $first: '$countryCode' } } }, { $sort: { _id: 1 } }]),
      Pricing.aggregate([{ $match: pricingFilter }, { $group: { _id: '$currencyCode', records: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
      Pricing.aggregate([{ $match: pricingFilter }, { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$effectiveDate' } }, records: { $sum: 1 } } }, { $sort: { _id: 1 } }])
    ]);
    const pricingByCountry = await Pricing.aggregate([
      { $match: pricingFilter }, { $lookup: { from: 'stores', localField: 'storeId', foreignField: '_id', as: 'store' } },
      { $unwind: '$store' }, { $group: { _id: '$store.country', records: { $sum: 1 } } }, { $sort: { _id: 1 } }
    ]);
    res.json({ summary: { countries: byCountry.length, stores: stores.length, pricingRecords: pricingCount, activeRecords: activeCount, scheduledRecords: scheduledCount, expiredRecords: expiredCount, uploadJobs: uploadCount, failedUploadJobs: failedUploads },
      storesByCountry: byCountry.map(x => ({ country: x._id, countryCode: x.countryCode, stores: x.stores })),
      pricingByCountry: pricingByCountry.map(x => ({ country: x._id, records: x.records })),
      recordsByCurrency: byCurrency.map(x => ({ currency: x._id, records: x.records })),
      monthlyTrend: monthlyTrend.map(x => ({ month: x._id, records: x.records })) });
  } catch (e) { next(e); }
});

app.get('/api/stores', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const limitResult = z.coerce.number().int().min(1).max(50).safeParse(req.query.limit ?? 20);
    if (!limitResult.success) return res.status(400).json({ message: 'Store search limit must be between 1 and 50.' });
    const limit = limitResult.data;
    const country = String(req.query.country || '').trim();
    // Prefix matching keeps the lookup predictable and avoids returning the full store catalogue.
    const filter: any = buildStoreSearchFilter(search);
    if (country) filter.country = country;
    const [items, total] = await Promise.all([
      Store.find({ ...filter, status: 'ACTIVE' }).select('_id storeName country countryCode currencyCode').sort({ _id: 1 }).limit(limit).lean(),
      Store.countDocuments({ ...filter, status: 'ACTIVE' })
    ]);
    res.json({ items, total, limit });
  } catch (e) { next(e); }
});

app.post('/api/uploads/preview', uploadLimiter, previewUpload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'CSV file is required.' });
    if (!req.file.originalname.toLowerCase().endsWith('.csv')) return res.status(400).json({ message: 'Only CSV files are accepted.' });
    let rows: any[];
    try { rows = parse(req.file.buffer, { columns: true, skip_empty_lines: true, trim: true, bom: true, max_record_size: 64 * 1024 }); }
    catch { return res.status(400).json({ message: 'CSV parsing failed. Check quoting, delimiters and row structure.' }); }
    if (!rows.length) return res.status(400).json({ message: 'CSV contains no data rows.' });
    if (rows.length > 50000) return res.status(413).json({ message: 'CSV exceeds the 50,000-row processing limit.' });
    const requiredHeaders = ['Store ID', 'SKU', 'Product Name', 'Price', 'Date'];
    const missingHeaders = requiredHeaders.filter(header => !Object.keys(rows[0]).includes(header));
    if (missingHeaders.length) return res.status(400).json({ message: `Missing required CSV columns: ${missingHeaders.join(', ')}` });
    const storeIds = [...new Set(rows.map(row => String(row['Store ID'] || '').trim()).filter(Boolean))];
    const knownStores = await Store.find({ _id: { $in: storeIds }, status: 'ACTIVE' }).select('_id').lean();
    const knownStoreIds = new Set(knownStores.map((store: any) => String(store._id)));
    const seen = new Set<string>();
    const previewRows: any[] = [];
    let validRows = 0;
    let invalidRows = 0;
    for (let index = 0; index < rows.length; index++) {
      const rowNumber = index + 2;
      const validated = validatePricingCsvRow(rows[index]);
      let message = '';
      if (!validated.valid) message = validated.message;
      else if (!knownStoreIds.has(validated.value.storeId)) message = `Unknown or inactive store: ${validated.value.storeId}`;
      else if (isDuplicatePricingKey(seen, pricingIdentityKey(validated.value.storeId, validated.value.sku, validated.value.effectiveDate))) message = 'Duplicate pricing key within this CSV (store + SKU + date).';
      if (message) invalidRows++; else validRows++;
      if (previewRows.length < 20) previewRows.push({ row: rowNumber, storeId: String(rows[index]['Store ID'] || ''), sku: String(rows[index].SKU || ''), productName: String(rows[index]['Product Name'] || ''), price: String(rows[index].Price || ''), date: String(rows[index].Date || ''), valid: !message, message });
    }
    res.json({ fileName: path.basename(req.file.originalname).slice(0, 255), totalRows: rows.length, validRows, invalidRows, previewRows, errorsTruncated: invalidRows > previewRows.filter(row => !row.valid).length });
  } catch (e) { next(e); }
});

app.post('/api/uploads', uploadLimiter, upload.single('file'), async (req, res, next) => {
  let job: any;
  try {
    if (!req.file) return res.status(400).json({ message: 'CSV file is required' });
    if (!req.file.originalname.toLowerCase().endsWith('.csv')) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ message: 'Only CSV files are accepted' });
    }
    job = await UploadJob.create({ fileName: path.basename(req.file.originalname).slice(0, 255), status: 'PROCESSING' });
    const raw = fs.readFileSync(req.file.path);
    let rows: any[];
    try { rows = parse(raw, { columns: true, skip_empty_lines: true, trim: true, bom: true, max_record_size: 64 * 1024 }); }
    catch { await UploadJob.findByIdAndUpdate(job._id, { status: 'FAILED', failedRecords: 1, errors: [{ row: 1, message: 'CSV parsing failed. Check quoting, delimiters and row structure.' }], completedAt: new Date() }); fs.unlinkSync(req.file.path); return res.status(400).json({ message: 'CSV parsing failed. Check quoting, delimiters and row structure.' }); }
    if (!rows.length) { await UploadJob.findByIdAndUpdate(job._id, { status: 'FAILED', failedRecords: 1, errors: [{ row: 1, message: 'CSV contains a header but no data rows.' }], completedAt: new Date() }); fs.unlinkSync(req.file.path); return res.status(400).json({ message: 'CSV contains no data rows.' }); }
    if (rows.length > 50000) { await UploadJob.findByIdAndUpdate(job._id, { status: 'FAILED', totalRecords: rows.length, failedRecords: rows.length, errorsTruncated: true, errors: [{ row: 0, message: 'Upload exceeds the 50,000-row processing limit.' }], completedAt: new Date() }); fs.unlinkSync(req.file.path); return res.status(413).json({ message: 'CSV exceeds the 50,000-row processing limit.' }); }
    const requiredHeaders = ['Store ID', 'SKU', 'Product Name', 'Price', 'Date'];
    const missingHeaders = requiredHeaders.filter(header => !Object.keys(rows[0]).includes(header));
    if (missingHeaders.length) { const message = `Missing required CSV columns: ${missingHeaders.join(', ')}`; await UploadJob.findByIdAndUpdate(job._id, { status: 'FAILED', totalRecords: rows.length, failedRecords: rows.length, errorsTruncated: rows.length > 1, errors: [{ row: 1, message }], completedAt: new Date() }); fs.unlinkSync(req.file.path); return res.status(400).json({ message }); }
    const errors: { row: number; message: string }[] = [];
    let failedRecords = 0;
    let successRecords = 0;
    const addError = (row: number, message: string) => { failedRecords++; if (errors.length < 500) errors.push({ row, message }); };
    const seenPricingKeys = new Set<string>();
    // Fetch store metadata once per upload instead of issuing one database read per CSV row.
    const storeIds = [...new Set(rows.map(row => String(row['Store ID'] || '').trim()).filter(Boolean))];
    const storeDocs = await Store.find({ _id: { $in: storeIds } }).select('_id currencyCode').lean();
    const storesById = new Map<string, { _id: string; currencyCode: string }>(storeDocs.map((store: any) => [String(store._id), store] as [string, { _id: string; currencyCode: string }]));
    for (let i = 0; i < rows.length; i++) {
      const rowNo = i + 2;
      const validated = validatePricingCsvRow(rows[i]);
      if (!validated.valid) { addError(rowNo, validated.message); continue; }
      const { storeId, sku, productName, price, effectiveDate } = validated.value;
      const identityKey = pricingIdentityKey(storeId, sku, effectiveDate);
      if (isDuplicatePricingKey(seenPricingKeys, identityKey)) {
        addError(rowNo, 'Duplicate pricing key within this CSV (store + SKU + date)');
        continue;
      }
      const store = storesById.get(storeId);
      if (!store) { addError(rowNo, `Unknown store: ${storeId}`); continue; }
      await Product.updateOne({ _id: sku }, { $setOnInsert: { productName } }, { upsert: true });
      try {
        await Pricing.updateOne(
          { storeId, sku, effectiveDate },
          { $setOnInsert: { storeId, sku, productName, price: mongoose.Types.Decimal128.fromString(price.toFixed(2)), currencyCode: store.currencyCode, effectiveDate, version: 1, updatedBy: 'demo-user', updatedAt: new Date() } },
          { upsert: true }
        );
        // Existing database keys are intentionally left unchanged by $setOnInsert.
        successRecords++;
      } catch (e: any) {
        if (e?.code === 11000) addError(rowNo, 'Duplicate pricing key already exists (store + SKU + date)');
        else throw e;
      }
    }
    const status = failedRecords ? (successRecords ? 'COMPLETED_WITH_ERRORS' : 'FAILED') : 'COMPLETED';
    job = await UploadJob.findByIdAndUpdate(job._id, {
      status, totalRecords: rows.length, successRecords, failedRecords, errors, errorsTruncated: failedRecords > errors.length, completedAt: new Date()
    }, { new: true });
    fs.unlinkSync(req.file.path);
    res.status(201).json(job);
  } catch (e) {
    if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    if (job?._id) await UploadJob.findByIdAndUpdate(job._id, { status: 'FAILED' });
    next(e);
  }
});

app.get('/api/uploads', async (_req, res, next) => {
  try { res.json(await UploadJob.find().sort({ createdAt: -1 }).limit(50).lean()); } catch (e) { next(e); }
});

app.get('/api/pricing', async (req, res, next) => {
  try {
    const pageResult = z.coerce.number().int().min(0).max(1000000).safeParse(req.query.page ?? 0);
    const sizeResult = z.coerce.number().int().min(1).max(100).safeParse(req.query.size ?? 10);
    if (!pageResult.success || !sizeResult.success) return res.status(400).json({ message: 'Page must be a non-negative integer and size must be between 1 and 100.' });
    const page = pageResult.data;
    const size = sizeResult.data;
    const filter: any = {};
    if (req.query.country) {
      const matchingStoreIds = await Store.distinct('_id', { country: String(req.query.country), status: 'ACTIVE' });
      if (!matchingStoreIds.length) return res.json({ items: [], page, size, total: 0 });
      filter.storeId = { $in: matchingStoreIds };
    }
    if (req.query.storeId) {
      const storeId = String(req.query.storeId);
      const storeExists = await Store.exists({ _id: storeId, status: 'ACTIVE', ...(req.query.country ? { country: String(req.query.country) } : {}) });
      if (!storeExists) return res.json({ items: [], page, size, total: 0 });
      filter.storeId = storeId;
    }
    if (req.query.sku) filter.sku = { $regex: escapeRegex(String(req.query.sku).trim()), $options: 'i' };
    if (req.query.productName) filter.productName = { $regex: escapeRegex(String(req.query.productName).trim()), $options: 'i' };
    if (req.query.fromDate || req.query.toDate) {
      const from = req.query.fromDate ? new Date(`${String(req.query.fromDate)}T00:00:00.000Z`) : null;
      const to = req.query.toDate ? new Date(`${String(req.query.toDate)}T23:59:59.999Z`) : null;
      if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime())) || (from && to && from > to)) return res.status(400).json({ message: 'Invalid date range. From date must be on or before to date.' });
      filter.effectiveDate = {};
      if (from) filter.effectiveDate.$gte = from;
      if (to) filter.effectiveDate.$lte = to;
    }
    if (req.query.status) { if (!['ACTIVE', 'SCHEDULED', 'EXPIRED'].includes(String(req.query.status))) return res.status(400).json({ message: 'Invalid pricing status.' }); filter.status = String(req.query.status); }
    if (req.query.minPrice !== undefined || req.query.maxPrice !== undefined) {
      if (!req.query.country && !req.query.storeId) return res.status(400).json({ message: 'Select a country or store before filtering by price because currencies differ across countries.' });
      const min = req.query.minPrice === undefined ? null : Number(req.query.minPrice);
      const max = req.query.maxPrice === undefined ? null : Number(req.query.maxPrice);
      if ((min !== null && (!Number.isFinite(min) || min < 0)) || (max !== null && (!Number.isFinite(max) || max < 0)) || (min !== null && max !== null && min > max)) return res.status(400).json({ message: 'Invalid price range.' });
      filter.price = {};
      if (min !== null) filter.price.$gte = mongoose.Types.Decimal128.fromString(min.toFixed(2));
      if (max !== null) filter.price.$lte = mongoose.Types.Decimal128.fromString(max.toFixed(2));
    }
    const [items, total] = await Promise.all([
      Pricing.find(filter).sort({ effectiveDate: -1, storeId: 1 }).skip(page * size).limit(size).lean(),
      Pricing.countDocuments(filter)
    ]);
    const storeIds = [...new Set(items.map((item: any) => item.storeId))];
    const storeDocs = await Store.find({ _id: { $in: storeIds } }).select('_id country countryCode').lean();
    const countryByStoreId = new Map<string, { country: string; countryCode: string }>(storeDocs.map((store: any) => [String(store._id), { country: store.country, countryCode: store.countryCode }] as [string, { country: string; countryCode: string }]));
    res.json({ items: items.map((x: any) => { const location = countryByStoreId.get(x.storeId); return { ...x, ...(location || {}), price: x.price?.toString() }; }), page, size, total });
  } catch (e) { next(e); }
});

app.get('/api/pricing/:id/history', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid pricing record ID.' });
    const exists = await Pricing.exists({ _id: req.params.id });
    if (!exists) return res.status(404).json({ message: 'Pricing record not found.' });
    const history = await PricingAudit.find({ pricingId: req.params.id }).sort({ changedAt: -1 }).limit(100).lean();
    res.json(history);
  } catch (e) { next(e); }
});

const updateSchema = z.object({ price: z.number().finite().nonnegative().max(999999999.99).refine(value => Math.round(value * 100) === value * 100, 'Price supports at most two decimal places'), version: z.number().int().positive() });
app.patch('/api/pricing/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid pricing record ID.' });
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Invalid price or version', details: parsed.error.flatten() });
    const current = await Pricing.findById(req.params.id).lean() as any;
    if (!current) return res.status(404).json({ message: 'Pricing record not found' });
    const updated = await Pricing.findOneAndUpdate(
      buildVersionMatch(req.params.id, parsed.data.version),
      { $set: { price: mongoose.Types.Decimal128.fromString(parsed.data.price.toFixed(2)), updatedBy: 'demo-user', updatedAt: new Date() }, $inc: { version: 1 } },
      { new: true, runValidators: true }
    ).lean() as any;
    if (!updated) return res.status(409).json({ message: 'This record was changed by another user. Refresh and review the latest value.' });
    await PricingAudit.create({
      pricingId: current._id, action: 'PRICE_UPDATED', oldPrice: current.price.toString(),
      newPrice: parsed.data.price.toFixed(2), actor: 'demo-user'
    });
    res.json({ ...updated, price: updated.price.toString() });
  } catch (e) { next(e); }
});

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  if (err?.message === 'Origin not allowed by CORS') return res.status(403).json({ message: 'Request origin is not allowed.' });
  if (err?.name === 'MulterError') return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'File exceeds the 10 MB upload limit.' : 'Invalid upload request.' });
  res.status(500).json({ message: 'An unexpected server error occurred. Please retry or contact support with the request timestamp.' });
});

const port = Number(process.env.PORT || 4000);
mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/retail_pricing_demo')
  .then(() => app.listen(port, () => console.log(`API listening on http://localhost:${port}`)))
  .catch(err => { console.error('MongoDB connection failed', err); process.exit(1); });
