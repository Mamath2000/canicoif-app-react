import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import type { Client, RemindersOfDay } from '../../api/types';
import { useFetch } from '../../api/useFetch';
import { colors } from '../../app/theme';
import { clientName, labelledPhone, mobilesOf, phoneLink, phoneText } from '../../lib/animals';
import { reminderTag } from '../../lib/reminders';
import Icon from '../../ui/Icon';
import Tag from '../../ui/Tag';
import { usePhone } from '../../ui/usePhone';
import SendButton from './SendButton';

// SMS reminder of an appointment, in its panel. edited: changes not saved yet, that the message would ignore.
export default function ReminderBlock({ day, client, edited }: { day: string; client: Client; edited: boolean }) {
  const phone = usePhone();
  const { data, error } = useFetch<RemindersOfDay>(`/api/reminders?day=${day}`, { failure: "L'état du rappel n'a pas été chargé." });
  const row = data?.rows.find((r) => r.client._id === client._id);
  const tag = row && reminderTag(row, data!.sendAt);
  const number = client.mobile || client.tel;
  const button = row && <SendButton day={day} row={row} label={phone ? 'Envoyer le rappel' : 'Envoyer'} again={phone ? 'Renvoyer le rappel' : 'Renvoyer'} disabled={edited} fullWidth={phone} />;
  return (
    <Box component="section" aria-label="Rappel SMS" sx={{ display: 'flex', flexDirection: 'column', gap: phone ? '12px' : '8px' }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '4px 8px' }}>
        <Typography variant="h3">Rappel SMS</Typography>
        {tag && <Tag tone={tag.tone} icon={tag.icon}>{row.state === 'unreachable' ? (row.phone === 'missing' ? 'Mobile manquant' : 'Mobile non valide') : tag.text}</Tag>}
      </Box>
      {phone ? button : (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, minHeight: 44 }}>
          <Box sx={{ color: colors.muted, minWidth: 0 }}>
            <div>{clientName(client)}</div>
            <div>{client.mobile ? labelledPhone(mobilesOf(client)[0]) : phoneText(number) || 'Sans téléphone'}</div>
          </Box>
          {row?.state === 'unreachable' && number
            ? <Button component="a" href={`tel:${phoneLink(number)}`}><Icon name="phone" />Appeler</Button>
            : button}
        </Box>
      )}
      {row?.state === 'failed' && <Typography sx={{ color: colors.error, fontSize: 13 }}>{row.reminder?.error}</Typography>}
      {edited && row && row.state !== 'unreachable' && <Typography color="textSecondary" sx={{ fontSize: 13 }}>Enregistrer le rendez-vous avant d'envoyer un rappel.</Typography>}
      {error && <Typography sx={{ color: colors.error, fontSize: 13 }}>{error}</Typography>}
    </Box>
  );
}
