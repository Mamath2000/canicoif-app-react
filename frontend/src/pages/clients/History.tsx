import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import { colors } from '../../app/theme';
import { priceText } from '../../lib/animals';
import { parisDay, shortDate } from '../../lib/time';
import Icon from '../../ui/Icon';
import Tag from '../../ui/Tag';
import { usePhone } from '../../ui/usePhone';
import VisitDialog from './VisitDialog';
import type { Visit } from './visits';

const PAGE_SIZE = 10;

export default function History({ visits }: { visits: Visit[] }) {
  const phone = usePhone();
  const [shown, setShown] = useState(PAGE_SIZE);
  const [editedId, setEditedId] = useState<string>();
  const edited = visits.find((v) => v._id === editedId);
  const list = visits.slice(0, shown);
  const date = (visit: Visit) => shortDate(parisDay(visit.start));
  return (
    <>
      {visits.length === 0 && <Box sx={{ color: colors.muted }}>Aucun rendez-vous</Box>}
      {phone ? list.map((visit) => (
        <ButtonBase key={visit._id} onClick={() => setEditedId(visit._id)} sx={{ width: '100%', minHeight: 44, display: 'flex', justifyContent: 'space-between', gap: '10px', textAlign: 'left', font: 'inherit' }}>
          <Box sx={{ minWidth: 0 }}>
            <Box>{date(visit)}, {visit.animalName} {visit.upcoming && <Tag>À venir</Tag>}</Box>
            <Box sx={{ color: colors.muted, fontSize: 14 }}>{visit.comment}</Box>
          </Box>
          <span>{priceText(visit.tarif)}</span>
        </ButtonBase>
      )) : visits.length > 0 && (
        <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', '& th': { textAlign: 'left', fontSize: 12, fontWeight: 600, color: colors.muted, p: '8px 10px', borderBottom: `1px solid ${colors.field}` }, '& td': { p: '6px 10px', borderBottom: `1px solid ${colors.line}`, overflowWrap: 'anywhere' }, '& .price': { textAlign: 'right', whiteSpace: 'nowrap' } }}>
          <thead><tr><th>Date</th><th>Animal</th><th>Activité</th><th className="price">Tarif</th><th aria-label="Actions" /></tr></thead>
          <tbody>
            {list.map((visit) => (
              <tr key={visit._id}>
                <Box component="td" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{date(visit)} {visit.upcoming && <Tag>À venir</Tag>}</Box>
                <td>{visit.animalName}</td>
                <td>{visit.comment}</td>
                <td className="price">{priceText(visit.tarif)}</td>
                <Box component="td" sx={{ width: 44, textAlign: 'right' }}><IconButton aria-label={`Modifier le rendez-vous du ${date(visit)}, ${visit.animalName}`} onClick={() => setEditedId(visit._id)}><Icon name="edit" /></IconButton></Box>
              </tr>
            ))}
          </tbody>
        </Box>
      )}
      {visits.length > shown && <Button sx={{ mt: '12px' }} onClick={() => setShown((n) => n + PAGE_SIZE)}>Afficher plus ({visits.length - shown})</Button>}
      {edited && <VisitDialog visit={edited} onClose={() => setEditedId(undefined)} />}
    </>
  );
}
