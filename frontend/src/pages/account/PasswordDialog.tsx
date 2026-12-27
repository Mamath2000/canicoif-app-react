import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import { errorMessage } from '../../api/client';
import Field from '../../ui/Field';

export type ProtectedAction = { title: string; withName?: boolean; run: (password: string, name: string) => Promise<unknown> };

// Asks for the password again before a change of the account protection
export default function PasswordDialog({ action, onClose, onDone }: { action: ProtectedAction; onClose: () => void; onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await action.run(password, name);
      onDone();
    } catch (err) {
      const refused = err instanceof Error && ['NotAllowedError', 'InvalidStateError'].includes(err.name);
      setError(refused ? "La clé n'a pas été ajoutée." : errorMessage(err, 'Action refusée.'));
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <form onSubmit={submit}>
        <DialogTitle>{action.title}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {action.withName && <Field label="Nom de la clé" placeholder="Téléphone de Marie" value={name} onChange={setName} required autoFocus />}
          <Field label="Mot de passe actuel" type="password" value={password} onChange={setPassword} required autoFocus={!action.withName} inputProps={{ autoComplete: 'current-password' }} />
          {error && <Alert severity="error">{error}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Annuler</Button>
          <Button type="submit" variant="contained" color="primary" disabled={busy}>Continuer</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
