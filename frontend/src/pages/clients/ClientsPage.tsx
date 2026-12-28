import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import type { ClientWithAnimals } from '../../api/types';
import { useFetch } from '../../api/useFetch';
import { colors } from '../../app/theme';
import { clientName, phoneText } from '../../lib/animals';
import Icon from '../../ui/Icon';
import Page from '../../ui/Page';
import SpeciesIcon from '../../ui/SpeciesIcon';
import Tag from '../../ui/Tag';
import { usePhone } from '../../ui/usePhone';
import ClientDialog from './ClientDialog';
import { rowStyle } from './rowStyle';
import { SearchFlag, SearchResults, SearchText } from './Search';

type Results = { total: number; totalPages: number; clients: ClientWithAnimals[] };

export default function ClientsPage() {
  const phone = usePhone();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const { data, error } = useFetch<Results>(`/api/search?${params}`, { keep: true, failure: 'La recherche a échoué.' });
  const newClient = <Button variant="contained" color="primary" onClick={() => setCreating(true)}><Icon name="plus" />Nouveau client</Button>;

  return (
    <Page title="Clients" actions={newClient}>
      <SearchResults
        error={error} total={data?.total} totalPages={data?.totalPages} nouns={['client', 'clients']}
        fields={<>
          <SearchText name="nom" label="Nom du client" autoFocus={!phone} />
          <SearchText name="animal" label="Nom de l'animal" />
          <SearchText name="tel" label="Téléphone" />
        </>}
        flags={<><SearchFlag name="archives" label="Clients archivés" /><SearchFlag name="decedes" label="Animaux décédés" /><SearchFlag name="doublons" label="Doublons possibles" /></>}
      >
        {data?.clients.map((client) => <Result key={client._id} client={client} />)}
      </SearchResults>
      {creating && <ClientDialog onClose={() => setCreating(false)} onSaved={(id) => navigate(`/clients/${id}`)} />}
    </Page>
  );
}

function Result({ client }: { client: ClientWithAnimals }) {
  return (
    <Box component="li" sx={{ '& + &': { borderTop: `1px solid ${colors.line}` } }}>
      <Box
        component={Link} to={`/clients/${client._id}`}
        sx={{ ...rowStyle, gridTemplateColumns: { xs: 'minmax(0, 1fr) auto', md: 'minmax(0, 1fr) 130px minmax(0, 1.6fr)' }, '&:focus-visible': { outlineOffset: '-3px' } }}
      >
        <Box sx={{ fontWeight: 700, fontSize: 15 }}>{clientName(client)} {client.archive && <Tag>Archivé</Tag>}</Box>
        <Box sx={{ color: colors.muted }}>{phoneText(client.mobile || client.tel)}</Box>
        <Box sx={{ gridColumn: { xs: '1 / -1', md: 'auto' }, display: 'flex', flexWrap: 'wrap', gap: '2px 14px' }}>
          {client.animaux.map((animal) => (
            <Box component="span" key={animal._id} sx={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Box component="span" sx={{ display: 'flex', color: colors.muted }}><SpeciesIcon species={animal.espece} /></Box>
              <strong>{animal.nom}</strong> <Box component="span" sx={{ color: colors.muted }}>{animal.race}</Box> {animal.decede && <Tag>Décédé</Tag>}
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
