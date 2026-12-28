import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Pagination from '@mui/material/Pagination';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { useFetch } from '../../api/useFetch';
import { formatInstant } from '../../lib/time';
import Card from '../../ui/Card';
import Field from '../../ui/Field';
import { usePhone } from '../../ui/usePhone';
import { AUDIT_ACTIONS, AUDIT_TYPES } from './audit';

type Entry = { _id: string; at: string; username: string; action: string; target?: string; fields?: string[]; ip?: string };

export default function AuditSection() {
  const phone = usePhone();
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const { data, error } = useFetch<{ entries: Entry[]; totalPages: number }>(`/api/audit?${new URLSearchParams({ page: String(page), ...(type && { type }) })}`, { keep: true, failure: "Le journal n'a pas été chargé." });
  return (
    <Card title="Journal">
      <Field label="Type d'action" value={type} onChange={(value) => { setType(value); setPage(1); }} options={[['', 'Toutes les actions'], ...Object.entries(AUDIT_TYPES)]} sx={{ maxWidth: 260, pb: 1 }} />
      {error && <Alert severity="error">{error}</Alert>}
      {data && (
        // Focusable: can be scrolled with the keyboard
        <Box role="region" aria-label="Entrées du journal" tabIndex={0} sx={{ overflowX: 'auto' }}>
          <Table>
            <TableHead><TableRow>{['Date', 'Compte', 'Action', 'Objet', 'Adresse'].map((title) => <TableCell key={title}>{title}</TableCell>)}</TableRow></TableHead>
            <TableBody>
              {data.entries.map((entry) => (
                <TableRow key={entry._id}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatInstant(entry.at)}</TableCell>
                  <TableCell>{entry.username}</TableCell>
                  <TableCell>{AUDIT_ACTIONS[entry.action] || entry.action}</TableCell>
                  <TableCell>{[entry.target, entry.fields?.length && `(${entry.fields.join(', ')})`].filter(Boolean).join(' ')}</TableCell>
                  <TableCell>{entry.ip}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}
      {data && data.totalPages > 1 && (
        <Pagination
          count={data.totalPages} page={page} onChange={(_, value) => setPage(value)} siblingCount={phone ? 0 : 1}
          sx={{ mt: 2, ...(phone && { '& .MuiPaginationItem-root': { minWidth: 40, height: 44, lineHeight: '44px', borderRadius: '22px', m: 0, p: 0 } }) }}
        />
      )}
    </Card>
  );
}
