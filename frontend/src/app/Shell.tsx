import { useEffect, useState } from 'react';
import { Link, Outlet } from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Snackbar from '@mui/material/Snackbar';
import { listen } from '../api/client';
import { useFetch } from '../api/useFetch';
import { usePhone } from '../ui/usePhone';
import BottomBar from './BottomBar';
import Sidebar from './Sidebar';
import { colors } from './theme';

// Frame of every page: side menu on a computer, bottom bar on a phone
export default function Shell() {
  const phone = usePhone();
  const { data: banner } = useFetch<{ testBanner: boolean; smsCapReached: boolean }>('/api/banner');
  const [message, setMessage] = useState('');
  const [done, setDone] = useState('');
  useEffect(() => listen('message', setMessage), []);
  useEffect(() => listen('done', setDone), []);

  return (
    <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {banner?.testBanner && (
        <Box role="status" sx={{ flex: 'none', bgcolor: colors.error, color: '#fff', textAlign: 'center', fontWeight: 700, fontSize: 13, p: '2px' }}>VERSION DE TEST</Box>
      )}
      {banner?.smsCapReached && (
        <Box role="status" sx={{ flex: 'none', bgcolor: '#FFF1DC', color: '#7A4800', textAlign: 'center', fontWeight: 600, fontSize: 13, p: '4px', '& a': { color: 'inherit' } }}>
          Plafond mensuel de SMS atteint : plus aucun rappel ne part. <Link to="/parametres/rappels">Modifier le plafond</Link>
        </Box>
      )}
      <Box sx={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: phone ? 'column-reverse' : 'row' }}>
        {phone ? <BottomBar /> : <Sidebar />}
        <Box component="main" sx={{ flex: '1 1 0', minWidth: 0, minHeight: 0 }}><Outlet /></Box>
      </Box>
      <Snackbar open={Boolean(message)} anchorOrigin={{ vertical: 'top', horizontal: 'center' }} onClose={(_, reason) => { if (reason !== 'clickaway') setMessage(''); }}>
        <Alert severity="error" variant="filled" onClose={() => setMessage('')}>{message}</Alert>
      </Snackbar>
      <Snackbar open={Boolean(done)} autoHideDuration={4000} onClose={() => setDone('')} sx={{ bottom: { xs: '96px !important', md: '24px !important' } }}>
        <Alert severity="success" variant="filled">{done}</Alert>
      </Snackbar>
    </Box>
  );
}
