import { useState } from 'react';
import { Link } from 'react-router';
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { colors } from '../../app/theme';
import { shortDate } from '../../lib/time';
import Card from '../../ui/Card';
import { usePhone } from '../../ui/usePhone';
import { weeksText, type Lapsed } from './figures';

const FEW = 5;

// Clients later than their usual rhythm, with no appointment booked. As of today, whatever the period shown.
export default function LapsedClients({ rows }: { rows: Lapsed[] }) {
  const phone = usePhone();
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, FEW);
  const nameOf = ({ client, animal }: Lapsed) => <Box component={Link} to={`/clients/${client._id}`} sx={{ color: 'inherit', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', minHeight: { xs: 44, md: 24 }, '&:hover': { textDecoration: 'underline' } }}>{client.nom} · {animal}</Box>;
  return (
    <Card
      title="Clients à relancer" sx={{ flex: '1 1 420px' }}
      action={rows.length > FEW && <Box component="button" type="button" aria-expanded={all} onClick={() => setAll(!all)} sx={{ border: 0, bgcolor: 'transparent', p: 0, minHeight: { xs: 44, md: 24 }, font: 'inherit', fontWeight: 600, color: 'primary.main', textDecoration: 'underline', cursor: 'pointer' }}>{all ? 'Réduire' : `Voir les ${rows.length}`}</Box>}
    >
      <Box component="p" sx={{ m: '-10px 0 8px', color: colors.muted }}>Retard sur leur rythme de visite habituel, à ce jour, sans rendez-vous pris</Box>
      {!rows.length && <Box>Personne pour l'instant.</Box>}
      {rows.length > 0 && (phone
        ? shown.map((row) => (
          <Box key={row.client._id} sx={{ borderTop: `1px solid ${colors.line}`, pb: '10px' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>{nameOf(row)}<strong>{weeksText(row.delay)}</strong></Box>
            <Box sx={{ color: colors.muted }}>Vu le {shortDate(row.lastVisit)}, vient toutes les {weeksText(row.rhythm).replace(/^1 /, '')}</Box>
          </Box>
        ))
        : (
          <Table>
            <TableHead><TableRow><TableCell>Client</TableCell><TableCell>Dernière visite</TableCell><TableCell>Rythme</TableCell><TableCell align="right">Retard</TableCell></TableRow></TableHead>
            <TableBody>
              {shown.map((row) => (
                <TableRow key={row.client._id}>
                  <TableCell component="th" scope="row">{nameOf(row)}</TableCell>
                  <TableCell>{shortDate(row.lastVisit)}</TableCell>
                  <TableCell>{weeksText(row.rhythm)}</TableCell>
                  <TableCell align="right">{weeksText(row.delay).replace(/semaines?/, 'sem.')}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ))}
    </Card>
  );
}
