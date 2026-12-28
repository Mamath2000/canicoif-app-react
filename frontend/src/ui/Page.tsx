import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { colors } from '../app/theme';
import { usePhone } from './usePhone';
import Icon from './Icon';

type Props = { title: string; badge?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: boolean; children: ReactNode };

// Page with its title bar. badge: next to the title. back: arrow to the previous page, on phones.
export default function Page({ title, badge, subtitle, actions, back, children }: Props) {
  const phone = usePhone();
  const navigate = useNavigate();
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%' }}>
      <Box
        component="header"
        sx={{
          flex: 'none', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px 16px',
          bgcolor: '#fff', borderBottom: `1px solid ${colors.line}`, p: phone ? '8px 16px' : '18px 28px', minHeight: phone ? 61 : 81,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: '4px', minWidth: 0 }}>
          {phone && back && <IconButton aria-label="Retour" onClick={() => navigate(-1)} sx={{ ml: '-8px' }}><Icon name="left" size={22} /></IconButton>}
          <Box sx={{ minWidth: 0 }}>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: '10px' }}>
              <Typography variant="h1" sx={{ fontSize: phone ? 19 : 24, overflowWrap: 'anywhere' }}>{title}</Typography>
              {badge}
            </Box>
            {subtitle && <Typography color="textSecondary" sx={{ mt: '4px' }}>{subtitle}</Typography>}
          </Box>
        </Box>
        {actions && <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>{actions}</Box>}
      </Box>
      <Box sx={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', p: phone ? '16px' : '20px 28px 28px' }}>{children}</Box>
    </Box>
  );
}
