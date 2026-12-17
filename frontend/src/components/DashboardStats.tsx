import { Box, Card, CardContent, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';

type Props = { storeCount: number | string; pricingCount: number | string; uploadCount: number };

type StatCardProps = { label: string; value: number | string; icon: ReactNode; background: string; color: string };

function StatCard({ label, value, icon, background, color }: StatCardProps) {
  return (
    <Card sx={{ height: '100%', border: '1px solid #dbe3ee', boxShadow: '0 4px 16px rgba(20,43,74,.045)', transition: 'transform .2s, box-shadow .2s', '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 8px 22px rgba(20,43,74,.08)' } }}>
      <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2.5, '&:last-child': { pb: 2.5 } }}>
        <Box sx={{ width: 48, height: 48, flexShrink: 0, borderRadius: 2.5, bgcolor: background, color, display: 'grid', placeItems: 'center' }}>{icon}</Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" color="text.secondary">{label}</Typography>
          <Typography variant="h4" fontWeight={800} sx={{ mt: .25 }}>{value}</Typography>
        </Box>
      </CardContent>
    </Card>
  );
}

export default function DashboardStats({ storeCount, pricingCount, uploadCount }: Props) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 2 }}>
      <StatCard label="Configured stores" value={storeCount} icon={<StorefrontOutlined />} background="#eaf1ff" color="#2457a6" />
      <StatCard label="Matching pricing records" value={pricingCount} icon={<Inventory2Outlined />} background="#e8f5ef" color="#18845b" />
      <StatCard label="Recent upload jobs" value={uploadCount} icon={<ReceiptLongOutlined />} background="#fff3e5" color="#b96b12" />
    </Box>
  );
}
