import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Stack, TextField, Typography } from '@mui/material';
import type { PricingRecord } from '../types';

type Props = { record: PricingRecord | null; price: string; saving: boolean; onPriceChange: (value: string) => void; onClose: () => void; onSave: () => void };
export default function EditPriceDialog({ record, price, saving, onPriceChange, onClose, onSave }: Props) {
  const invalidPrice = !price.trim() || !Number.isFinite(Number(price)) || Number(price) < 0 || Number(price) > 999999999.99 || Math.round(Number(price) * 100) !== Number(price) * 100;
  return (
    <Dialog open={Boolean(record)} onClose={() => !saving && onClose()} fullWidth maxWidth="xs">
      <DialogTitle sx={{ pb: 1 }}>Edit pricing</DialogTitle>
      <DialogContent><Stack spacing={2} sx={{ pt: 1 }}>
        <Paper variant="outlined" sx={{ p: 1.5, bgcolor: '#f8faff' }}><Typography variant="body2" fontWeight={700}>{record?.productName}</Typography><Typography variant="caption" color="text.secondary">{record?.storeId} · {record?.sku}</Typography></Paper>
        <TextField autoFocus fullWidth label="New price" type="number" value={price} onChange={e => onPriceChange(e.target.value)} slotProps={{ htmlInput: { min: 0, step: '0.01' } }} />
        <Alert severity="info" icon={false}><Typography variant="caption">Record version: {record?.version}. If another user updates this record first, the save will be rejected to prevent overwriting their change.</Typography></Alert>
      </Stack></DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={onClose} disabled={saving}>Cancel</Button><Button variant="contained" onClick={onSave} disabled={saving || invalidPrice}>{saving ? 'Saving…' : 'Save changes'}</Button></DialogActions>
    </Dialog>
  );
}
