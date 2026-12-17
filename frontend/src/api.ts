import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { AnalyticsResult, CsvPreview, PageResult, PricingAudit, PricingRecord, CountryOption, StoreOption, StoreSearchResult, UploadJob } from './types';

export const api = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({ baseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api' }),
  tagTypes: ['Pricing','Uploads','Stores','Analytics'],
  endpoints: builder => ({
    getPricing: builder.query<PageResult, Record<string,string|number|undefined>>({
      query: params => ({ url: 'pricing', params }), providesTags: ['Pricing']
    }),
    getAnalytics: builder.query<AnalyticsResult, string | undefined>({ query: country => ({ url: 'analytics', params: country ? { country } : undefined }), providesTags: ['Analytics'], keepUnusedDataFor: 60 }),
    getPricingHistory: builder.query<PricingAudit[], string>({ query: id => `pricing/${id}/history`, providesTags: (_result, _error, id) => [{ type: 'Pricing', id }] }),
    getCountries: builder.query<CountryOption[], void>({ query: () => 'countries', providesTags: ['Stores'], keepUnusedDataFor: 300 }),
    getStores: builder.query<StoreSearchResult, { search?: string; limit?: number; country?: string }>({
      query: ({ search = '', limit = 20, country = '' }) => ({ url: 'stores', params: { search, limit, country } }),
      providesTags: ['Stores'], keepUnusedDataFor: 60
    }),
    getUploads: builder.query<UploadJob[], void>({ query: () => 'uploads', providesTags: ['Uploads'] }),
    previewCsv: builder.mutation<CsvPreview, File>({
      query: file => { const body = new FormData(); body.append('file', file); return { url: 'uploads/preview', method: 'POST', body }; }
    }),
    uploadCsv: builder.mutation<UploadJob, File>({
      query: file => { const body = new FormData(); body.append('file', file); return { url: 'uploads', method: 'POST', body }; },
      invalidatesTags: ['Uploads','Pricing','Analytics']
    }),
    updatePrice: builder.mutation<PricingRecord, {id:string;price:number;version:number}>({
      query: ({id,...body}) => ({ url: `pricing/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Pricing','Analytics']
    })
  })
});
export const { useGetAnalyticsQuery, useGetPricingHistoryQuery, useGetPricingQuery, useGetCountriesQuery, useGetStoresQuery, useGetUploadsQuery, usePreviewCsvMutation, useUploadCsvMutation, useUpdatePriceMutation } = api;
