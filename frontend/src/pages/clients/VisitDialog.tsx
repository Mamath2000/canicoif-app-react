import { useState } from 'react';
import { Link } from 'react-router';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { api, emit } from '../../api/client';
import { parsePrice, priceInput } from '../../lib/animals';
import { formatInstant, parisDay } from '../../lib/time';
import Field from '../../ui/Field';
import FormDialog from '../../ui/FormDialog';
import type { Visit } from './visits';

// What was really done and charged
export default function VisitDialog({ visit, onClose }: { visit: Visit; onClose: () => void }) {
  const [comment, setComment] = useState(visit.comment || '');
  const [price, setPrice] = useState(() => priceInput(visit.tarif));
  const tarif = parsePrice(price);
  const save = async () => {
    await api.put(`/api/appointments/${visit._id}`, { comment: comment.trim(), tarif });
    emit('changed');
    onClose();
  };
  return (
    <FormDialog title={`${visit.animalName}, ${formatInstant(visit.start)}`} submit="Enregistrer" failure="Le rendez-vous n'a pas été enregistré." onSubmit={() => (tarif === undefined ? false : save())} onClose={onClose} small>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: '10px', pt: '4px' }}>
        <Field label="Activité" value={comment} onChange={setComment} autoFocus />
        <Field label="Tarif (€)" value={price} onChange={setPrice} inputProps={{ inputMode: 'decimal' }} error={tarif === undefined ? 'Montant invalide' : undefined} />
      </Box>
      <Typography sx={{ pt: '14px' }}><Link to={`/agenda?date=${parisDay(visit.start)}&rdv=${visit._id}`}>Ouvrir dans l'agenda</Link></Typography>
    </FormDialog>
  );
}
