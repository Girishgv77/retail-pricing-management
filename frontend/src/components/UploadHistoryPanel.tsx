import { Alert, Box, Chip, LinearProgress, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import type { UploadJob } from '../types';

export default function UploadHistoryPanel({ uploads, isLoading }: { uploads: UploadJob[]; isLoading: boolean }) {
  return (
    <Stack spacing={2.5}>
      <Box><Typography variant="h6" fontWeight={800}>Upload history</Typography><Typography variant="body2" color="text.secondary">Review recent imports and validation results.</Typography></Box>
      {isLoading ? <LinearProgress /> : <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}><Table sx={{ minWidth: 760 }}>
        <TableHead><TableRow sx={{ bgcolor: '#f6f8fc' }}>{['File','Status','Rows','Imported','Failed','Uploaded'].map(label => <TableCell key={label} sx={{ fontWeight: 800, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase' }}>{label}</TableCell>)}</TableRow></TableHead>
        <TableBody>{uploads.map(upload => <TableRow key={upload._id} hover><TableCell><Typography variant="body2" fontWeight={700}>{upload.fileName}</Typography></TableCell><TableCell><Chip size="small" label={upload.status.replace(/_/g, ' ')} color={upload.failedRecords ? 'warning' : 'success'} /></TableCell><TableCell>{upload.totalRecords}</TableCell><TableCell>{upload.successRecords}</TableCell><TableCell>{upload.failedRecords}</TableCell><TableCell>{new Date(upload.createdAt).toLocaleString()}</TableCell></TableRow>)}
          {!uploads.length && <TableRow><TableCell colSpan={6} align="center" sx={{ py: 5 }}><Typography fontWeight={700}>No upload activity yet</Typography><Typography variant="body2" color="text.secondary">Your processed files will appear here.</Typography></TableCell></TableRow>}</TableBody>
      </Table></TableContainer>}
      {uploads.filter(upload => upload.errors?.length).slice(0, 1).map(upload => <Alert key={upload._id} severity="warning"><Typography fontWeight={800} variant="body2">Validation details — {upload.fileName}</Typography>{upload.errors?.slice(0, 5).map((item, index) => <Typography key={index} variant="body2">Row {item.row}: {item.message}</Typography>)}{upload.errorsTruncated && <Typography variant="body2">Additional errors were omitted from the stored preview to keep the job record bounded.</Typography>}</Alert>)}
    </Stack>
  );
}
