import { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { addDays, addMonths, capitalize, dayNumber, isDay, longDate, mondayOf, monthName, parisDay } from '../lib/time';
import Icon from '../ui/Icon';
import { colors } from './theme';

// Month in the side menu: opens the agenda on a day, and highlights the week shown
export default function MiniCalendar() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const today = parisDay();
  const onAgenda = pathname === '/agenda';
  const date = params.get('date');
  const shown = onAgenda && isDay(date) ? date : today;
  // Month browsed, until another day is shown
  const [browsed, setBrowsed] = useState({ for: shown, month: shown });
  const month = browsed.for === shown ? browsed.month : shown;
  const browse = (count: number) => setBrowsed({ for: shown, month: addMonths(month, count) });

  const first = mondayOf(`${month.slice(0, 7)}-01`);
  const last = addDays(addMonths(month, 1), -1);
  const days = Array.from({ length: (Math.round((Date.parse(mondayOf(last)) - Date.parse(first)) / 86400000) / 7 + 1) * 7 }, (_, i) => addDays(first, i));
  const week = mondayOf(shown);

  const open = (day: string) => {
    if (onAgenda) setParams((previous) => { previous.set('date', day); return previous; });
    else navigate(`/agenda?date=${day}`);
  };
  const arrow = { width: 26, height: 26, borderRadius: '6px', color: '#C9C9BC' };
  return (
    <Box role="group" aria-label="Calendrier" sx={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#fff', fontSize: 13, fontWeight: 600 }}>
        {capitalize(monthName(month))}
        <span>
          <ButtonBase aria-label="Mois précédent" sx={arrow} onClick={() => browse(-1)}><Icon name="left" size={16} /></ButtonBase>
          <ButtonBase aria-label="Mois suivant" sx={arrow} onClick={() => browse(1)}><Icon name="right" size={16} /></ButtonBase>
        </span>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
        {days.map((day) => {
          const current = day === today;
          const inWeek = mondayOf(day) === week;
          return (
            <ButtonBase
              key={day} aria-label={longDate(day)} aria-current={current ? 'date' : undefined} onClick={() => open(day)}
              sx={{
                height: 26, fontSize: 12, fontWeight: current ? 700 : 500, borderRadius: current ? '6px' : 0,
                bgcolor: current ? colors.primary : inWeek ? colors.darkActive : 'transparent',
                color: current ? '#fff' : day.slice(0, 7) === month.slice(0, 7) ? '#E9E9DF' : '#9B9B8E',
                '&:hover': { textDecoration: 'underline' },
              }}
            >
              {dayNumber(day)}
            </ButtonBase>
          );
        })}
      </Box>
    </Box>
  );
}
