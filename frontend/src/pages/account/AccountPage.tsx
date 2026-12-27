import { useState } from 'react';
import { startRegistration } from '@simplewebauthn/browser';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import { Link } from 'react-router';
import { api, errorMessage } from '../../api/client';
import { useFetch } from '../../api/useFetch';
import { useSession } from '../../app/session';
import { colors } from '../../app/theme';
import { capitalize, formatInstant } from '../../lib/time';
import Card from '../../ui/Card';
import Page from '../../ui/Page';
import Tag from '../../ui/Tag';
import { usePhone } from '../../ui/usePhone';
import EnrollTotp, { type Enrolment } from './EnrollTotp';
import PasswordDialog, { type ProtectedAction } from './PasswordDialog';
import RecoveryCodes from './RecoveryCodes';

type Item = { id: string; name?: string; device?: string; createdAt: string; lastUsedAt?: string; ip?: string; current?: boolean };
type Account = {
  twoFactor: { available: boolean; enabled: boolean; required: boolean; recoveryCodesLeft: number };
  passkeysAvailable: boolean;
  passkeys: Item[];
  devices: Item[];
  sessions: Item[];
};

const since = (instant?: string) => (instant ? formatInstant(instant) : 'jamais');

// Protection of one's own account: second factor, passkeys, trusted devices, open sessions
export default function AccountPage() {
  const phone = usePhone();
  const { user, signOut } = useSession();
  const { data, error: loadError, reload } = useFetch<Account>('/api/account', { failure: "La sécurité du compte n'a pas été chargée." });
  const [error, setError] = useState('');
  const [action, setAction] = useState<ProtectedAction>();
  const [enrolment, setEnrolment] = useState<Enrolment>();
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>();

  const enable: ProtectedAction = {
    title: 'Activer la double authentification',
    run: async (password) => setEnrolment((await api.post<Enrolment>('/api/account/totp/setup', { password })).data),
  };
  const disable: ProtectedAction = {
    title: 'Désactiver la double authentification',
    run: (password) => api.post('/api/account/totp/disable', { password }),
  };
  const renewCodes: ProtectedAction = {
    title: 'Nouveaux codes de secours',
    run: async (password) => setRecoveryCodes((await api.post<{ recoveryCodes: string[] }>('/api/account/recovery-codes', { password })).data.recoveryCodes),
  };
  const addPasskey: ProtectedAction = {
    title: "Ajouter une clé d'accès",
    withName: true,
    run: async (password, name) => {
      const { data: optionsJSON } = await api.post('/api/account/passkeys/options', { password });
      await api.post('/api/account/passkeys', { response: await startRegistration({ optionsJSON }), name });
    },
  };

  const remove = async (kind: string, id: string) => {
    setError('');
    try {
      await api.delete(`/api/account/${kind}/${id}`);
      reload();
    } catch (err) {
      setError(errorMessage(err, "Rien n'a été retiré."));
    }
  };

  const list = (kind: string, items: Item[], describe: (item: Item) => string) => (
    <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
      {items.length === 0 && <Typography component="li" color="textSecondary">Aucun</Typography>}
      {items.map((item) => (
        <Box component="li" key={item.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, py: 1, minHeight: 56, borderTop: `1px solid ${colors.line}` }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 600 }}>{item.name || item.device}</Typography>
            <Typography variant="body2" color="textSecondary">{describe(item)}</Typography>
          </Box>
          {item.current ? <Tag>Cette session</Tag> : <Button color="error" aria-label={`Retirer ${item.name || item.device}`} onClick={() => remove(kind, item.id)}>Retirer</Button>}
        </Box>
      ))}
    </Box>
  );

  const closeDialog = () => { setEnrolment(undefined); setRecoveryCodes(undefined); reload(); };
  return (
    <Page
      title={phone ? 'Mon compte' : `Mon compte : ${capitalize(user.username)}`}
      back
      actions={phone && (
        <>
          {user.role === 'admin' && <Button component={Link} to="/parametres">Paramètres</Button>}
          <Button onClick={signOut}>Déconnexion</Button>
        </>
      )}
    >
      {(error || loadError) && <Alert severity="error" sx={{ mb: 2 }}>{error || loadError}</Alert>}
      {data && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: 760 }}>
          <Card title="Double authentification" action={<Tag tone={data.twoFactor.enabled ? 'success' : 'neutral'} icon={data.twoFactor.enabled ? "check" : undefined}>{data.twoFactor.enabled ? 'Activée' : 'Non activée'}</Tag>}>
            {!data.twoFactor.available && <Typography color="textSecondary">Elle n'est pas configurée sur le serveur.</Typography>}
            {data.twoFactor.available && (
              <>
                <Typography color="textSecondary" sx={{ pb: 2 }}>
                  {data.twoFactor.enabled ? `Codes de secours restants : ${data.twoFactor.recoveryCodesLeft}.` : 'Un code du téléphone est demandé en plus du mot de passe.'}
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {!data.twoFactor.enabled && <Button variant="contained" color="primary" onClick={() => setAction(enable)}>Activer</Button>}
                  {data.twoFactor.enabled && <Button onClick={() => setAction(renewCodes)}>Nouveaux codes de secours</Button>}
                  {data.twoFactor.enabled && !data.twoFactor.required && <Button color="error" onClick={() => setAction(disable)}>Désactiver</Button>}
                </Box>
              </>
            )}
          </Card>
          <Card title="Clés d'accès" action={data.passkeysAvailable && <Button onClick={() => setAction(addPasskey)}>Ajouter une clé</Button>}>
            <Typography color="textSecondary" sx={{ pb: 1 }}>Connexion par empreinte, visage ou code de l'appareil, sans mot de passe.</Typography>
            {list('passkeys', data.passkeys, (p) => `Ajoutée le ${since(p.createdAt)}, utilisée : ${since(p.lastUsedAt)}`)}
          </Card>
          <Card title="Appareils de confiance">{list('devices', data.devices, (d) => `Depuis le ${since(d.createdAt)}, utilisé : ${since(d.lastUsedAt)}`)}</Card>
          <Card title="Sessions ouvertes">{list('sessions', data.sessions, (s) => `Ouverte le ${since(s.createdAt)}, adresse ${s.ip}`)}</Card>
        </Box>
      )}
      {action && <PasswordDialog action={action} onClose={() => setAction(undefined)} onDone={() => { setAction(undefined); reload(); }} />}
      <Dialog open={Boolean(enrolment || recoveryCodes)} onClose={enrolment ? closeDialog : undefined} maxWidth="xs" fullWidth>
        <DialogTitle>{enrolment ? 'Activer la double authentification' : 'Codes de secours'}</DialogTitle>
        <DialogContent>
          {enrolment && <EnrollTotp enrolment={enrolment} onDone={closeDialog} />}
          {recoveryCodes && <RecoveryCodes codes={recoveryCodes} onDone={closeDialog} />}
        </DialogContent>
      </Dialog>
    </Page>
  );
}
