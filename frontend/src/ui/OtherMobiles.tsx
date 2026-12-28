import Box from '@mui/material/Box';
import type { Client } from '../api/types';
import { labelledPhone, mobilesOf, phoneLink } from '../lib/animals';

// Mobiles of a client besides the main one, each a link to call it
export default function OtherMobiles({ client }: { client: Client }) {
  return mobilesOf(client).slice(1).map((other, i) => (
    <Box key={i} component="a" href={`tel:${phoneLink(other.numero)}`} sx={{ display: 'flex', alignItems: 'center', minHeight: 44, overflowWrap: 'anywhere' }}>{labelledPhone(other)}</Box>
  ));
}
