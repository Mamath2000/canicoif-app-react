import { Link, useSearchParams } from 'react-router';
import Box from '@mui/material/Box';
import type { AnimalWithClient } from '../../api/types';
import { useFetch } from '../../api/useFetch';
import { colors } from '../../app/theme';
import { behaviourTone, clientName, isNotable, SPECIES } from '../../lib/animals';
import Page from '../../ui/Page';
import SpeciesIcon from '../../ui/SpeciesIcon';
import Tag from '../../ui/Tag';
import { usePhone } from '../../ui/usePhone';
import { rowStyle } from '../clients/rowStyle';
import { SearchFlag, SearchResults, SearchSelect, SearchText } from '../clients/Search';

type Results = { total: number; totalPages: number; animals: AnimalWithClient[] };
const ALL_SPECIES = [['', 'Toutes'], ...SPECIES] as const;

export default function AnimalsPage() {
  const phone = usePhone();
  const [params] = useSearchParams();
  const { data, error } = useFetch<Results>(`/api/search/animals?${params}`, { keep: true, failure: 'La recherche a échoué.' });

  return (
    <Page title="Animaux">
      <SearchResults
        error={error} total={data?.total} totalPages={data?.totalPages} nouns={['animal', 'animaux']}
        fields={<>
          <SearchText name="nom" label="Nom" autoFocus={!phone} />
          <SearchSelect name="espece" label="Espèce" options={ALL_SPECIES} />
          <SearchText name="race" label="Race" />
        </>}
        flags={<><SearchFlag name="decedes" label="Animaux décédés" /><SearchFlag name="archives" label="Clients archivés" /></>}
      >
        {data?.animals.map((animal) => <Result key={animal._id} animal={animal} />)}
      </SearchResults>
    </Page>
  );
}

// The line opens the sheet of the owner
function Result({ animal }: { animal: AnimalWithClient }) {
  const { client } = animal;
  const sx = { ...rowStyle, gridTemplateColumns: { xs: 'auto minmax(0, 1fr) auto', md: 'auto minmax(0, 1fr) minmax(0, 1.4fr) 110px minmax(0, 1fr)' }, '&:focus-visible': { outlineOffset: '-3px' } };
  const content = (
    <>
      <Box sx={{ display: 'flex', color: animal.decede ? colors.muted : colors.primary }}><SpeciesIcon species={animal.espece} size={24} /></Box>
      <Box sx={{ fontWeight: 700, fontSize: 15 }}>{animal.nom} {animal.decede && <Tag>Décédé</Tag>}</Box>
      <Box sx={{ color: colors.muted, gridColumn: { xs: '2 / -1', md: 'auto' }, gridRow: { xs: 2, md: 'auto' } }}>{[animal.race, animal.taille, animal.couleur].filter(Boolean).join(', ')}</Box>
      <Box>{isNotable(animal.comportement) && <Tag tone={behaviourTone(animal.comportement)}>{animal.comportement}</Tag>}</Box>
      <Box sx={{ color: colors.muted, gridColumn: { xs: '2 / -1', md: 'auto' } }}>{client && clientName(client)} {client?.archive && <Tag>Archivé</Tag>}</Box>
    </>
  );
  return (
    <Box component="li" sx={{ '& + &': { borderTop: `1px solid ${colors.line}` } }}>
      {client ? <Box component={Link} to={`/clients/${client._id}`} sx={sx}>{content}</Box> : <Box sx={sx}>{content}</Box>}
    </Box>
  );
}
