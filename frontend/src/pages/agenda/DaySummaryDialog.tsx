import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import { emit } from '../../api/client';
import type { Appointment } from '../../api/types';
import { useFetch } from '../../api/useFetch';
import { colors } from '../../app/theme';
import { priceText } from '../../lib/animals';
import { copyText } from '../../lib/clipboard';
import { summaryRows, summaryTotal, summaryTsv } from '../../lib/daySummary';
import { openDay } from '../../lib/schedule';
import { addDays, capitalize, dayNumber, longDate, mondayOf, shortDayName, shortTime, weekday, weekTitle } from '../../lib/time';
import Icon from '../../ui/Icon';
import Segmented from '../../ui/Segmented';
import { usePhone } from '../../ui/usePhone';

const arrow = { border: `1px solid ${colors.field}` };

const dayLabel = (day: string) => `${capitalize(shortDayName(day)).replace('.', '')} ${dayNumber(day)}`;

// The week-end is skipped, as on the agenda
function nextDay(day: string, step: 1 | -1): string {
  let next = addDays(day, step);
  while (weekday(next) > 5) next = addDays(next, step);
  return next;
}

export default function DaySummaryDialog({ initialDay, onClose }: { initialDay: string; onClose: () => void }) {
  const phone = usePhone();
  const [day, setDay] = useState(() => openDay(initialDay));
  const [wholeWeek, setWholeWeek] = useState(false);
  // Text last copied: the button says so as long as the list has not changed
  const [copied, setCopied] = useState<string>();
  // The whole week is loaded: shown as a list, or as a total under the day
  const monday = mondayOf(day);
  const { data, error } = useFetch<Appointment[]>(`/api/appointments?start=${monday}&end=${addDays(monday, 5)}`, { failure: "La semaine n'a pas été chargée." });
  const week = [0, 1, 2, 3, 4].map((i) => addDays(monday, i));
  const weekRows = week.flatMap((date) => summaryRows(data || [], date));
  const rows = wholeWeek ? weekRows : summaryRows(data || [], day);
  const text = summaryTsv(rows);
  const choose = (value: string) => {
    setWholeWeek(value === 'week');
    if (value !== 'week') setDay(value);
  };
  const move = (step: 1 | -1) => setDay(wholeWeek ? addDays(day, 7 * step) : nextDay(day, step));
  const copy = async () => {
    try {
      await copyText(text);
      setCopied(text);
    } catch {
      emit('message', "La copie n'a pas abouti.");
    }
  };
  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth fullScreen={phone}
      // Same size for a day and a week, empty or full: the list scrolls inside
      slotProps={{ paper: { sx: phone ? {} : { height: 'min(720px, calc(100% - 64px))' } } }}
    >
      <DialogTitle>Résumé de la {wholeWeek ? 'semaine' : 'journée'}</DialogTitle>
      {/* Only the list scrolls: the selectors above and the week total below stay in place */}
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', mb: 2 }}>
          <IconButton aria-label={wholeWeek ? 'Semaine précédente' : 'Jour précédent'} sx={arrow} onClick={() => move(-1)}><Icon name="left" /></IconButton>
          <Box component="strong" aria-live="polite" sx={{ textAlign: 'center' }}>{wholeWeek ? weekTitle(monday) : capitalize(longDate(day))}</Box>
          <IconButton aria-label={wholeWeek ? 'Semaine suivante' : 'Jour suivant'} sx={arrow} onClick={() => move(1)}><Icon name="right" /></IconButton>
        </Box>
        <Segmented
          label="Période affichée" value={wholeWeek ? 'week' : day} onChange={choose} sx={{ mb: 2, '& > button': { px: { xs: '4px', md: '12px' } } }}
          options={[...week.map((date) => [date, dayLabel(date)] as const), ['week', 'Semaine'] as const]}
        />
        <Box sx={{ flex: '1 1 0', minHeight: 0, overflow: 'auto' }}>
          {error && <Alert severity="error">{error}</Alert>}
          {data && !rows.length && <Box sx={{ color: colors.muted }}>Aucun rendez-vous.</Box>}
          {rows.length > 0 && (
              <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', '& th': { position: 'sticky', top: 0, bgcolor: '#fff', textAlign: 'left', fontSize: 12, fontWeight: 600, color: colors.muted, p: '8px', borderBottom: `1px solid ${colors.field}` }, '& td': { p: '6px 8px', borderBottom: `1px solid ${colors.line}`, verticalAlign: 'top', overflowWrap: 'break-word' }, ...(phone && { fontSize: 13, '& th, & td': { p: '6px 3px', textAlign: 'left', verticalAlign: 'top', borderBottom: `1px solid ${colors.line}` } }), '& .price': { textAlign: 'right', whiteSpace: 'nowrap' } }}>
              <thead><tr>{wholeWeek && <th>Jour</th>}<th>Heure</th><th>Client</th><th>Animal</th><th>Prestation</th><th className="price">Tarif</th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    {wholeWeek && <td>{dayLabel(row.day)}</td>}
                    <td>{shortTime(row.time)}</td>
                    <td>{row.client}</td>
                    <td>{row.animal}</td>
                    <td>{row.done}</td>
                    <td className="price">{priceText(row.price)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={wholeWeek ? 5 : 4}><strong>Total, {rows.length} rendez-vous</strong></td>
                  <td className="price"><strong>{priceText(summaryTotal(rows))}</strong></td>
                </tr>
              </tfoot>
            </Box>
          )}
        </Box>
        {data && !wholeWeek && (
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: '8px', mt: 2, p: '10px 8px', bgcolor: colors.neutral, borderRadius: '8px', fontWeight: 700 }}>
            <span>Total de la semaine, {weekRows.length} rendez-vous</span>
            <Box component="span" sx={{ whiteSpace: 'nowrap' }}>{priceText(summaryTotal(weekRows))}</Box>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Fermer</Button>
        <Button variant="contained" color="primary" onClick={copy} disabled={!rows.length}>{copied === text ? 'Copié' : 'Copier pour tableur'}</Button>
      </DialogActions>
    </Dialog>
  );
}
