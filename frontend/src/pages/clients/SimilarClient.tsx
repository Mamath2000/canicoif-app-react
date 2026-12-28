import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import type { SimilarClient as Similar } from '../../api/types';
import { colors } from '../../app/theme';
import { clientName, describeAnimal, phoneText } from '../../lib/animals';
import Tag from '../../ui/Tag';
import { similarReason } from './similar';

// Client that looks like another one: who it is, why it is listed, and what can be done
export default function SimilarClient({ client, children }: { client: Similar; children?: ReactNode }) {
  const close = new Set(client.similar.map(({ _id }) => _id));
  const phone = phoneText(client.mobile || client.tel);
  return (
    <Box component="li" sx={{ listStyle: 'none', py: '12px', '& + &': { borderTop: `1px solid ${colors.line}` }, overflowWrap: 'anywhere' }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 8px' }}>
        <strong>{clientName(client)}</strong>
        {client.archive && <Tag>Archivé</Tag>}
        <Tag tone="warning">{similarReason(client)}</Tag>
      </Box>
      {phone && <Box sx={{ color: colors.muted, pt: '4px' }}>{phone}</Box>}
      {client.animaux.map((animal) => (
        <Box key={animal._id} sx={{ pt: '4px' }}>
          <Box component="span" sx={{ fontWeight: close.has(animal._id) ? 700 : 500 }}>{animal.nom}</Box>{' '}
          <Box component="span" sx={{ color: colors.muted }}>{describeAnimal({ espece: animal.espece, race: animal.race })}</Box>{' '}
          {animal.decede && <Tag>Décédé</Tag>}
        </Box>
      ))}
      {children && <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px', pt: '10px' }}>{children}</Box>}
    </Box>
  );
}
