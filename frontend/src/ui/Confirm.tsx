import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { errorMessage } from '../api/client';

export type Confirmation = { title: string; text: string; confirm: string; failure: string; run: () => Promise<unknown>; harmless?: boolean };

// Confirmation of an action. Stays open with the error if it fails.
export default function Confirm({ title, text, confirm, failure, run, harmless, onClose }: Confirmation & { onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const accept = async () => {
    setBusy(true);
    setError('');
    try {
      await run();
      onClose();
    } catch (err) {
      setError(errorMessage(err, failure));
      setBusy(false);
    }
  };
  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText color="text.primary">{text}</DialogContentText>
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Annuler</Button>
        <Button variant="contained" color={harmless ? 'primary' : 'error'} onClick={accept} disabled={busy}>{confirm}</Button>
      </DialogActions>
    </Dialog>
  );
}
