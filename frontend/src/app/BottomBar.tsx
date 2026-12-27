import { NavLink } from 'react-router';
import Box from '@mui/material/Box';
import Icon from '../ui/Icon';
import { navigation } from './navigation';
import { useSession } from './session';
import { colors } from './theme';

export default function BottomBar() {
  const entries = navigation(useSession());
  return (
    <Box
      component="nav"
      aria-label="Navigation principale"
      sx={{
        flex: 'none', bgcolor: '#fff', borderTop: `1px solid ${colors.line}`, display: 'grid', gridAutoFlow: 'column', gridAutoColumns: 'minmax(0, 1fr)', p: '6px 0 max(8px, env(safe-area-inset-bottom))',
        '& a': { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px', py: '6px', minHeight: 44, textDecoration: 'none', fontSize: 12, fontWeight: 600, color: colors.muted },
        '& a.active': { color: colors.primary },
      }}
    >
      {entries.map(({ to, short, icon, phoneIcon }) => <NavLink key={to} to={to}><Icon name={phoneIcon || icon} size={22} />{short}</NavLink>)}
    </Box>
  );
}
