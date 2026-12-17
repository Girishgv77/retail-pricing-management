import { Alert, Snackbar } from '@mui/material';
import type { ToastState } from '../types';

type Props = { toast: ToastState; onClose: () => void };

export default function ToastMessage({ toast, onClose }: Props) {
  return (
    <Snackbar
      open={toast.open}
      autoHideDuration={3500}
      onClose={onClose}
      anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      sx={{ top: { xs: 12, sm: 20 } }}
    >
      <Alert onClose={onClose} severity={toast.severity} variant="filled" elevation={6} sx={{ minWidth: { xs: 'calc(100vw - 32px)', sm: 360 }, maxWidth: 560, boxShadow: '0 8px 28px rgba(15,23,42,.18)' }}>
        {toast.message}
      </Alert>
    </Snackbar>
  );
}
