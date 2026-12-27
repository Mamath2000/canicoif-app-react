import { Link, NavLink } from 'react-router';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import { capitalize } from '../lib/time';
import Icon from '../ui/Icon';
import Logo from './Logo';
import MiniCalendar from './MiniCalendar';
import RecentAnimals from './RecentAnimals';
import { navigation } from './navigation';
import { useSession } from './session';
import { colors } from './theme';

const linkStyle = {
  display: 'flex', alignItems: 'center', gap: '12px', height: 44, px: '12px', borderRadius: '8px', textDecoration: 'none', fontWeight: 600, color: colors.darkText,
  '& svg': { color: '#A9A99B' },
  '&:hover': { bgcolor: '#35352A' },
  '&.active': { color: '#fff', bgcolor: colors.darkActive, '& svg': { color: colors.accentOnDark } },
};

export default function Sidebar() {
  const session = useSession();
  const { user, signOut } = session;
  return (
    <Box component="nav" aria-label="Navigation principale" sx={{ flex: 'none', width: 233, bgcolor: colors.dark, p: '16px 14px', display: 'flex', flexDirection: 'column', gap: '22px', minHeight: 0 }}>
      <Logo height={46} />
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 'none' }}>
        {navigation(session).map(({ to, label, icon }) => <Box key={to} component={NavLink} to={to} sx={linkStyle}><Icon name={icon} size={19} />{label}</Box>)}
      </Box>
      <MiniCalendar />
      <RecentAnimals />
      <Box sx={{ mt: 'auto', flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: colors.darkText, fontSize: 13 }}>
        <Box component={Link} to="/compte" aria-label={`${capitalize(user.username)} · ${import.meta.env.VITE_VERSION} (mon compte)`} title={import.meta.env.VITE_GIT_REF || undefined} sx={{ color: 'inherit', textDecoration: 'none', minHeight: 44, display: 'flex', alignItems: 'center', minWidth: 0, '&:hover': { color: '#fff' } }}>
          {capitalize(user.username)} · {import.meta.env.VITE_VERSION}
        </Box>
        <Box sx={{ display: 'flex' }}>
          {user.role === 'admin' && (
            <IconButton component={NavLink} to="/parametres" aria-label="Paramètres" sx={{ '&.active, &:hover': { bgcolor: colors.darkActive } }}><Icon name="settings" /></IconButton>
          )}
          <IconButton aria-label="Déconnexion" onClick={signOut} sx={{ '&:hover': { bgcolor: colors.darkActive } }}><Icon name="logout" /></IconButton>
        </Box>
      </Box>
    </Box>
  );
}
