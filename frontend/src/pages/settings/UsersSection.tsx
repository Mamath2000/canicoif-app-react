import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Typography from '@mui/material/Typography';
import { api, emit, errorMessage } from '../../api/client';
import { useFetch } from '../../api/useFetch';
import { colors } from '../../app/theme';
import Card from '../../ui/Card';
import Confirm, { type Confirmation } from '../../ui/Confirm';
import Field from '../../ui/Field';
import Tag from '../../ui/Tag';
import UserNameDialog from './UserNameDialog';

type UserRow = { _id: string; username: string; name: string; role: string; resetFlag: boolean; statsAccess: boolean; twoFactor: boolean; passkeys: number };
const EMPTY = { username: '', name: '', password: '', role: 'user' };

export default function UsersSection() {
  const { data: users, error: loadError } = useFetch<UserRow[]>('/api/users', { failure: "La liste des utilisateurs n'a pas été chargée." });
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation>();
  const [renamed, setRenamed] = useState<UserRow>();
  // Temporary code just created: shown once
  const [tempCode, setTempCode] = useState<{ username: string; code: string }>();
  const change = (name: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [name]: value }));

  const create = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/api/users', form);
      setForm(EMPTY);
      emit('changed');
    } catch (err) {
      setError(errorMessage(err, "L'utilisateur n'a pas été créé."));
    } finally {
      setBusy(false);
    }
  };

  const allowStats = async ({ _id }: UserRow, allowed: boolean) => {
    try {
      await api.post(`/api/users/${_id}/stats-access`, { allowed });
      emit('changed');
    } catch (err) {
      setError(errorMessage(err, "L'accès aux statistiques n'a pas été modifié."));
    }
  };

  const resetPassword = ({ _id, username }: UserRow): Confirmation => ({
    title: 'Réinitialiser le mot de passe',
    text: `Le mot de passe actuel de ${username} ne fonctionnera plus et ses sessions seront fermées. Un code temporaire s'affichera, à lui transmettre.`,
    confirm: 'Réinitialiser',
    failure: "Le mot de passe n'a pas été réinitialisé.",
    run: async () => {
      const { data } = await api.post<{ tempPassword: string }>(`/api/users/${_id}/flag-reset`);
      setTempCode({ username, code: data.tempPassword });
      emit('changed');
    },
  });
  const resetTwoFactor = ({ _id, username }: UserRow): Confirmation => ({
    title: 'Réinitialiser la double authentification',
    text: `${username} se reconnectera avec son seul mot de passe. Ses clés d'accès, ses appareils de confiance et ses sessions sont supprimés.`,
    confirm: 'Réinitialiser',
    failure: "La double authentification n'a pas été réinitialisée.",
    run: async () => { await api.post(`/api/users/${_id}/reset-2fa`); emit('changed'); },
  });
  const remove = ({ _id, username }: UserRow): Confirmation => ({
    title: "Supprimer l'utilisateur",
    text: `Le compte ${username} est supprimé et déconnecté aussitôt. Cette action est irréversible.`,
    confirm: 'Supprimer',
    failure: "L'utilisateur n'a pas été supprimé.",
    run: async () => { await api.delete(`/api/users/${_id}`); emit('changed'); },
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <Card title="Utilisateurs">
        {(loadError || error) && <Alert severity="error" sx={{ mb: 2 }}>{loadError || error}</Alert>}
        {tempCode && (
          <Alert severity="success" onClose={() => setTempCode(undefined)} sx={{ mb: 2 }}>
            Code temporaire de {tempCode.username} : <strong>{tempCode.code}</strong>. Valable 24 heures, pour une seule connexion.
          </Alert>
        )}
        <Typography color="textSecondary" sx={{ pb: '10px' }}>Statistiques : affiche l'entrée du menu, compte par compte.</Typography>
        <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
          {users?.map((user) => (
            <Box component="li" key={user._id} aria-label={user.username} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, py: '10px', borderTop: `1px solid ${colors.line}` }}>
              <Box sx={{ flex: '1 1 220px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                <Typography sx={{ fontWeight: 700 }}>{user.name || user.username}</Typography>
                {user.name && <Typography color="textSecondary">{user.username}</Typography>}
                <Tag>{user.role === 'admin' ? 'Admin' : 'Utilisateur'}</Tag>
                {user.twoFactor ? <Tag tone="success" icon="check">2FA</Tag> : <Tag tone="warning">Sans 2FA</Tag>}
                {user.passkeys > 0 && <Tag>{user.passkeys} {user.passkeys > 1 ? 'clés' : 'clé'}</Tag>}
                {user.resetFlag && <Tag tone="warning">Réinitialisation en attente</Tag>}
              </Box>
              <FormControlLabel
                sx={{ m: 0, minHeight: 44 }} label="Statistiques"
                control={<Checkbox checked={user.statsAccess} onChange={(e) => allowStats(user, e.target.checked)} slotProps={{ input: { 'aria-label': `Statistiques pour ${user.username}` } }} />}
              />
              <Button onClick={() => setRenamed(user)}>Modifier le nom</Button>
              {(user.twoFactor || user.passkeys > 0) && <Button onClick={() => setConfirmation(resetTwoFactor(user))}>Réinit. 2FA</Button>}
              {user.username !== 'admin' && <Button onClick={() => setConfirmation(resetPassword(user))}>Réinit. mot de passe</Button>}
              {user.username !== 'admin' && <Button color="error" onClick={() => setConfirmation(remove(user))}>Supprimer</Button>}
            </Box>
          ))}
        </Box>
      </Card>
      <Card title="Nouvel utilisateur">
        <Box component="form" onSubmit={create} sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: '12px', alignItems: 'start' }}>
          <Field label="Nom d'utilisateur" value={form.username} onChange={change('username')} required inputProps={{ autoComplete: 'off', autoCapitalize: 'none' }} />
          <Field label="Nom affiché" value={form.name} onChange={change('name')} help="Facultatif" inputProps={{ maxLength: 40, autoComplete: 'off' }} />
          <Field label="Mot de passe" type="password" value={form.password} onChange={change('password')} required help="12 caractères au moins" inputProps={{ minLength: 12, autoComplete: 'new-password' }} />
          <Field label="Rôle" value={form.role} onChange={change('role')} options={[['user', 'Utilisateur'], ['admin', 'Admin']]} />
          <Button type="submit" variant="contained" color="primary" disabled={busy} sx={{ mt: '24px' }}>Créer</Button>
        </Box>
      </Card>
      {renamed && <UserNameDialog user={renamed} onClose={() => setRenamed(undefined)} />}
      {confirmation && <Confirm {...confirmation} onClose={() => setConfirmation(undefined)} />}
    </Box>
  );
}
