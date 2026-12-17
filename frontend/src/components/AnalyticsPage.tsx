import { Alert, Box, Card, CardContent, CircularProgress, FormControl, InputLabel, MenuItem, Select, Stack, Typography } from '@mui/material';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ReactNode } from 'react';
import type { AnalyticsResult, CountryOption } from '../types';

type Props = {
  data?: AnalyticsResult;
  loading: boolean;
  error: boolean;
  countries: CountryOption[];
  country: string;
  onCountryChange: (country: string) => void;
};

const cardSx = {
  height: '100%',
  border: '1px solid #dbe3ee',
  borderRadius: 3,
  boxShadow: '0 4px 16px rgba(20,43,74,.04)',
};

function StatCard({ label, value, helper }: { label: string; value: number; helper: string }) {
  return (
    <Card sx={{ ...cardSx, minHeight: 126 }}>
      <CardContent>
        <Typography variant="body2" color="text.secondary">{label}</Typography>
        <Typography variant="h4" fontWeight={800} sx={{ my: .75 }}>{value.toLocaleString()}</Typography>
        <Typography variant="caption" color="text.secondary">{helper}</Typography>
      </CardContent>
    </Card>
  );
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <Card sx={cardSx}>
      <CardContent>
        <Typography fontWeight={800}>{title}</Typography>
        <Typography variant="caption" color="text.secondary">{subtitle}</Typography>
        <Box sx={{ width: '100%', height: 280, mt: 2 }}>{children}</Box>
      </CardContent>
    </Card>
  );
}

export default function AnalyticsPage({ data, loading, error, countries, country, onCountryChange }: Props) {
  if (loading && !data) return <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 320 }}><CircularProgress /></Box>;
  if (error && !data) return <Alert severity="error">Analytics could not be loaded. Check API and database availability, then retry.</Alert>;
  if (!data) return <Alert severity="info">No analytics data is available yet. Seed the sample dataset or upload pricing records.</Alert>;

  const summary = data.summary;
  const empty = summary.pricingRecords === 0;

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={2}>
        <Box>
          <Typography variant="h5" fontWeight={800}>Retail analytics</Typography>
          <Typography variant="body2" color="text.secondary">Operational overview across countries, stores and pricing records.</Typography>
        </Box>
        <FormControl sx={{ minWidth: 220 }}>
          <InputLabel id="analytics-country-label" shrink>Analytics scope</InputLabel>
          <Select labelId="analytics-country-label" label="Analytics scope" value={country} onChange={event => onCountryChange(event.target.value)} displayEmpty>
            <MenuItem value="">All countries</MenuItem>
            {countries.map(item => <MenuItem key={item.countryCode} value={item.name}>{item.name}</MenuItem>)}
          </Select>
        </FormControl>
      </Stack>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' }, gap: 2 }}>
        <StatCard label="Countries" value={summary.countries} helper="Countries in selected scope" />
        <StatCard label="Stores" value={summary.stores} helper="Active configured stores" />
        <StatCard label="Pricing records" value={summary.pricingRecords} helper="All effective-date records" />
        <StatCard label="Failed / partial uploads" value={summary.failedUploadJobs} helper={`${summary.uploadJobs} total upload jobs across all countries`} />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
        <ChartCard title="Stores by country" subtitle="Number of active stores in each country">
          {data.storesByCountry.length ? (
            <ResponsiveContainer><BarChart data={data.storesByCountry} margin={{ top: 8, right: 12, left: -16, bottom: 30 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="countryCode" angle={-25} textAnchor="end" interval={0} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="stores" name="Stores" fill="#2457a6" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer>
          ) : <EmptyChart />}
        </ChartCard>

        <ChartCard title="Pricing records by country" subtitle="Record volume, not monetary value">
          {data.pricingByCountry.length ? (
            <ResponsiveContainer><BarChart data={data.pricingByCountry} margin={{ top: 8, right: 12, left: -16, bottom: 30 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="country" angle={-25} textAnchor="end" interval={0} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="records" name="Records" fill="#18845b" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer>
          ) : <EmptyChart />}
        </ChartCard>

        <ChartCard title="Pricing records by currency" subtitle="Currencies are kept separate; unlike currencies are never added together">
          {data.recordsByCurrency.length ? (
            <ResponsiveContainer><PieChart><Pie data={data.recordsByCurrency} dataKey="records" nameKey="currency" cx="50%" cy="48%" outerRadius={88} label={({ name, value }) => `${name}: ${value}`}><Cell fill="#2457a6" /><Cell fill="#18845b" /><Cell fill="#d58b24" /><Cell fill="#805ad5" /><Cell fill="#d45b72" /></Pie><Tooltip /><Legend /></PieChart></ResponsiveContainer>
          ) : <EmptyChart />}
        </ChartCard>

        <ChartCard title="Effective pricing trend" subtitle="Number of pricing records by effective month">
          {data.monthlyTrend.length ? (
            <ResponsiveContainer><BarChart data={data.monthlyTrend} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="records" name="Records" fill="#805ad5" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer>
          ) : <EmptyChart />}
        </ChartCard>
      </Box>

      <Card sx={cardSx}>
        <CardContent>
          <Typography fontWeight={800} gutterBottom>Pricing lifecycle</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 2 }}>
            {[
              { label: 'Active', value: summary.activeRecords },
              { label: 'Scheduled', value: summary.scheduledRecords },
              { label: 'Expired', value: summary.expiredRecords },
            ].map(item => (
              <Box key={item.label} sx={{ border: '1px solid #e2e8f0', borderRadius: 2, p: 2, bgcolor: '#fbfcfe' }}>
                <Typography variant="body2" color="text.secondary">{item.label}</Typography>
                <Typography variant="h5" fontWeight={800}>{item.value.toLocaleString()}</Typography>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>
      {empty && <Alert severity="info">No pricing records match this scope. Choose another country or add pricing data.</Alert>}
    </Stack>
  );
}

function EmptyChart() {
  return <Box sx={{ height: '100%', display: 'grid', placeItems: 'center', color: 'text.secondary' }}><Typography variant="body2">No data for this selection</Typography></Box>;
}
