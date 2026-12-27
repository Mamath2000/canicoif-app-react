import { useEffect, useState } from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import OutlinedInput from '@mui/material/OutlinedInput';
import type { Animal, Client, ClientWithAnimals } from '../../api/types';
import { useFetch } from '../../api/useFetch';
import { colors } from '../../app/theme';
import { clientName, describeAnimal, phoneText } from '../../lib/animals';
import Icon from '../../ui/Icon';

export type Match = { client: Client; animal?: Animal };
const MAX_OPTIONS = 12;

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// One line per animal; clients without animal only when they are wanted. Lines where the animal or client name starts with a typed word come first.
function toMatches(clients: ClientWithAnimals[], withEmptyClients: boolean, query: string): Match[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  const rank = ({ client, animal }: Match) => {
    const names = [animal?.nom, client.nom, client.prenom].map((name) => plain(name || ''));
    return words.some((word) => names.some((name) => name.startsWith(word))) ? 0 : 1;
  };
  return clients.flatMap(({ animaux, ...client }): Match[] => (
    animaux.length ? animaux.map((animal) => ({ client, animal })) : withEmptyClients ? [{ client }] : []
  )).sort((a, b) => rank(a) - rank(b)).slice(0, MAX_OPTIONS);
}

type Props = { label: string; onPick: (match: Match) => void; withEmptyClients?: boolean; autoFocus?: boolean; width?: string };

// Search by client, animal or phone number, with suggestions while typing
export default function AnimalPicker({ label, onPick, withEmptyClients = false, autoFocus, width = '100%' }: Props) {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 200);
    return () => clearTimeout(timer);
  }, [text]);
  const { data, error, loading } = useFetch<{ clients: ClientWithAnimals[] }>(query.length > 1 ? `/api/search?${new URLSearchParams({ q: query })}` : null, { keep: true, failure: 'Recherche impossible.' });
  const searching = text.trim().length > 1;
  const pending = loading || query !== text.trim();

  return (
    <Autocomplete<Match, false, false, true>
      freeSolo
      autoHighlight
      options={searching && data ? toMatches(data.clients, withEmptyClients, query) : []}
      filterOptions={(options) => options}
      getOptionLabel={(option) => (typeof option === 'string' ? option : clientName(option.client))}
      getOptionKey={(option) => (typeof option === 'string' ? option : option.animal?._id || option.client._id)}
      inputValue={text}
      value={null}
      onInputChange={(_, value, reason) => { if (reason !== 'reset') setText(value); }}
      onChange={(_, option) => {
        if (!option || typeof option === 'string') return;
        setText('');
        onPick(option);
      }}
      slotProps={{ popper: { style: { minWidth: 300 }, placement: 'bottom-start' } }}
      sx={{ width }}
      renderOption={({ key, ...props }, { client, animal }) => (
        <Box component="li" key={key} {...props} sx={{ display: 'block !important', minHeight: 44 }}>
          <Box sx={{ fontWeight: 700 }}>{animal ? `${animal.nom} · ${client.nom}` : clientName(client)}</Box>
          <Box sx={{ color: colors.muted, fontSize: 13 }}>{[animal && describeAnimal(animal), animal && client.prenom, phoneText(client.mobile || client.tel)].filter(Boolean).join(', ')}</Box>
        </Box>
      )}
      renderInput={({ slotProps, id, disabled }) => (
        <Box ref={slotProps.input.ref} sx={{ position: 'relative' }}>
          <OutlinedInput
            id={id} disabled={disabled} fullWidth autoFocus={autoFocus} placeholder="Client, animal ou téléphone" type="search"
            startAdornment={<Box sx={{ display: 'flex', color: colors.muted, pl: '12px' }}><Icon name="search" /></Box>}
            inputProps={{ ...slotProps.htmlInput, 'aria-label': label }}
            sx={{ p: '0 !important', '& input': { fontSize: 14, p: '0 12px 0 8px !important' }, '& input::-webkit-search-cancel-button': { display: 'none' } }}
          />
          {searching && !pending && (error || (data && toMatches(data.clients, withEmptyClients, query).length === 0)) && (
            <Box role="status" sx={{ position: 'absolute', zIndex: 2, top: '100%', left: 0, right: 0, bgcolor: '#fff', border: `1px solid ${colors.field}`, borderRadius: '8px', p: '10px 12px', mt: '4px', color: colors.muted }}>
              {error || 'Aucun résultat'}
            </Box>
          )}
        </Box>
      )}
    />
  );
}
