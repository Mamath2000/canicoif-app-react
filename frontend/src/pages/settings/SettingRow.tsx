import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { colors } from '../../app/theme';

// One setting: name and explanation on the left, control on the right
export default function SettingRow({ title, text, children }: { title: string; text?: ReactNode; children: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 24px', py: '16px', borderTop: `1px solid ${colors.line}` }}>
      <Box sx={{ flex: '1 1 280px', minWidth: 0 }}>
        <Typography variant="h3">{title}</Typography>
        {text && <Typography color="textSecondary" sx={{ maxWidth: 480 }}>{text}</Typography>}
      </Box>
      <Box sx={{ flex: '0 1 340px', minWidth: 0 }}>{children}</Box>
    </Box>
  );
}
