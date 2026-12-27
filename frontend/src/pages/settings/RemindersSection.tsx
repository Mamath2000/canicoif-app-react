import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import axios from 'axios';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { api, errorMessage } from '../../api/client';
import type { SmsSettings, SmsText } from '../../api/types';
import { useSession } from '../../app/session';
import { colors } from '../../app/theme';
import { MODES } from '../../lib/reminders';
import Card from '../../ui/Card';
import Field from '../../ui/Field';
import Icon from '../../ui/Icon';
import Segmented from '../../ui/Segmented';
import Tag from '../../ui/Tag';
import SettingRow from './SettingRow';
import { useSaveSettings } from './useSaveSettings';

const VARIABLES = ['animal', 'jour', 'date', 'heure', 'telephone', 'salon'];
const KEYS = ['smsAuto', 'smsTime', 'smsMonday', 'smsDefaultMode', 'smsMonthlyCap', 'smsTemplate'] as const;
type Preview = SmsText & { simulated: boolean };

export default function RemindersSection() {
  const { settings } = useSession();
  const { save, saving, error } = useSaveSettings();
  const [form, setForm] = useState(() => ({ ...(Object.fromEntries(KEYS.map((key) => [key, settings[key]])) as SmsSettings), smsMonthlyCap: String(settings.smsMonthlyCap) }));
  const change = (changes: Partial<typeof form>) => setForm((f) => ({ ...f, ...changes }));
  const values: SmsSettings = { ...form, smsMonthlyCap: Number(form.smsMonthlyCap) };
  const unchanged = KEYS.every((key) => values[key] === settings[key]);

  // Text and number of SMS, computed by the server as for a real message
  const [preview, setPreview] = useState<Preview>();
  const [previewError, setPreviewError] = useState('');
  const { smsTemplate } = form;
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api.post<Preview>('/api/reminders/preview', { template: smsTemplate }, { signal: controller.signal }).then(
        ({ data }) => { setPreview(data); setPreviewError(''); },
        (err) => { if (!axios.isCancel(err)) setPreviewError(errorMessage(err, '')); },
      );
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [smsTemplate, settings.salonName, settings.salonPhone]);

  const textarea = useRef<HTMLTextAreaElement>(null);
  const insert = (name: string) => {
    const field = textarea.current;
    const [from, to] = field ? [field.selectionStart, field.selectionEnd] : [smsTemplate.length, smsTemplate.length];
    change({ smsTemplate: `${smsTemplate.slice(0, from)}{${name}}${smsTemplate.slice(to)}` });
    requestAnimationFrame(() => { field?.focus(); field?.setSelectionRange(from + name.length + 2, from + name.length + 2); });
  };

  return (
    <Card title="Rappels SMS" action={preview && (preview.simulated ? <Tag tone="warning" icon="warning">Envois simulés</Tag> : <Tag tone="success" icon="check">Service connecté</Tag>)}>
      <SettingRow title="Rappels SMS" text="Désactivé : la page Rappels et les rappels de l'agenda et des fiches clients sont masqués, aucun SMS ne part.">
        <Segmented label="Rappels SMS" value={settings.smsEnabled ? 'on' : 'off'} options={[['on', 'Activé'], ['off', 'Désactivé']]} onChange={(value) => void save({ smsEnabled: value === 'on' })} />
      </SettingRow>
      {!settings.smsEnabled && error && <Alert severity="error">{error}</Alert>}
      {settings.smsEnabled && <Box component="form" onSubmit={(e: FormEvent) => { e.preventDefault(); void save(values); }}>
        <SettingRow title="Envoi automatique" text="Coupe tous les envois automatiques si désactivé. L'envoi à la demande reste possible.">
          <Segmented label="Envoi automatique" value={form.smsAuto ? 'on' : 'off'} options={[['on', 'Activé'], ['off', 'Désactivé']]} onChange={(value) => change({ smsAuto: value === 'on' })} />
        </SettingRow>
        <SettingRow title="Heure d'envoi" text="La veille du rendez-vous, heure de Paris, entre 8:00 et 20:00.">
          <Field label="Heure" type="time" value={form.smsTime} onChange={(smsTime) => change({ smsTime })} required inputProps={{ min: '08:00', max: '20:00' }} sx={{ width: 130 }} />
        </SettingRow>
        <SettingRow title="Rendez-vous du lundi" text="Jour d'envoi du rappel.">
          <Segmented label="Rendez-vous du lundi" value={form.smsMonday} options={[['friday', 'Vendredi'], ['sunday', 'Dimanche']]} onChange={(smsMonday) => change({ smsMonday })} />
        </SettingRow>
        <SettingRow title="Mode des nouveaux clients" text="Modifiable ensuite sur chaque fiche client.">
          <Segmented label="Mode des nouveaux clients" value={form.smsDefaultMode} options={MODES} onChange={(smsDefaultMode) => change({ smsDefaultMode })} />
        </SettingRow>
        <SettingRow title="Plafond mensuel" text="Bloque les envois au-delà et prévient l'administrateur.">
          <Field label="SMS par mois" type="number" value={form.smsMonthlyCap} onChange={(smsMonthlyCap) => change({ smsMonthlyCap })} required inputProps={{ min: 0, max: 5000 }} sx={{ width: 130 }} />
        </SettingRow>
        <Box sx={{ borderTop: `1px solid ${colors.line}`, pt: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <Field label="Message" value={smsTemplate} onChange={(value) => change({ smsTemplate: value })} multiline minRows={3} required inputProps={{ maxLength: 400, ref: textarea }} error={previewError} />
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {VARIABLES.map((name) => <Button key={name} aria-label={`Insérer ${name}`} onClick={() => insert(name)} sx={{ px: '12px', fontSize: 13 }}><Icon name="plus" />{name}</Button>)}
          </Box>
          {preview && !previewError && (
            <>
              <Typography variant="h3">Aperçu</Typography>
              <Box component="p" sx={{ m: 0, bgcolor: colors.neutral, borderRadius: '12px', p: '14px', fontSize: 15, lineHeight: 1.5, overflowWrap: 'anywhere' }}>{preview.text}</Box>
              <Typography color="textSecondary">{preview.length} caractères, {preview.parts} SMS. Les caractères ê, ç ou û font passer la limite de 160 à 70 caractères : ils sont remplacés à l'envoi.</Typography>
            </>
          )}
          {smsTemplate.includes('{telephone}') && !settings.salonPhone && (
            <Alert severity="warning">Le téléphone du salon n'est pas renseigné : aucun rappel ne peut partir. <Link to="/parametres/salon">Le renseigner</Link></Alert>
          )}
          {error && <Alert severity="error">{error}</Alert>}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}><Button type="submit" variant="contained" color="primary" disabled={saving || unchanged || Boolean(previewError)}>Enregistrer</Button></Box>
        </Box>
      </Box>}
    </Card>
  );
}
