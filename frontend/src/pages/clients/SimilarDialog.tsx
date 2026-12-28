import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import type { SimilarClient as Similar } from '../../api/types';
import SimilarClient from './SimilarClient';
import type { Question } from './similar';

type Props = { question?: Question; create: string; actions: (client: Similar, answer: Question['answer']) => ReactNode };

// Before a creation: the existing records that look like the new one
export default function SimilarDialog({ question, create, actions }: Props) {
  if (!question) return null;
  const { clients, answer } = question;
  return (
    <Dialog open onClose={(_, reason) => { if (reason === 'escapeKeyDown') answer('back'); }} maxWidth="xs" fullWidth aria-labelledby="similar-title">
      <DialogTitle id="similar-title">Cette fiche existe peut-être déjà</DialogTitle>
      <DialogContent sx={{ py: 0 }}>
        <Box component="ul" aria-label="Fiches similaires" sx={{ m: 0, p: 0 }}>
          {clients.map((client) => <SimilarClient key={client._id} client={client}>{actions(client, answer)}</SimilarClient>)}
        </Box>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: '8px' }}>
        <Button onClick={() => answer('back')}>Retour</Button>
        <Button onClick={() => answer('create')} sx={{ ml: '0 !important' }}>{create}</Button>
      </DialogActions>
    </Dialog>
  );
}
