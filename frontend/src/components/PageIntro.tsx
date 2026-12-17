import { Box, Chip, Stack, Typography } from '@mui/material';
import TrendingUpOutlined from '@mui/icons-material/TrendingUpOutlined';

export default function PageIntro() {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'flex-end' }} spacing={1.5}>
      <Box>
        <Typography variant="overline" color="primary.main" fontWeight={800} letterSpacing={1.3}>OPERATIONS OVERVIEW</Typography>
        <Typography variant="h4" fontWeight={850} sx={{ letterSpacing: '-1px', mb: .5 }}>Pricing operations</Typography>
        <Typography color="text.secondary">Import store pricing feeds, find product prices and maintain accurate pricing records.</Typography>
      </Box>
      <Chip icon={<TrendingUpOutlined />} label="Pricing workspace" color="primary" variant="outlined" sx={{ alignSelf: { xs: 'flex-start', sm: 'center' }, bgcolor: '#fff', fontWeight: 700 }} />
    </Stack>
  );
}
