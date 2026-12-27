import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { api, errorMessage } from '../../api/client';
import Field from '../../ui/Field';
import RecoveryCodes from './RecoveryCodes';

export type Enrolment = { secret: string; qrCode: string };

// Enabling of the two-factor authentication: QR code, first code, then recovery codes
export default function EnrollTotp({ enrolment, onDone }: { enrolment: Enrolment; onDone: () => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post<{ recoveryCodes: string[] }>('/api/account/totp/enable', { code });
      setRecoveryCodes(data.recoveryCodes);
    } catch (err) {
      setError(errorMessage(err, "La double authentification n'est pas activée."));
    } finally {
      setSaving(false);
    }
  };

  if (recoveryCodes) return <RecoveryCodes codes={recoveryCodes} onDone={onDone} />;
  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography>Scanner ce QR code avec une application d'authentification (Google Authenticator, Aegis, Bitwarden…).</Typography>
      <img src={enrolment.qrCode} alt="QR code d'activation" width={200} height={200} style={{ alignSelf: 'center' }} />
      <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>Sans appareil photo, saisir cette clé : <strong>{enrolment.secret}</strong></Typography>
      <Field label="Code à 6 chiffres" value={code} onChange={setCode} required autoFocus inputProps={{ inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 7 }} />
      {error && <Alert severity="error">{error}</Alert>}
      <Button type="submit" variant="contained" color="primary" disabled={saving}>Activer</Button>
    </Box>
  );
}
