import { Link } from 'react-router';
import Box from '@mui/material/Box';
import type { AnimalWithClient } from '../api/types';
import { useFetch } from '../api/useFetch';
import { colors } from './theme';

// Last animals created or changed. Only the lines that fit entirely are visible: the others wrap out of the box.
export default function RecentAnimals() {
  const { data } = useFetch<(Omit<AnimalWithClient, 'client'> & { client: AnimalWithClient['client'] | null })[]>('/api/animaux?recents=true');
  const animals = data?.filter((animal) => animal.client);
  if (!animals?.length) return null;
  return (
    <Box component="section" aria-label="Animaux récents" sx={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', '@media (max-height: 700px)': { display: 'none' } }}>
      <Box sx={{ flex: 'none', color: colors.darkMuted, fontSize: 12, fontWeight: 600, pb: '6px' }}>Animaux récents</Box>
      <Box sx={{ flex: '1 1 0', minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', flexWrap: 'wrap', columnGap: '8px', m: '-4px', p: '4px' }}>
        {animals.map((animal) => (
          <Box
            key={animal._id} component={Link} to={`/clients/${animal.client!._id}`}
            sx={{ width: '100%', boxSizing: 'border-box', display: 'flex', justifyContent: 'space-between', gap: '8px', textDecoration: 'none', color: '#E9E9DF', fontSize: 13, py: '6px', '&:hover': { color: '#fff', textDecoration: 'underline' } }}
          >
            <Box component="span" sx={{ fontWeight: 600 }}>{animal.nom}</Box>
            <Box component="span" sx={{ color: colors.darkMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{animal.client!.nom}</Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
