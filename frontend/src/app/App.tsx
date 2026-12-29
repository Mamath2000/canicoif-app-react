import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { api, emit, errorMessage, listen } from '../api/client';
import type { Session, Settings } from '../api/types';
import { useFetch } from '../api/useFetch';
import AgendaPage from '../pages/agenda/AgendaPage';
import AccountPage from '../pages/account/AccountPage';
import AnimalsPage from '../pages/animals/AnimalsPage';
import ClientPage from '../pages/clients/ClientPage';
import ClientsPage from '../pages/clients/ClientsPage';
import LoginPage from '../pages/login/LoginPage';
import { SessionContext } from './session';
import Shell from './Shell';

// Rarely opened: loaded on demand
const RemindersPage = lazy(() => import('../pages/reminders/RemindersPage'));
const SettingsPage = lazy(() => import('../pages/settings/SettingsPage'));
const StatsPage = lazy(() => import('../pages/stats/StatsPage'));

export default function App() {
  const [session, setSession] = useState<Session>();
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.get<Session>('/api/auth/me').then(({ data }) => { setSession(data); setError(''); }, (err) => setError(errorMessage(err, 'Canicoif ne répond pas.')));
  }, []);
  useEffect(() => {
    load();
    const stop = [listen('signed-out', load), listen('account', load)];
    return () => stop.forEach((off) => off());
  }, [load]);

  const settings = useFetch<Settings>(session?.user ? '/api/settings' : null, { keep: true });
  const signOut = useCallback(async () => {
    try {
      await api.post('/api/auth/logout');
      load();
    } catch (err) {
      emit('message', errorMessage(err, "La déconnexion n'a pas abouti."));
    }
  }, [load]);
  const value = useMemo(
    () => (session?.user && settings.data ? { user: session.user, settings: settings.data, trustedDeviceDays: session.trustedDeviceDays, signOut } : null),
    [session, settings.data, signOut],
  );

  const failure = error || (session?.user && !settings.data && settings.error);
  if (failure && !value) {
    return <Alert severity="error" action={<Button size="small" onClick={() => window.location.reload()}>Réessayer</Button>}>{failure}</Alert>;
  }
  if (!session) return null;
  if (!session.user) return <LoginPage session={session} onSession={setSession} />;
  if (!value) return null;

  return (
    <SessionContext value={value}>
      <Suspense>
        <Routes>
          <Route element={<Shell />}>
            {value.settings.statsAccess && <Route path="statistiques" element={<StatsPage />} />}
            <Route path="agenda" element={<AgendaPage />} />
            <Route path="clients" element={<ClientsPage />} />
            <Route path="animaux" element={<AnimalsPage />} />
            <Route path="clients/:id" element={<ClientPage />} />
            {value.settings.smsEnabled && <Route path="rappels" element={<RemindersPage />} />}
            <Route path="compte" element={<AccountPage />} />
            {value.user.role === 'admin' && <Route path="parametres/:section?" element={<SettingsPage />} />}
            <Route path="*" element={<Navigate to="/agenda" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </SessionContext>
  );
}
