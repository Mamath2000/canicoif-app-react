import { useNavigate } from 'react-router';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { colors } from '../../app/theme';
import { addDays, mondayOf, parisDay, weekTitle } from '../../lib/time';
import Icon from '../../ui/Icon';
import AnimalPicker from './AnimalPicker';

const arrow = { border: `1px solid ${colors.field}`, bgcolor: '#fff' };

export default function AgendaHeader({ day, onDay, onCreate, onSummary }: { day: string; onDay: (day: string) => void; onCreate: () => void; onSummary: () => void }) {
  const navigate = useNavigate();
  return (
    <Box component="header" sx={{ flex: 'none', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px 16px', p: '9px 16px', bgcolor: '#fff', borderBottom: `1px solid ${colors.line}` }}>
      <Typography variant="h1">{weekTitle(mondayOf(day))}</Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <AnimalPicker label="Rechercher" withEmptyClients width="clamp(170px, calc(100vw - 1110px), 270px)" onPick={({ client }) => navigate(`/clients/${client._id}`)} />
        <IconButton aria-label="Semaine précédente" sx={arrow} onClick={() => onDay(addDays(day, -7))}><Icon name="left" /></IconButton>
        <Button onClick={() => onDay(parisDay())}>Aujourd'hui</Button>
        <IconButton aria-label="Semaine suivante" sx={arrow} onClick={() => onDay(addDays(day, 7))}><Icon name="right" /></IconButton>
        <Button onClick={onSummary}>Résumé</Button>
        <Button variant="contained" color="primary" onClick={onCreate}><Icon name="plus" />Nouveau RDV</Button>
      </Box>
    </Box>
  );
}
