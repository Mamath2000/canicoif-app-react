import { useState } from 'react';
import Box from '@mui/material/Box';
import { api, emit, errorMessage } from '../../api/client';
import type { Client, Reminder, SmsMode } from '../../api/types';
import { useFetch } from '../../api/useFetch';
import { useSession } from '../../app/session';
import { colors } from '../../app/theme';
import { isMobile, labelledPhone, mobilesOf } from '../../lib/animals';
import { MODES } from '../../lib/reminders';
import { capitalize, relativeInstant, shortTime } from '../../lib/time';
import Card from '../../ui/Card';
import Segmented from '../../ui/Segmented';
import Tag from '../../ui/Tag';
import { usePhone } from '../../ui/usePhone';

type Sent = Pick<Reminder, 'at' | 'status' | 'error' | 'simulated'> & { day: string; text: string };
const PHONE_MODES = MODES.map(([mode, text]) => [mode, mode === 'auto' ? 'Auto' : text] as const);

function StatusTag({ status, simulated }: Sent) {
  if (status === 'failed') return <Tag tone="error" icon="warning">Échec</Tag>;
  if (simulated) return <Tag>Simulé</Tag>;
  return <Tag tone="success" icon="check">{status === 'delivered' ? 'Reçu' : 'Envoyé'}</Tag>;
}

// SMS reminders of a client: can be reached or not, mode, last messages
export default function RemindersCard({ client }: { client: Client }) {
  const phone = usePhone();
  const { settings } = useSession();
  const { data: sent, error } = useFetch<Sent[]>(`/api/reminders/client/${client._id}`, { failure: "Les rappels envoyés n'ont pas été chargés." });
  const [saving, setSaving] = useState<SmsMode>();
  const save = async (smsMode: SmsMode) => {
    setSaving(smsMode);
    try {
      await api.put(`/api/clients/${client._id}`, { smsMode });
      emit('changed');
    } catch (err) {
      emit('message', errorMessage(err, "Le mode de rappel n'a pas été enregistré."));
    }
    setSaving(undefined);
  };
  const reachable = isMobile(client.mobile);
  return (
    <Card title="Rappels SMS" action={reachable ? <Tag tone="success" icon="check">Mobile valide</Tag> : <Tag tone="error" icon="warning">{client.mobile ? 'Mobile non valide' : 'Mobile manquant'}</Tag>}>
      {!phone && (
        <Box component="p" sx={{ m: '0 0 14px', color: colors.muted }}>
          Automatique : {settings.smsAuto ? `envoyé la veille à ${shortTime(settings.smsTime)}` : "désactivé pour l'instant dans les paramètres"}. À la demande : envoi depuis l'agenda ou la page Rappels.
        </Box>
      )}
      {reachable && mobilesOf(client).length > 1 && <Box component="p" sx={{ m: '0 0 14px' }}>Envoyés à {labelledPhone(mobilesOf(client)[0])}</Box>}
      <Segmented label="Mode de rappel" value={saving || client.smsMode || 'demand'} options={phone ? PHONE_MODES : MODES} onChange={save} disabled={Boolean(saving)} />
      {error && <Box sx={{ color: colors.error, pt: '12px' }}>{error}</Box>}
      {sent && sent.length > 0 && (
        <Box component="ul" aria-label="Rappels envoyés" sx={{ listStyle: 'none', p: 0, m: '16px 0 0', display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: 220, overflowY: 'auto' }} tabIndex={sent.length > 6 ? 0 : undefined}>
          {sent.map((message) => (
            <Box component="li" key={message.at} title={message.error || message.text} sx={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
              <span>{capitalize(relativeInstant(message.at))}</span><StatusTag {...message} />
            </Box>
          ))}
        </Box>
      )}
    </Card>
  );
}
