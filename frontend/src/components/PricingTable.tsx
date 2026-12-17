import { Alert, Box, Button, Chip, CircularProgress, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography } from '@mui/material';
import EditOutlined from '@mui/icons-material/EditOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import type { PricingRecord } from '../types';

type Props = { records: PricingRecord[]; isLoading: boolean; page: number; totalPages: number; total: number; isFetching: boolean; onEdit: (record: PricingRecord) => void; onHistory: (record: PricingRecord) => void; onPrevious: () => void; onNext: () => void };
const money = (value: string, currency: string) => {
  const amount = Number(value);
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount); }
  catch { return `${currency} ${value}`; }
};

export default function PricingTable({ records, isLoading, page, totalPages, total, isFetching, onEdit, onHistory, onPrevious, onNext }: Props) {
  return (
    <>
      <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}><Table sx={{ minWidth: 980 }}>
        <TableHead><TableRow sx={{ bgcolor: '#f6f8fc' }}>{['Store','Country','SKU','Product','Effective date','Price','Status','Version',''].map((heading, index) => <TableCell key={`${heading}-${index}`} sx={{ fontWeight: 800, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: .5 }}>{heading}</TableCell>)}</TableRow></TableHead>
        <TableBody>
          {isLoading ? <TableRow><TableCell colSpan={9} align="center" sx={{ py: 6 }}><CircularProgress size={26} /></TableCell></TableRow> : records.map(record => (
            <TableRow key={record._id} hover>
              <TableCell><Typography fontWeight={700} variant="body2">{record.storeId}</Typography></TableCell>
              <TableCell>{record.country || record.countryCode || '—'}</TableCell>
              <TableCell><Chip size="small" label={record.sku} variant="outlined" /></TableCell>
              <TableCell><Typography fontWeight={600} variant="body2">{record.productName}</Typography></TableCell>
              <TableCell>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(record.effectiveDate))}</TableCell>
              <TableCell><Typography fontWeight={800}>{money(record.price, record.currencyCode)}</Typography></TableCell>
              <TableCell><Chip size="small" label={record.status || 'ACTIVE'} color={record.status === 'SCHEDULED' ? 'info' : record.status === 'EXPIRED' ? 'default' : 'success'} /></TableCell>
              <TableCell><Chip size="small" label={`v${record.version}`} color="default" /></TableCell>
              <TableCell align="right"><Stack direction="row" spacing={.75} justifyContent="flex-end"><Tooltip title="View pricing history"><Button size="small" color="inherit" startIcon={<HistoryOutlined />} onClick={() => onHistory(record)}>History</Button></Tooltip><Tooltip title="Edit price"><Button size="small" variant="outlined" startIcon={<EditOutlined />} onClick={() => onEdit(record)}>Edit</Button></Tooltip></Stack></TableCell>
            </TableRow>
          ))}
          {!isLoading && !records.length && <TableRow><TableCell colSpan={9} align="center" sx={{ py: 6 }}><Typography fontWeight={700}>No pricing records found</Typography><Typography variant="body2" color="text.secondary">Try changing or clearing your search filters.</Typography></TableCell></TableRow>}
        </TableBody>
      </Table></TableContainer>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
        <Typography variant="body2" color="text.secondary">Page {page + 1} of {totalPages} · {total} records</Typography>
        <Stack direction="row" spacing={1}><Button variant="outlined" disabled={page === 0 || isFetching} onClick={onPrevious}>Previous</Button><Button variant="contained" disabled={page + 1 >= totalPages || isFetching} onClick={onNext}>Next</Button></Stack>
      </Stack>
    </>
  );
}
