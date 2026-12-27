import { useEffect, useState, type FormEvent } from 'react';
import { startAuthentication } from '@simplewebauthn/browser';
import axios, { type AxiosResponse } from 'axios';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';
import { api, errorMessage } from '../../api/client';
import type { Session, Step } from '../../api/types';
import Logo from '../../app/Logo';
import { colors } from '../../app/theme';
import Field from '../../ui/Field';
import Icon from '../../ui/Icon';
import { usePhone } from '../../ui/usePhone';
import EnrollTotp, { type Enrolment } from '../account/EnrollTotp';

type Screen = Step | 'recovery';
const TITLES: Record<Screen, string> = {
  login: 'Connexion',
  totp: 'Code de vérification',
  recovery: 'Code de secours',
  trust: 'Appareil de confiance',
  reset: 'Nouveau mot de passe',
  enroll: 'Double authentification',
  full: '',
};
const MIN_PASSWORD_LENGTH = 12;
const EMPTY = { password: '', code: '', recoveryCode: '', newPassword: '', confirm: '' };
const wide = { width: '100%', height: 50, fontSize: 16 };
const link = { border: 0, p: 0, color: 'primary.main', bgcolor: 'transparent', '&:hover': { border: 0, bgcolor: 'transparent', textDecoration: 'underline' } };

// Sign-in, step by step. The server decides the next step.
export default function LoginPage({ session, onSession }: { session: Session; onSession: (session: Session) => void }) {
  const phone = usePhone();
  const [step, setStep] = useState<Screen>(session.step);
  const [form, setForm] = useState({ username: '', ...EMPTY });
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [enrolment, setEnrolment] = useState<Enrolment>();
  const change = (name: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [name]: value }));

  const run = async (request: () => Promise<AxiosResponse<{ step: Step }>>, failure = 'Connexion refusée.') => {
    if (busy) return;
    setBusy(true);
    setError('');
    setInfo('');
    try {
      const { data } = await request();
      if (data.step === 'full') {
        onSession((await api.get<Session>('/api/auth/me')).data);
        return;
      }
      setStep(data.step);
      setForm((f) => ({ ...f, ...EMPTY }));
      if (data.step === 'login') setInfo('Mot de passe changé. Se connecter avec le nouveau.');
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401 && step !== 'login') {
        setStep('login');
        setError('Délai dépassé, recommencer la connexion.');
      } else {
        setError(err instanceof Error && err.name === 'NotAllowedError' ? 'Clé non utilisée.' : errorMessage(err, failure));
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (step !== 'enroll' || enrolment) return;
    api.post<Enrolment>('/api/account/totp/setup').then(({ data }) => setEnrolment(data), (err) => setError(errorMessage(err, 'Activation impossible.')));
  }, [step, enrolment]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (step === 'login') return run(() => api.post('/api/auth/login', { username: form.username, password: form.password }));
    if (step === 'totp') return run(() => api.post('/api/auth/totp', { code: form.code }));
    if (step === 'recovery') return run(() => api.post('/api/auth/totp', { recoveryCode: form.recoveryCode }));
    if (form.newPassword.length < MIN_PASSWORD_LENGTH) return setError(`Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`);
    if (form.newPassword !== form.confirm) return setError('Les mots de passe ne correspondent pas.');
    return run(() => api.post('/api/auth/password', { newPassword: form.newPassword }), "Le mot de passe n'a pas été changé.");
  };

  const signInWithPasskey = () => run(async () => {
    const { data: optionsJSON } = await api.post('/api/auth/passkey/options');
    return api.post('/api/auth/passkey', { response: await startAuthentication({ optionsJSON }) });
  });

  const answerTrust = (trust: boolean) => run(() => api.post('/api/auth/trust', { trust }));

  const backToLogin = () => {
    api.post('/api/auth/logout').catch(() => {});
    setError('');
    setStep('login');
  };

  const secondStep = step === 'totp' || step === 'recovery';
  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: phone ? 'column' : 'row', bgcolor: '#fff' }}>
      <Box sx={{ flex: phone ? 'none' : '1 1 0', bgcolor: colors.dark, p: phone ? '24px 16px' : '56px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '20px' }}>
        <Logo height={phone ? 46 : 104} />
        {!phone && <Typography sx={{ color: colors.darkText, fontSize: 18 }}>Salon de toilettage pour chiens raffinés</Typography>}
      </Box>
      <Box component="main" sx={{ flex: '1 1 0', p: phone ? '32px 16px' : '56px 32px', display: 'flex', alignItems: phone ? 'flex-start' : 'center', justifyContent: 'center' }}>
        <Box sx={{ width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <Typography variant="h1" sx={{ fontSize: 32 }}>{TITLES[step]}</Typography>
          {step === 'enroll' ? (
            <>
              <Typography color="textSecondary">Elle est obligatoire pour tous les comptes du salon.</Typography>
              {error && <Alert severity="error">{error}</Alert>}
              {enrolment && <EnrollTotp enrolment={enrolment} onDone={() => run(() => api.get('/api/auth/me'))} />}
            </>
          ) : step === 'trust' ? (
            <>
              <Typography>Faire confiance à cet appareil pendant {session.trustedDeviceDays} jours ? Le code ne sera plus demandé à la connexion.</Typography>
              <Typography color="textSecondary" sx={{ fontSize: 15 }}>Répondre Non sur un appareil partagé.</Typography>
              {error && <Alert severity="error">{error}</Alert>}
              <Box sx={{ display: 'flex', gap: '12px' }}>
                <Button sx={wide} onClick={() => answerTrust(false)} disabled={busy}>Non</Button>
                <Button variant="contained" color="primary" sx={wide} onClick={() => answerTrust(true)} disabled={busy}>Oui</Button>
              </Box>
            </>
          ) : (
            <Box component="form" onSubmit={submit} sx={{ display: 'contents' }}>
              {step === 'login' && session.passkeys && (
                <>
                  <Button variant="contained" color="primary" sx={wide} onClick={signInWithPasskey} disabled={busy}><Icon name="key" />Utiliser l'empreinte ou une clé</Button>
                  <Divider sx={{ color: 'text.secondary', fontSize: 15 }}>ou avec le mot de passe</Divider>
                </>
              )}
              {step === 'login' && (
                <>
                  <Field key="username" label="Nom d'utilisateur" value={form.username} onChange={change('username')} required autoFocus={!phone} inputProps={{ autoComplete: 'username', autoCapitalize: 'none' }} />
                  <Field key="password" label="Mot de passe" type="password" value={form.password} onChange={change('password')} required inputProps={{ autoComplete: 'current-password' }} />
                </>
              )}
              {step === 'totp' && (
                <>
                  <Typography color="textSecondary" sx={{ fontSize: 15 }}>Saisir le code à 6 chiffres de l'application d'authentification.</Typography>
                  <Field
                    key="code" label="Code" value={form.code} onChange={change('code')} required autoFocus placeholder="000 000"
                    inputProps={{ inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 7 }}
                    inputSx={{ '& input': { height: 58, fontSize: 28, fontWeight: 600, letterSpacing: '.18em', px: '16px' } }}
                  />
                </>
              )}
              {step === 'recovery' && (
                <>
                  <Typography color="textSecondary" sx={{ fontSize: 15 }}>Saisir un des codes notés lors de l'activation. Il ne servira qu'une fois.</Typography>
                  <Field key="recovery" label="Code de secours" value={form.recoveryCode} onChange={change('recoveryCode')} required autoFocus inputProps={{ autoComplete: 'off', autoCapitalize: 'characters' }} />
                </>
              )}
              {step === 'reset' && (
                <>
                  <Field key="new" label="Nouveau mot de passe" type="password" value={form.newPassword} onChange={change('newPassword')} required autoFocus help={`${MIN_PASSWORD_LENGTH} caractères au moins`} inputProps={{ autoComplete: 'new-password' }} />
                  <Field key="confirm" label="Confirmer le mot de passe" type="password" value={form.confirm} onChange={change('confirm')} required inputProps={{ autoComplete: 'new-password' }} />
                </>
              )}
              {info && <Alert severity="success">{info}</Alert>}
              {error && <Alert severity="error">{error}</Alert>}
              {step === 'login'
                ? <Button type="submit" sx={wide} disabled={busy}>Continuer</Button>
                : <Button type="submit" variant="contained" color="primary" sx={wide} disabled={busy}>{step === 'reset' ? 'Valider' : 'Se connecter'}</Button>}
              {secondStep && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Button sx={link} onClick={backToLogin}>Retour</Button>
                  <Button sx={link} onClick={() => { setError(''); setStep(step === 'totp' ? 'recovery' : 'totp'); }}>{step === 'totp' ? 'Code de secours' : "Code de l'application"}</Button>
                </Box>
              )}
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}
