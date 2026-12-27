import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { SxProps } from '@mui/material/styles';
import { colors } from '../app/theme';

export default function Card({ title, action, children, sx }: { title?: string; action?: ReactNode; children: ReactNode; sx?: SxProps }) {
  return (
    <Box component="section" aria-label={title} sx={{ bgcolor: '#fff', border: `1px solid ${colors.line}`, borderRadius: '12px', p: { xs: '14px', md: '20px' }, minWidth: 0, ...(sx as object) }}>
      {title && (
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, pb: '14px', flexWrap: 'wrap' }}>
          <Typography variant="h2">{title}</Typography>
          {action}
        </Box>
      )}
      {children}
    </Box>
  );
}
