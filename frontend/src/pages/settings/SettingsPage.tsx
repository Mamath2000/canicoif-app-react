import type { ComponentType } from 'react';
import { Navigate, NavLink, useParams } from 'react-router';
import Box from '@mui/material/Box';
import { colors } from '../../app/theme';
import Page from '../../ui/Page';
import { usePhone } from '../../ui/usePhone';
import AuditSection from './AuditSection';
import RemindersSection from './RemindersSection';
import SalonSection from './SalonSection';
import SecuritySection from './SecuritySection';
import UsersSection from './UsersSection';

const SECTIONS: Record<string, { label: string; Content: ComponentType }> = {
  salon: { label: 'Salon et horaires', Content: SalonSection },
  rappels: { label: 'Rappels SMS', Content: RemindersSection },
  utilisateurs: { label: 'Utilisateurs', Content: UsersSection },
  securite: { label: 'Sécurité', Content: SecuritySection },
  journal: { label: 'Journal', Content: AuditSection },
};

export default function SettingsPage() {
  const phone = usePhone();
  const { section = '' } = useParams();
  const current = SECTIONS[section];
  if (!current) return <Navigate to={`/parametres/${Object.keys(SECTIONS)[0]}`} replace />;
  return (
    <Page title="Paramètres" back>
      <Box sx={{ display: 'flex', flexDirection: phone ? 'column' : 'row', gap: '20px', alignItems: phone ? 'stretch' : 'flex-start' }}>
        <Box
          component="nav"
          aria-label="Sections des paramètres"
          sx={{
            flex: 'none', width: phone ? 'auto' : 200, display: 'flex', flexDirection: phone ? 'row' : 'column', flexWrap: 'wrap', gap: '2px',
            '& a': { height: 44, px: '14px', display: 'flex', alignItems: 'center', borderRadius: '8px', color: colors.muted, fontWeight: 600, textDecoration: 'none' },
            '& a:hover': { color: colors.text },
            '& a.active': { bgcolor: colors.segment, color: colors.text },
          }}
        >
          {Object.entries(SECTIONS).map(([key, { label }]) => <NavLink key={key} to={`/parametres/${key}`} replace={phone}>{label}</NavLink>)}
        </Box>
        <Box sx={{ flex: '1 1 0', minWidth: 0 }}><current.Content /></Box>
      </Box>
    </Page>
  );
}
