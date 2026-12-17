import { AppBar, Box, Chip, Toolbar, Typography } from '@mui/material';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';

export default function AppHeader() {
  return (
    <AppBar position="static" elevation={0} sx={{ background: 'linear-gradient(105deg, #142b4a 0%, #1d4778 58%, #2457a6 100%)', borderBottom: '1px solid rgba(255,255,255,.14)' }}>
      <Toolbar sx={{ minHeight: { xs: 64, md: 74 }, px: { xs: 2, md: 4 } }}>
        <Box sx={{ width: 42, height: 42, borderRadius: 2.5, bgcolor: 'rgba(255,255,255,.13)', border: '1px solid rgba(255,255,255,.16)', display: 'grid', placeItems: 'center', mr: 1.5 }}>
          <Inventory2Outlined />
        </Box>
        <Box sx={{ flexGrow: 1 }}>
          <Typography variant="h6" fontWeight={800} letterSpacing="-.35px">Retail Pricing</Typography>
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,.72)' }}>Pricing operations workspace</Typography>
        </Box>
        <Chip label="Management portal" variant="outlined" sx={{ color: '#e5efff', borderColor: 'rgba(255,255,255,.3)', bgcolor: 'rgba(255,255,255,.06)', display: { xs: 'none', sm: 'flex' } }} />
      </Toolbar>
    </AppBar>
  );
}
