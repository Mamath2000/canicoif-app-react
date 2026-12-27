import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import type { ClientWithAnimals } from '../../api/types';
import { useFetch } from '../../api/useFetch';
import { colors } from '../../app/theme';
import { clientName, describeAnimal, phoneText, SPECIES } from '../../lib/animals';
import Field from '../../ui/Field';
import Icon from '../../ui/Icon';
import Page from '../../ui/Page';
import Tag from '../../ui/Tag';
import { usePhone } from '../../ui/usePhone';
import ClientDialog from './ClientDialog';

type Results = { total: number; totalPages: number; clients: ClientWithAnimals[] };
const ALL_SPECIES = [['', 'Toutes'], ...SPECIES] as const;

// Clients and their animals. The address holds the search, so that the back button finds it again.
export default function ClientsPage() {
  const phone = usePhone();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get('q') || '');
  const [creating, setCreating] = useState(false);
  const page = Number(params.get('page')) || 1;

  // A change of criterion goes back to the first page
  const change = (changes: Record<string, string>) => setParams((previous) => {
    previous.delete('page');
    for (const [key, value] of Object.entries(changes)) if (value) previous.set(key, value); else previous.delete(key);
    return previous;
  }, { replace: true });
  const typed = text.trim();
  const query = params.get('q') || '';
  useEffect(() => {
    if (typed === query) return undefined;
    const timer = setTimeout(() => change({ q: typed }), 250);
    return () => clearTimeout(timer);
  });

  const { data, error } = useFetch<Results>(`/api/search?${params}`, { keep: true, failure: 'La recherche a échoué.' });
  const flag = (key: string, label: string) => <FormControlLabel sx={{ m: 0, minHeight: 44 }} control={<Checkbox checked={params.get(key) === 'true'} onChange={(e) => change({ [key]: e.target.checked ? 'true' : '' })} />} label={label} />;
  const newClient = <Button variant="contained" color="primary" onClick={() => setCreating(true)}><Icon name="plus" />Nouveau client</Button>;

  return (
    <Page title={phone ? 'Recherche' : 'Clients et animaux'} actions={newClient}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: 1100 }}>
        <Box role="search" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '8px 14px' }}>
          <Field label="Client, animal, race ou téléphone" type="search" value={text} onChange={setText} autoFocus={!phone} sx={{ flex: '1 1 280px', maxWidth: 420 }} />
          <Field label="Espèce" value={params.get('espece') || ''} onChange={(espece) => change({ espece })} options={ALL_SPECIES} sx={{ width: 130 }} />
          <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: '14px', ml: '-9px' }}>{flag('archives', 'Clients archivés')}{flag('decedes', 'Animaux décédés')}</Box>
        </Box>
        {error && <Alert severity="error">{error}</Alert>}
        {data && (
          <>
            <Box role="status" sx={{ color: colors.muted }}>{data.total === 0 ? 'Aucun résultat' : `${data.total} client${data.total > 1 ? 's' : ''}`}</Box>
            {data.clients.length > 0 && (
              <Box component="ul" aria-label="Résultats" sx={{ listStyle: 'none', m: 0, p: 0, bgcolor: '#fff', border: `1px solid ${colors.line}`, borderRadius: '12px', overflow: 'clip' }}>
                {data.clients.map((client) => <Result key={client._id} client={client} />)}
              </Box>
            )}
            {data.totalPages > 1 && (
              <Box component="nav" aria-label="Pages" sx={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <Button disabled={page <= 1} onClick={() => setParams((p) => { p.set('page', String(page - 1)); return p; })}>Précédent</Button>
                Page {page} sur {data.totalPages}
                <Button disabled={page >= data.totalPages} onClick={() => setParams((p) => { p.set('page', String(page + 1)); return p; })}>Suivant</Button>
              </Box>
            )}
          </>
        )}
      </Box>
      {creating && <ClientDialog onClose={() => setCreating(false)} onSaved={(id) => navigate(`/clients/${id}`)} />}
    </Page>
  );
}

function Result({ client }: { client: ClientWithAnimals }) {
  return (
    <Box component="li" sx={{ '& + &': { borderTop: `1px solid ${colors.line}` } }}>
      <Box
        component={Link} to={`/clients/${client._id}`}
        sx={{
          display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr) auto', md: 'minmax(0, 1fr) 130px minmax(0, 1.6fr)' }, gap: '4px 16px', alignItems: 'center', p: '12px 16px', minHeight: 44, color: 'inherit', textDecoration: 'none',
          '&:hover': { bgcolor: colors.page }, '&:focus-visible': { outlineOffset: '-3px' },
        }}
      >
        <Box sx={{ fontWeight: 700, fontSize: 15 }}>{clientName(client)} {client.archive && <Tag>Archivé</Tag>}</Box>
        <Box sx={{ color: colors.muted }}>{phoneText(client.mobile || client.tel)}</Box>
        <Box sx={{ gridColumn: { xs: '1 / -1', md: 'auto' }, display: 'flex', flexWrap: 'wrap', gap: '2px 14px' }}>
          {client.animaux.map((animal) => (
            <span key={animal._id}><strong>{animal.nom}</strong> <Box component="span" sx={{ color: colors.muted }}>{describeAnimal({ espece: animal.espece, race: animal.race })}</Box> {animal.decede && <Tag>Décédé</Tag>}</span>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
