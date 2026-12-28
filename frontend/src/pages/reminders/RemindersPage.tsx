import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import IconButton from '@mui/material/IconButton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { emit, errorMessage } from '../../api/client';
import type { ReminderRow, RemindersOfDay } from '../../api/types';
import { useFetch } from '../../api/useFetch';
import { useSession } from '../../app/session';
import { colors } from '../../app/theme';
import { clientName, phoneLink, phoneText } from '../../lib/animals';
import { modeName, nextOpenDay, previousOpenDay, reminderTag, sendReminders } from '../../lib/reminders';
import { dayName, dayNumber, isDay, monthName, parisDay, parisTime, shortTime } from '../../lib/time';
import Card from '../../ui/Card';
import Icon from '../../ui/Icon';
import Page from '../../ui/Page';
import Tag from '../../ui/Tag';
import { usePhone } from '../../ui/usePhone';
import SendButton from './SendButton';

const rowTitle = ({ client, appointments }: ReminderRow) => `${[...new Set(appointments.map((a) => a.animal))].join(', ')} · ${client.nom}`;
const PHONE_NOTES: Partial<Record<ReminderRow['phone'], string>> = { landline: ' (fixe)', foreign: ' (étranger)', invalid: ' (non valide)' };
const monthOnly = (day: string) => monthName(day).split(' ')[0];

// Reminders of the appointments of a day. ?jour= day shown, the next working day by default.
export default function RemindersPage() {
  const phone = usePhone();
  const { user } = useSession();
  const [params, setParams] = useSearchParams();
  const tomorrow = nextOpenDay(parisDay());
  const asked = params.get('jour');
  const day = isDay(asked) ? asked : tomorrow;
  const { data, error } = useFetch<RemindersOfDay>(`/api/reminders?day=${day}`, { failure: "Les rappels n'ont pas été chargés." });
  // Everything that waits is selected, except what the user unticked
  const [unticked, setUnticked] = useState<string[]>([]);
  const [sending, setSending] = useState(false);

  const show = (date: string) => { setUnticked([]); setParams({ jour: date }, { replace: true }); };
  const rows = data?.rows || [];
  const count = (...states: ReminderRow['state'][]) => rows.filter((r) => states.includes(r.state)).length;
  const selected = rows.filter((r) => r.state === 'todo' && !unticked.includes(r.client._id));
  const send = async () => {
    setSending(true);
    try {
      await sendReminders(day, selected);
    } catch (err) {
      emit('message', errorMessage(err, "Les rappels n'ont pas été envoyés."));
    }
    setSending(false);
  };

  const appointmentCount = rows.reduce((total, row) => total + row.appointments.length, 0);
  const sentCount = count('sent', 'delivered', 'changed');
  const unreachable = count('unreachable');
  const actionOf = (row: ReminderRow) => {
    const { client, state } = row;
    if (state === 'todo') {
      return (
        <Checkbox
          checked={!unticked.includes(client._id)} sx={{ p: '10px' }} slotProps={{ input: { 'aria-label': `Sélectionner ${rowTitle(row)}` } }}
          onChange={(e) => setUnticked((ids) => (e.target.checked ? ids.filter((id) => id !== client._id) : [...ids, client._id]))}
        />
      );
    }
    if (state === 'unreachable') {
      const number = client.tel || client.mobile;
      return number
        ? <Button component="a" href={`tel:${phoneLink(number)}`}><Icon name="phone" />Appeler</Button>
        : <Button component={Link} to={`/clients/${client._id}`}>Ajouter un mobile</Button>;
    }
    return <SendButton day={day} row={row} label={phone ? 'Envoyer' : 'Envoyer maintenant'} />;
  };

  return (
    <Page
      title="Rappels SMS" subtitle={`Rendez-vous du ${dayName(day)} ${dayNumber(day)} ${monthOnly(day)}`}
      actions={(
        <>
          <IconButton aria-label="Jour précédent" onClick={() => show(previousOpenDay(day))} sx={bordered}><Icon name="left" /></IconButton>
          <Button onClick={() => show(tomorrow)}>Demain</Button>
          <IconButton aria-label="Jour suivant" onClick={() => show(nextOpenDay(day))} sx={bordered}><Icon name="right" /></IconButton>
          <Button variant="contained" color="primary" onClick={send} disabled={sending || !selected.length}><Icon name="message" />Envoyer la sélection ({selected.length})</Button>
        </>
      )}
    >
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {data && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: phone ? '14px' : '20px' }}>
          {data.simulated && <Alert severity="warning">Envois simulés : aucun SMS ne part, le fournisseur n'est pas encore branché.</Alert>}
          {!data.auto && <Alert severity="info">Envoi automatique désactivé : les rappels partent seulement à la demande.</Alert>}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: phone ? '14px' : '20px', alignItems: 'flex-start' }}>
            <Card sx={{ flex: '999 1 620px', width: phone ? '100%' : undefined }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: phone ? '1fr 1fr' : 'repeat(5, minmax(0, 1fr))', gap: '16px', pb: '16px' }}>
                <Count value={appointmentCount}>rendez-vous</Count>
                <Count value={count('planned')}>automatiques à {shortTime(parisTime(data.sendAt))}</Count>
                <Count value={count('todo')} color="#7A4800">à envoyer à la demande</Count>
                <Count value={sentCount}>{sentCount > 1 ? 'déjà envoyés' : 'déjà envoyé'}</Count>
                <Count value={unreachable} color={colors.error}>{unreachable > 1 ? 'clients non joignables' : 'client non joignable'}</Count>
              </Box>
              {rows.length === 0 && <Box sx={{ color: colors.muted, borderTop: `1px solid ${colors.line}`, pt: '16px' }}>Aucun rendez-vous ce jour-là.</Box>}
              {rows.length > 0 && (phone
                ? rows.map((row) => <PhoneRow key={row.client._id} row={row} sendAt={data.sendAt} action={actionOf(row)} />)
                : <ReminderTable rows={rows} sendAt={data.sendAt} actionOf={actionOf} />)}
            </Card>
            <Card title="Aperçu du message" sx={{ flex: '1 1 280px' }}>
              <Box component="p" sx={{ m: '0 0 8px', bgcolor: colors.neutral, borderRadius: '12px', p: '14px', fontSize: 15, lineHeight: 1.5, overflowWrap: 'anywhere' }}>{data.example.text}</Box>
              <Box component="span" sx={{ color: colors.muted }}>{data.example.length} caractères, {data.example.parts} SMS</Box>
              <Box sx={{ borderTop: `1px solid ${colors.line}`, mt: '16px', pt: '14px', display: 'flex', flexDirection: 'column', gap: '8px', '& > div': { display: 'flex', justifyContent: 'space-between' } }}>
                <div><span>Envoyés en {monthOnly(parisDay())}</span><strong>{data.month.used}</strong></div>
                <div><span>Plafond mensuel</span><strong>{data.month.cap}</strong></div>
              </Box>
              {user.role === 'admin' && <Box component={Link} to="/parametres/rappels" sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, mt: '4px', fontWeight: 600 }}>Modifier le message</Box>}
            </Card>
          </Box>
        </Box>
      )}
    </Page>
  );
}

const bordered = { border: `1px solid ${colors.field}`, bgcolor: '#fff', borderRadius: '8px' };

function Count({ value, color, children }: { value: number; color?: string; children: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
      <Box component="span" sx={{ typography: 'h1', fontSize: 30, lineHeight: 1.1, color: value ? color : undefined }}>{value}</Box>
      <Box component="span" sx={{ color: colors.muted }}>{children}</Box>
    </Box>
  );
}

function State({ row, sendAt }: { row: ReminderRow; sendAt: string }) {
  const { tone, icon, text } = reminderTag(row, sendAt);
  return (
    <>
      <Tag tone={tone} icon={icon}>{text}</Tag>
      {row.state === 'failed' && <Box sx={{ color: colors.error, fontSize: 12, pt: '4px' }}>{row.reminder?.error}</Box>}
    </>
  );
}

const numberText = ({ client, phone }: ReminderRow) => (client.mobile || client.tel ? `${phoneText(client.mobile || client.tel)}${phone === 'missing' ? ' (fixe)' : PHONE_NOTES[phone] || ''}` : 'Aucun mobile');

function ReminderTable({ rows, sendAt, actionOf }: { rows: ReminderRow[]; sendAt: string; actionOf: (row: ReminderRow) => ReactNode }) {
  const navigate = useNavigate();
  return (
    <Table>
      <TableHead><TableRow>{['Animal et client', 'Heure', 'Numéro', 'Mode', 'État'].map((title) => <TableCell key={title}>{title}</TableCell>)}<TableCell aria-label="Action" /></TableRow></TableHead>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.client._id} sx={{ height: 61, '& > *': { py: '8px !important' } }}>
            <TableCell component="th" scope="row" sx={{ fontWeight: 700 }}>
              <Box component="button" type="button" title={`Fiche de ${clientName(row.client)}`} onClick={() => navigate(`/clients/${row.client._id}`)} sx={{ minHeight: 44, border: 0, p: 0, bgcolor: 'transparent', font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer', '&:hover': { textDecoration: 'underline' } }}>{rowTitle(row)}</Box>
            </TableCell>
            <TableCell>{shortTime(parisTime(row.start))}</TableCell>
            <TableCell sx={{ color: row.state === 'unreachable' ? colors.muted : undefined }}>{numberText(row)}</TableCell>
            <TableCell sx={{ whiteSpace: 'nowrap' }}>{row.state === 'unreachable' ? '' : modeName(row.mode)}</TableCell>
            <TableCell><State row={row} sendAt={sendAt} /></TableCell>
            <TableCell align="right">{actionOf(row)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function PhoneRow({ row, sendAt, action }: { row: ReminderRow; sendAt: string; action: ReactNode }) {
  return (
    <Box data-row sx={{ borderTop: `1px solid ${colors.line}`, p: '2px 0 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
      <Box sx={{ minWidth: 0 }}>
        <Box component={Link} to={`/clients/${row.client._id}`} sx={{ display: 'flex', alignItems: 'center', minHeight: 44, fontWeight: 700, color: 'inherit', textDecoration: 'none' }}>{shortTime(parisTime(row.start))} {rowTitle(row)}</Box>
        <Box sx={{ color: colors.muted, fontSize: 14, py: '2px' }}>{[numberText(row), row.state !== 'unreachable' && modeName(row.mode)].filter(Boolean).join(', ')}</Box>
        <State row={row} sendAt={sendAt} />
      </Box>
      <Box sx={{ flex: 'none' }}>{action}</Box>
    </Box>
  );
}
