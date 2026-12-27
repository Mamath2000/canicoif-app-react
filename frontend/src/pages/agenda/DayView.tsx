import { Link } from 'react-router';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import type { Appointment } from '../../api/types';
import Logo from '../../app/Logo';
import { colors } from '../../app/theme';
import { appointmentLabel, behaviourTone, isNotable } from '../../lib/animals';
import { holidayName } from '../../lib/holidays';
import { openDay } from '../../lib/schedule';
import { addDays, capitalize, dayName, dayNumber, durationText, minutesOf, mondayOf, monthName, parisDay, parisTime, shortDayName, shortTime } from '../../lib/time';
import Icon from '../../ui/Icon';
import Tag from '../../ui/Tag';

type Props = { day: string; appointments: Appointment[]; loaded: boolean; onDay: (day: string) => void; onSelect: (appointment: Appointment) => void; onCreate: () => void; onSummary: () => void };
const onDark = { color: '#fff' };

// One day on a phone. At the week-end: the following Monday.
export default function DayView({ day: asked, appointments, loaded, onDay, onSelect, onCreate, onSummary }: Props) {
  const day = openDay(asked);
  const monday = mondayOf(day);
  const list = appointments.filter((a) => parisDay(a.start) === day).sort((a, b) => a.start.localeCompare(b.start));
  const count = list.filter((a) => a.animalId).length;
  const holiday = holidayName(day);
  return (
    <Box sx={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', fontSize: 15 }}>
      <Box component="header" sx={{ flex: 'none', bgcolor: colors.dark, p: '10px 16px 12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Logo height={34} />
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            {/* The native date picker opens over the name of the month */}
            <Box component="label" sx={{ position: 'relative', color: '#fff', fontWeight: 600, minHeight: 44, display: 'flex', alignItems: 'center', px: 1, '&:focus-within': { outline: `3px solid ${colors.focus}`, borderRadius: '8px' } }}>
              {capitalize(monthName(day))}
              <Box
                component="input" type="date" aria-label="Aller à une date" value={day} onChange={(e) => { if (e.target.value) onDay(e.target.value); }}
                sx={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', '&::-webkit-calendar-picker-indicator': { position: 'absolute', inset: 0, width: '100%', height: '100%' } }}
              />
            </Box>
            <IconButton aria-label="Résumé de la journée" onClick={onSummary} sx={onDark}><Icon name="list" size={22} /></IconButton>
            <IconButton component={Link} to="/compte" aria-label="Mon compte" sx={{ ...onDark, mr: '-10px' }}><Icon name="user" size={22} /></IconButton>
          </Box>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: '32px repeat(5, minmax(0, 1fr)) 32px', gap: '2px', alignItems: 'center', mx: '-10px' }}>
          <IconButton aria-label="Semaine précédente" onClick={() => onDay(addDays(day, -7))} sx={{ ...onDark, width: 32, height: 56 }}><Icon name="left" /></IconButton>
          {[0, 1, 2, 3, 4].map((i) => {
            const date = addDays(monday, i);
            const current = date === day;
            return (
              <ButtonBase
                key={date} onClick={() => onDay(date)} aria-current={current ? 'date' : undefined} aria-label={`${capitalize(shortDayName(date))} ${dayNumber(date)} ${monthName(date)}`}
                sx={{ height: 56, borderRadius: '10px', flexDirection: 'column', fontSize: 12, fontWeight: 600, bgcolor: current ? colors.primary : 'transparent', color: current ? '#fff' : colors.darkText }}
              >
                <span>{capitalize(shortDayName(date))}</span>
                <Box component="span" sx={{ fontSize: 18, color: date === parisDay() && !current ? colors.accentOnDark : '#fff' }}>{dayNumber(date)}</Box>
              </ButtonBase>
            );
          })}
          <IconButton aria-label="Semaine suivante" onClick={() => onDay(addDays(day, 7))} sx={{ ...onDark, width: 32, height: 56 }}><Icon name="right" /></IconButton>
        </Box>
      </Box>
      <Box sx={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', p: '16px 16px 80px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <Typography variant="h1" sx={{ fontSize: 20, mb: '2px' }}>{capitalize(dayName(day))} {dayNumber(day)}{loaded && `, ${count || 'aucun'} rendez-vous`}</Typography>
        {holiday && <Box><Tag tone="warning">Férié : {holiday}</Tag></Box>}
        {list.map((appointment) => {
          const { animal, comment, highlight, reminder } = appointment;
          const from = parisTime(appointment.start);
          const text = [comment, durationText(minutesOf(parisTime(appointment.end)) - minutesOf(from))].filter(Boolean).join(', ');
          const colorsOfCard = highlight
            ? { bgcolor: colors.primary, border: `1px solid ${colors.primary}`, color: '#fff' }
            : appointment.animalId ? { bgcolor: '#fff', border: `1px solid ${colors.line}` } : { bgcolor: colors.neutral, border: '1px dashed #B5B5A8' };
          return (
            <Box key={appointment._id} sx={{ display: 'flex', gap: '10px' }}>
              <Box component="span" sx={{ width: 44, flex: 'none', pt: '11px', fontWeight: 700, fontSize: 14 }}>{shortTime(from)}</Box>
              <ButtonBase onClick={() => onSelect(appointment)} sx={{ flex: 1, minWidth: 0, borderRadius: '12px', p: '10px 12px', display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: '5px', textAlign: 'left', font: 'inherit', ...colorsOfCard }}>
                <Box component="span" sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <Box component="span" sx={{ fontWeight: 700, fontSize: 16, overflow: 'hidden', textOverflow: 'ellipsis' }}>{appointmentLabel(appointment.title, animal)}</Box>
                  {isNotable(animal?.comportement) && <Tag tone={behaviourTone(animal?.comportement)}>{animal?.comportement}</Tag>}
                </Box>
                <Box component="span" sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', color: highlight ? '#fff' : colors.muted }}>
                  <span>{text}</span>
                  {(reminder === 'sent' || reminder === 'delivered') && <Tag tone="success" icon="check">Prévenu</Tag>}
                  {reminder === 'unreachable' && <Tag tone="error">Sans mobile</Tag>}
                </Box>
              </ButtonBase>
            </Box>
          );
        })}
      </Box>
      <Box sx={{ position: 'relative' }}>
        <Button variant="contained" color="primary" onClick={onCreate} sx={{ position: 'absolute', right: 16, bottom: 14, height: 52, borderRadius: '26px', px: '20px', fontSize: 15, fontWeight: 700 }}><Icon name="plus" size={20} />Rendez-vous</Button>
      </Box>
    </Box>
  );
}
