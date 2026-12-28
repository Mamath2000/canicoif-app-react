import { Link } from 'react-router';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import { colors } from '../../app/theme';
import { clientName } from '../../lib/animals';
import Icon from '../../ui/Icon';
import type { Duplicates } from './similar';

// One line for each client confirmed not to be a duplicate. The cross takes the confirmation back, on both clients.
export default function DistinctClients({ duplicates: { distinct, setDistinct } }: { duplicates: Duplicates }) {
  if (!distinct.length) return null;
  return (
    <Box component="ul" aria-label="Doublons écartés" sx={{ listStyle: 'none', m: 0, p: 0, pt: '10px', color: colors.muted, fontSize: 13 }}>
      {distinct.map((client) => (
        <Box component="li" key={client._id} sx={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Box component="p" sx={{ m: 0, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            Confirmé : pas un doublon de <Link to={`/clients/${client._id}`}>{clientName(client)}</Link>
          </Box>
          <IconButton aria-label={`Ne plus écarter ${clientName(client)}`} title="Signaler de nouveau comme doublon possible" onClick={() => setDistinct(client._id, false)}><Icon name="close" size={14} /></IconButton>
        </Box>
      ))}
    </Box>
  );
}
