export interface PricingRecord {
  _id: string;
  storeId: string;
  country?: string;
  countryCode?: string;
  sku: string;
  productName: string;
  price: string;
  currencyCode: string;
  effectiveDate: string;
  effectiveUntil?: string | null;
  status?: 'ACTIVE' | 'SCHEDULED' | 'EXPIRED';
  version: number;
}

export interface PageResult {
  items: PricingRecord[];
  page: number;
  size: number;
  total: number;
}

export interface StoreOption {
  _id: string;
  storeName: string;
  country: string;
  countryCode?: string;
  currencyCode?: string;
}

export interface CountryOption {
  name: string;
  countryCode: string;
  currencyCode?: string;
  timezone?: string;
}

export interface AnalyticsResult {
  summary: {
    countries: number;
    stores: number;
    pricingRecords: number;
    activeRecords: number;
    scheduledRecords: number;
    expiredRecords: number;
    uploadJobs: number;
    failedUploadJobs: number;
  };
  storesByCountry: { country: string; countryCode: string; stores: number }[];
  pricingByCountry: { country: string; records: number }[];
  recordsByCurrency: { currency: string; records: number }[];
  monthlyTrend: { month: string; records: number }[];
}

export interface PricingAudit {
  _id: string;
  action: string;
  oldPrice?: string;
  newPrice?: string;
  actor?: string;
  changedAt: string;
}

export interface StoreSearchResult {
  items: StoreOption[];
  total: number;
  limit: number;
}

export interface CsvPreview {
  fileName: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errorsTruncated: boolean;
  previewRows: {
    row: number;
    storeId: string;
    sku: string;
    productName: string;
    price: string;
    date: string;
    valid: boolean;
    message: string;
  }[];
}

export interface UploadJob {
  _id: string;
  fileName: string;
  status: string;
  totalRecords: number;
  successRecords: number;
  failedRecords: number;
  errorsTruncated?: boolean;
  errors?: { row: number; message: string }[];
  createdAt: string;
}

export type ToastSeverity = 'success' | 'error' | 'warning' | 'info';

export interface ToastState {
  open: boolean;
  severity: ToastSeverity;
  message: string;
}
