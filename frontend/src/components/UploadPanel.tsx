import { useEffect, useRef } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, IconButton, LinearProgress, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import CloudUploadOutlined from '@mui/icons-material/CloudUploadOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import type { CsvPreview } from '../types';

type Props = { file: File | null; preview: CsvPreview | null; previewing: boolean; uploading: boolean; onFileChange: (file: File | null) => void; onPreview: () => void; onUpload: () => void };
export default function UploadPanel({ file, preview, previewing, uploading, onFileChange, onPreview, onUpload }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!file && inputRef.current) inputRef.current.value = ''; }, [file]);
  const clearFile = () => { onFileChange(null); if (inputRef.current) inputRef.current.value = ''; };
  return (
    <Stack spacing={2.5} sx={{ maxWidth: 980 }}>
      <Box><Typography variant="h6" fontWeight={800}>Upload a pricing feed</Typography><Typography variant="body2" color="text.secondary">Preview and validate the CSV before committing any pricing records.</Typography></Box>
      <Alert severity="info">Required columns: Store ID, SKU, Product Name, Price and Date. Dates must use YYYY-MM-DD; prices support up to 2 decimal places. Maximum file size: 10 MB and 50,000 data rows.</Alert>
      <Paper variant="outlined" sx={{ p: { xs: 3, md: 5 }, textAlign: 'center', borderStyle: 'dashed', bgcolor: '#fafcff' }}>
        <Box sx={{ width: 64, height: 64, mx: 'auto', mb: 1.5, borderRadius: 3, bgcolor: '#eaf1ff', color: 'primary.main', display: 'grid', placeItems: 'center' }}><CloudUploadOutlined sx={{ fontSize: 34 }} /></Box>
        <Typography fontWeight={800}>Choose a CSV file</Typography><Typography variant="body2" color="text.secondary" sx={{ mt: .5, mb: 2 }}>Select a pricing feed from your computer.</Typography>
        <Button component="label" variant="outlined" disabled={uploading || previewing}>Browse files<input ref={inputRef} hidden type="file" accept=".csv,text/csv" onChange={e => onFileChange(e.target.files?.[0] ?? null)} /></Button>
        {file && <Paper variant="outlined" sx={{ mt: 2, p: 1.5, display: 'inline-flex', alignItems: 'center', gap: 1 }}><Typography variant="body2" fontWeight={700}>{file.name}</Typography><Typography variant="caption" color="text.secondary">{(file.size / 1024).toFixed(1)} KB</Typography><IconButton size="small" onClick={clearFile} disabled={uploading || previewing}><CloseOutlined fontSize="small" /></IconButton></Paper>}
      </Paper>
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} spacing={2}>
        <Button variant="outlined" size="large" startIcon={previewing ? <CircularProgress size={18} /> : <VisibilityOutlined />} disabled={!file || uploading || previewing} onClick={onPreview}>{previewing ? 'Validating…' : 'Preview and validate'}</Button>
        <Button variant="contained" size="large" startIcon={uploading ? <CircularProgress size={18} color="inherit" /> : <CloudUploadOutlined />} disabled={!file || !preview || preview.validRows === 0 || uploading || previewing} onClick={onUpload}>{uploading ? 'Importing…' : 'Confirm and import'}</Button>
      </Stack>
      {(uploading || previewing) && <LinearProgress />}
      {preview && <Stack spacing={1.5}>
        <Typography variant="subtitle1" fontWeight={800}>Validation summary · {preview.fileName}</Typography>
        <Stack direction="row" spacing={1} flexWrap="wrap"><Chip color="default" label={`${preview.totalRows} total rows`} /><Chip color="success" label={`${preview.validRows} valid`} /><Chip color={preview.invalidRows ? 'error' : 'default'} label={`${preview.invalidRows} invalid`} /></Stack>
        {preview.invalidRows > 0 && <Alert severity="warning">Only valid rows will be imported. The preview below shows up to 20 rows; {preview.errorsTruncated ? 'additional row errors are not displayed in this preview.' : 'all invalid rows are represented in this preview.'}</Alert>}
        {preview.validRows === 0 && <Alert severity="error">There are no valid rows to import. Correct the CSV and preview it again.</Alert>}
        <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}><Table size="small"><TableHead><TableRow>{['Row','Store','SKU','Product','Price','Date','Validation'].map(h => <TableCell key={h} sx={{ fontWeight: 800 }}>{h}</TableCell>)}</TableRow></TableHead><TableBody>{preview.previewRows.map(row => <TableRow key={row.row}><TableCell>{row.row}</TableCell><TableCell>{row.storeId}</TableCell><TableCell>{row.sku}</TableCell><TableCell>{row.productName}</TableCell><TableCell>{row.price}</TableCell><TableCell>{row.date}</TableCell><TableCell>{row.valid ? <Chip size="small" color="success" label="Valid" /> : <Typography variant="caption" color="error.main">{row.message}</Typography>}</TableCell></TableRow>)}</TableBody></Table></TableContainer>
        {preview.totalRows > preview.previewRows.length && <Typography variant="caption" color="text.secondary">Showing first {preview.previewRows.length} of {preview.totalRows} rows. The server validates every row before enabling import.</Typography>}
      </Stack>}
    </Stack>
  );
}
