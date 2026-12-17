import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined';
import RestartAltOutlined from '@mui/icons-material/RestartAltOutlined';
import type { CountryOption, StoreOption } from '../types';

type Props = {
  countries: CountryOption[];
  country: string;
  onCountryChange: (value: string) => void;
  fromDate: string;
  toDate: string;
  status: string;
  minPrice: string;
  maxPrice: string;
  onFromDateChange: (value: string) => void;
  onToDateChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onMinPriceChange: (value: string) => void;
  onMaxPriceChange: (value: string) => void;
  stores: StoreOption[];
  selectedStore: StoreOption | null;
  storeInputValue: string;
  sku: string;
  productName: string;
  isFetching: boolean;
  isLoading: boolean;
  storesLoading: boolean;
  hasError: boolean;
  onStoreChange: (value: StoreOption | null) => void;
  onStoreInputChange: (value: string) => void;
  onSkuChange: (value: string) => void;
  onProductNameChange: (value: string) => void;
  onClear: () => void;
  hasFilters: boolean;
};

const fieldSx = { minWidth: 0, '& .MuiOutlinedInput-root': { bgcolor: '#fff' } };

export default function PricingSearchPanel(props: Props) {
  const {
    countries, country, onCountryChange, fromDate, toDate, status, minPrice, maxPrice,
    onFromDateChange, onToDateChange, onStatusChange, onMinPriceChange, onMaxPriceChange,
    stores, selectedStore, storeInputValue, sku, productName, isFetching, isLoading,
    storesLoading, hasError, onStoreChange, onStoreInputChange, onSkuChange,
    onProductNameChange, onClear, hasFilters,
  } = props;

  const storeOptions = selectedStore && !stores.some(item => item._id === selectedStore._id)
    ? [selectedStore, ...stores]
    : stores;

  return (
    <Stack spacing={2.5}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1}>
        <Box>
          <Typography variant="h6" fontWeight={800}>Find pricing records</Typography>
          <Typography variant="body2" color="text.secondary">
            Search by country, store, SKU or product. Text search runs automatically after you pause typing.
          </Typography>
        </Box>
        {isFetching && !isLoading && (
          <Chip size="small" icon={<CircularProgress size={13} />} label="Updating results" variant="outlined" />
        )}
      </Stack>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(5, minmax(0, 1fr))' }, gap: 2, alignItems: 'start' }}>
        <FormControl fullWidth sx={fieldSx}>
          <InputLabel id="country-filter-label" shrink>Country</InputLabel>
          <Select labelId="country-filter-label" label="Country" value={country} onChange={event => onCountryChange(event.target.value)} displayEmpty>
            <MenuItem value="">All countries</MenuItem>
            {countries.map(item => (
              <MenuItem key={item.countryCode} value={item.name}>{item.name} ({item.countryCode})</MenuItem>
            ))}
          </Select>
        </FormControl>

        <Autocomplete
          fullWidth
          sx={fieldSx}
          options={storeOptions}
          value={selectedStore}
          inputValue={storeInputValue}
          loading={storesLoading}
          filterOptions={items => items}
          getOptionLabel={option => `${option._id} — ${option.storeName}`}
          isOptionEqualToValue={(option, value) => option._id === value._id}
          onChange={(_, value) => onStoreChange(value)}
          onInputChange={(_, value, reason) => {
            if (reason === 'input' || reason === 'clear') onStoreInputChange(value);
          }}
          noOptionsText={storeInputValue.trim().length < 2 ? 'Type at least 2 characters' : 'No matching stores'}
          loadingText="Searching stores…"
          renderInput={params => (
            <TextField
              {...params}
              label="Store"
              placeholder="Search store ID or name"
              InputProps={{
                ...params.InputProps,
                endAdornment: <>{storesLoading ? <CircularProgress color="inherit" size={18} /> : null}{params.InputProps.endAdornment}</>,
              }}
            />
          )}
          renderOption={(optionProps, option) => (
            <Box component="li" {...optionProps} key={option._id} sx={{ display: 'block !important' }}>
              <Typography variant="body2" fontWeight={700}>{option._id} — {option.storeName}</Typography>
              <Typography variant="caption" color="text.secondary">
                {option.country}{option.countryCode ? ` (${option.countryCode})` : ''}{option.currencyCode ? ` · ${option.currencyCode}` : ''}
              </Typography>
            </Box>
          )}
        />

        <TextField fullWidth sx={fieldSx} label="SKU" placeholder="e.g. SKU001" value={sku} onChange={event => onSkuChange(event.target.value)} />
        <TextField fullWidth sx={fieldSx} label="Product name" placeholder="Search product name" value={productName} onChange={event => onProductNameChange(event.target.value)} />
        <Button fullWidth variant="outlined" color="inherit" startIcon={<RestartAltOutlined />} onClick={onClear} disabled={!hasFilters} sx={{ height: 56, borderColor: '#cbd5e1' }}>
          Clear filters
        </Button>
      </Box>

      <Accordion disableGutters elevation={0} sx={{ border: '1px solid #dbe3ee', borderRadius: '12px !important', '&:before': { display: 'none' }, '&.Mui-expanded': { mt: 0 } }}>
        <AccordionSummary expandIcon={<ExpandMoreOutlined />} sx={{ px: 2.25 }}>
          <Box>
            <Typography fontWeight={750}>Advanced filters</Typography>
            <Typography variant="caption" color="text.secondary">Effective date, lifecycle status and price range</Typography>
          </Box>
        </AccordionSummary>
        <AccordionDetails sx={{ px: 2.25, pb: 2.5 }}>
          <Stack spacing={2}>
            <Typography variant="caption" color="text.secondary">
              Price ranges require a country or store selection so values in different currencies are not compared.
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(5, minmax(0, 1fr))' }, gap: 2 }}>
              <TextField fullWidth type="date" label="Effective from" slotProps={{ inputLabel: { shrink: true } }} value={fromDate} onChange={event => onFromDateChange(event.target.value)} />
              <TextField fullWidth type="date" label="Effective to" slotProps={{ inputLabel: { shrink: true } }} value={toDate} onChange={event => onToDateChange(event.target.value)} />
              <FormControl fullWidth>
                <InputLabel id="status-filter-label" shrink>Pricing status</InputLabel>
                <Select labelId="status-filter-label" label="Pricing status" value={status} onChange={event => onStatusChange(event.target.value)} displayEmpty>
                  <MenuItem value="">All statuses</MenuItem>
                  <MenuItem value="ACTIVE">Active</MenuItem>
                  <MenuItem value="SCHEDULED">Scheduled</MenuItem>
                  <MenuItem value="EXPIRED">Expired</MenuItem>
                </Select>
              </FormControl>
              <TextField fullWidth type="number" label="Minimum price" value={minPrice} onChange={event => onMinPriceChange(event.target.value)} slotProps={{ htmlInput: { min: 0, step: '0.01' } }} />
              <TextField fullWidth type="number" label="Maximum price" value={maxPrice} onChange={event => onMaxPriceChange(event.target.value)} slotProps={{ htmlInput: { min: 0, step: '0.01' } }} />
            </Box>
          </Stack>
        </AccordionDetails>
      </Accordion>

      {hasError && <Alert severity="error">Could not load pricing records. Check that the API and database are available.</Alert>}
    </Stack>
  );
}
