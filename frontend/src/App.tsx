import { useMemo, useState } from 'react';
import { Box, Container, Paper, Stack, Tab, Tabs, Typography } from '@mui/material';
import CloudUploadOutlined from '@mui/icons-material/CloudUploadOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, List, ListItem, ListItemText, Chip } from '@mui/material';
import { useGetAnalyticsQuery, useGetCountriesQuery, useGetPricingHistoryQuery, useGetPricingQuery, useGetStoresQuery, useGetUploadsQuery, usePreviewCsvMutation, useUpdatePriceMutation, useUploadCsvMutation } from './api';
import type { CsvPreview, PricingRecord, StoreOption } from './types';
import { useDebounce } from './hooks/useDebounce';
import AppHeader from './components/AppHeader';
import PageIntro from './components/PageIntro';
import DashboardStats from './components/DashboardStats';
import PricingSearchPanel from './components/PricingSearchPanel';
import PricingTable from './components/PricingTable';
import UploadPanel from './components/UploadPanel';
import UploadHistoryPanel from './components/UploadHistoryPanel';
import EditPriceDialog from './components/EditPriceDialog';
import ToastMessage from './components/ToastMessage';
import type { ToastSeverity, ToastState } from './types';
import AnalyticsPage from './components/AnalyticsPage';

export default function App() {
  const [tab, setTab] = useState(0);
  const [analyticsCountry, setAnalyticsCountry] = useState('');
  const [historyRecord, setHistoryRecord] = useState<PricingRecord | null>(null);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [status, setStatus] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [country, setCountry] = useState('');
  const [selectedStore, setSelectedStore] = useState<StoreOption | null>(null);
  const [storeInput, setStoreInput] = useState('');
  const [sku, setSku] = useState('');
  const [productName, setProductName] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<PricingRecord | null>(null);
  const [newPrice, setNewPrice] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<CsvPreview | null>(null);
  const [toast, setToast] = useState<ToastState>({ open: false, severity: 'success', message: '' });

  // Debounce each free-text filter independently; store selection remains immediate.
  const debouncedStoreSearch = useDebounce(storeInput.trim(), 350);
  const debouncedSku = useDebounce(sku.trim(), 400);
  const debouncedProductName = useDebounce(productName.trim(), 400);

  const notify = (severity: ToastSeverity, message: string) => setToast({ open: true, severity, message });
  const { data: countries = [] } = useGetCountriesQuery();
  const { data: storeResult, isLoading: storesLoading } = useGetStoresQuery({ search: debouncedStoreSearch, limit: 20, country });
  const { data: allStoreCount } = useGetStoresQuery({ search: '', limit: 1 });
  const stores = storeResult?.items ?? [];
  const query = useMemo(() => ({
    storeId: selectedStore?._id || undefined,
    country: country || undefined,
    sku: debouncedSku || undefined,
    productName: debouncedProductName || undefined,
    page,
    size: 10, fromDate: fromDate || undefined, toDate: toDate || undefined, status: status || undefined,
    minPrice: minPrice ? Number(minPrice) : undefined, maxPrice: maxPrice ? Number(maxPrice) : undefined,
  }), [selectedStore, country, debouncedSku, debouncedProductName, page, fromDate, toDate, status, minPrice, maxPrice]);
  const { data, isLoading, isFetching, error } = useGetPricingQuery(query);
  const { data: uploads = [], isLoading: uploadsLoading } = useGetUploadsQuery();
  const { data: analytics, isLoading: analyticsLoading, isError: analyticsError } = useGetAnalyticsQuery(analyticsCountry || undefined);
  const { data: history = [], isLoading: historyLoading } = useGetPricingHistoryQuery(historyRecord?._id || '', { skip: !historyRecord });
  const [previewCsv, { isLoading: previewing }] = usePreviewCsvMutation();
  const [uploadCsv, { isLoading: uploading }] = useUploadCsvMutation();
  const [updatePrice, { isLoading: saving }] = useUpdatePriceMutation();

  const records = data?.items ?? [];
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / (data?.size ?? 10)));
  const hasFilters = Boolean(country || selectedStore || storeInput || sku || productName || fromDate || toDate || status || minPrice || maxPrice);

  // Reset pagination when the effective search criteria changes.
  const clearFilters = () => { setCountry(''); setSelectedStore(null); setStoreInput(''); setSku(''); setProductName(''); setFromDate(''); setToDate(''); setStatus(''); setMinPrice(''); setMaxPrice(''); setPage(0); };
  const onPreview = async () => {
    if (!file) return;
    try { setPreview(await previewCsv(file).unwrap()); }
    catch (e: any) { setPreview(null); notify('error', e?.data?.message || 'CSV preview failed. Check the file and try again.'); }
  };
  const onUpload = async () => {
    if (!file || !preview || preview.validRows === 0) return;
    try {
      const result = await uploadCsv(file).unwrap();
      notify(result.failedRecords ? 'warning' : 'success', `${result.successRecords} records imported${result.failedRecords ? `; ${result.failedRecords} failed validation` : ''}.`);
      setFile(null);
      setPreview(null);
    } catch (e: any) {
      notify('error', e?.data?.message || 'The CSV could not be uploaded. Please try again.');
    }
  };
  const onSave = async () => {
    if (!selected || !newPrice.trim() || !Number.isFinite(Number(newPrice)) || Number(newPrice) < 0 || Number(newPrice) > 999999999.99 || Math.round(Number(newPrice) * 100) !== Number(newPrice) * 100) return;
    try {
      await updatePrice({ id: selected._id, price: Number(newPrice), version: selected.version }).unwrap();
      setSelected(null);
      notify('success', 'Pricing record saved successfully.');
    } catch (e: any) {
      notify('error', e?.status === 409 ? (e?.data?.message || 'This record was changed by another user. Refresh and try again.') : 'Unable to save the pricing record.');
    }
  };
  const openEdit = (record: PricingRecord) => { setSelected(record); setNewPrice(record.price); };
  const closeToast = () => setToast(current => ({ ...current, open: false }));

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppHeader />
      <Container maxWidth="xl" sx={{ py: { xs: 3, md: 4 } }}>
        <Stack spacing={3}>
          <PageIntro />
          <DashboardStats storeCount={allStoreCount?.total ?? '—'} pricingCount={data?.total ?? '—'} uploadCount={uploads.length} />
          <Paper sx={{ overflow: 'hidden', border: '1px solid #d5deea', boxShadow: '0 3px 12px rgba(20,43,74,.045)' }}>
            <Tabs value={tab} onChange={(_, value) => setTab(value)} variant="scrollable" scrollButtons="auto" sx={{ px: 2, borderBottom: 1, borderColor: 'divider', '& .MuiTab-root': { minHeight: 62, fontWeight: 700 } }}>
              <Tab icon={<SearchOutlined />} iconPosition="start" label="Pricing records" />
              <Tab icon={<InsightsOutlined />} iconPosition="start" label="Analytics" />
              <Tab icon={<CloudUploadOutlined />} iconPosition="start" label="Upload pricing" />
              <Tab icon={<ReceiptLongOutlined />} iconPosition="start" label="Upload history" />
            </Tabs>
            {tab === 0 && <Box sx={{ p: { xs: 2, md: 3 } }}>
              <Stack spacing={2.5}>
                <PricingSearchPanel countries={countries} country={country} fromDate={fromDate} toDate={toDate} status={status} minPrice={minPrice} maxPrice={maxPrice} onFromDateChange={value => { setFromDate(value); setPage(0); }} onToDateChange={value => { setToDate(value); setPage(0); }} onStatusChange={value => { setStatus(value); setPage(0); }} onMinPriceChange={value => { setMinPrice(value); setPage(0); }} onMaxPriceChange={value => { setMaxPrice(value); setPage(0); }} onCountryChange={value => { setCountry(value); setSelectedStore(null); setStoreInput(''); setPage(0); }} stores={stores} selectedStore={selectedStore} storeInputValue={storeInput} sku={sku} productName={productName} isFetching={isFetching} isLoading={isLoading} storesLoading={storesLoading} hasError={Boolean(error)}
                  onStoreChange={value => { setSelectedStore(value); setStoreInput(value ? `${value._id} — ${value.storeName}` : ''); setPage(0); }} onStoreInputChange={value => { setStoreInput(value); if (selectedStore) setSelectedStore(null); setPage(0); }} onSkuChange={value => { setSku(value); setPage(0); }} onProductNameChange={value => { setProductName(value); setPage(0); }}
                  onClear={clearFilters} hasFilters={hasFilters} />
                <PricingTable records={records} isLoading={isLoading} page={page} totalPages={totalPages} total={data?.total ?? 0} isFetching={isFetching}
                  onEdit={openEdit} onHistory={setHistoryRecord} onPrevious={() => setPage(value => value - 1)} onNext={() => setPage(value => value + 1)} />
              </Stack>
            </Box>}
            {tab === 1 && <Box sx={{ p: { xs: 2, md: 3 } }}><AnalyticsPage data={analytics} loading={analyticsLoading} error={analyticsError} countries={countries} country={analyticsCountry} onCountryChange={setAnalyticsCountry} /></Box>}
            {tab === 2 && <Box sx={{ p: { xs: 2, md: 3 } }}><UploadPanel file={file} preview={preview} previewing={previewing} uploading={uploading} onFileChange={value => { setFile(value); setPreview(null); }} onPreview={onPreview} onUpload={onUpload} /></Box>}
            {tab === 3 && <Box sx={{ p: { xs: 2, md: 3 } }}><UploadHistoryPanel uploads={uploads} isLoading={uploadsLoading} /></Box>}
          </Paper>
          <Typography variant="caption" color="text.secondary" textAlign="center">Retail Pricing Management · Internal operations workspace</Typography>
        </Stack>
      </Container>
      <Dialog open={Boolean(historyRecord)} onClose={() => setHistoryRecord(null)} fullWidth maxWidth="sm"><DialogTitle>Pricing change history</DialogTitle><DialogContent dividers>{historyLoading ? <Typography>Loading history…</Typography> : history.length ? <List>{history.map(item => <ListItem key={item._id} divider><ListItemText primary={<Stack direction="row" spacing={1} alignItems="center"><Typography fontWeight={700}>{item.action.replace(/_/g, ' ')}</Typography><Chip size="small" label={item.actor || 'Unknown user'} /></Stack>} secondary={`${item.oldPrice ?? '—'} → ${item.newPrice ?? '—'} · ${new Date(item.changedAt).toLocaleString()}`} /></ListItem>)}</List> : <Typography color="text.secondary">No changes recorded for this pricing record yet.</Typography>}</DialogContent><DialogActions><Button onClick={() => setHistoryRecord(null)}>Close</Button></DialogActions></Dialog>
      <EditPriceDialog record={selected} price={newPrice} saving={saving} onPriceChange={setNewPrice} onClose={() => setSelected(null)} onSave={onSave} />
      <ToastMessage toast={toast} onClose={closeToast} />
    </Box>
  );
}
