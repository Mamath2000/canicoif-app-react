import { useState, type FormEvent, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import { errorMessage } from '../api/client';
import { usePhone } from './usePhone';

type Props = {
  title: string;
  submit: string;
  failure: string;
  // False when the input is not valid: nothing is sent
  onSubmit: () => Promise<unknown> | false;
  onClose: () => void;
  small?: boolean;
  wide?: boolean;
  children: ReactNode;
};

// Form in a dialog, whole screen on a phone. Stays open with the input if the request fails; a click outside does not close it.
export default function FormDialog({ title, submit, failure, onSubmit, onClose, small, wide, children }: Props) {
  const phone = usePhone();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const send = async (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation(); // another form may be around this dialog in the React tree
    if (saving) return;
    const request = onSubmit();
    if (!request) return;
    setSaving(true);
    setError('');
    try {
      await request;
    } catch (err) {
      setError(errorMessage(err, failure));
    }
    setSaving(false); // also after a success: the user may have chosen to come back to the form
  };
  return (
    <Dialog open onClose={(_, reason) => { if (reason === 'escapeKeyDown') onClose(); }} maxWidth={small ? 'xs' : wide ? 'md' : 'sm'} fullWidth fullScreen={phone && !small}>
      <form onSubmit={send} noValidate style={{ display: 'contents' }}>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent>
          {children}
          {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Annuler</Button>
          <Button type="submit" variant="contained" color="primary" disabled={saving}>{submit}</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
