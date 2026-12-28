import { useState } from 'react';
import { Link } from 'react-router';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Popover from '@mui/material/Popover';
import { colors } from '../../app/theme';
import Tag from '../../ui/Tag';
import SimilarClient from './SimilarClient';
import type { SimilarClient as Similar } from '../../api/types';
import type { Duplicates } from './similar';

// "Doublon possible", next to the name of a client that looks like others. Lists them, to merge them or to set aside those that are not duplicates.
export default function DuplicateFlag({ duplicates: { clients, setDistinct }, onMerge }: { duplicates: Duplicates; onMerge: (other: Similar) => void }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  // Nothing left: closed, so that the list does not open by itself if the flag comes back
  if (!clients.length) {
    if (anchor) setAnchor(null);
    return null;
  }
  return (
    <>
      <ButtonBase onClick={(event) => setAnchor(event.currentTarget)} aria-haspopup="dialog" aria-expanded={Boolean(anchor)} sx={{ minHeight: 44, borderRadius: '6px' }}>
        <Tag tone="warning" icon="warning">Doublon possible</Tag>
      </ButtonBase>
      <Popover
        open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{ paper: { role: 'dialog', 'aria-label': 'Fiches similaires', sx: { width: 420, maxWidth: 'calc(100vw - 32px)', p: '4px 16px' } } }}
      >
        <Box component="ul" sx={{ m: 0, p: 0 }}>
          {clients.map((client) => (
            <SimilarClient key={client._id} client={client}>
              <Button variant="contained" color="primary" onClick={() => { setAnchor(null); onMerge(client); }}>Fusionner</Button>
              <Button component={Link} to={`/clients/${client._id}`}>Ouvrir la fiche</Button>
              <Button onClick={() => setDistinct(client._id, true)} sx={{ border: 0, color: colors.muted, fontSize: 13 }}>Pas un doublon</Button>
            </SimilarClient>
          ))}
        </Box>
      </Popover>
    </>
  );
}
