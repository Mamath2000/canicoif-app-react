// Common parts of the client and animal searches. The address holds the criteria, so that the back button finds them again.
import { useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import { colors } from '../../app/theme';
import Field from '../../ui/Field';

// A change of criterion goes back to the first page
function useCriterion(name: string) {
  const [params, setParams] = useSearchParams();
  const change = (value: string) => setParams((previous) => {
    previous.delete('page');
    if (value) previous.set(name, value); else previous.delete(name);
    return previous;
  }, { replace: true });
  return [params.get(name) || '', change] as const;
}

export function SearchText({ name, label, autoFocus }: { name: string; label: string; autoFocus?: boolean }) {
  const [query, change] = useCriterion(name);
  const [text, setText] = useState(query);
  const typed = text.trim();
  useEffect(() => {
    if (typed === query) return undefined;
    const timer = setTimeout(() => change(typed), 250);
    return () => clearTimeout(timer);
  });
  return <Field label={label} type="search" value={text} onChange={setText} autoFocus={autoFocus} sx={{ flex: '1 1 180px', maxWidth: 260 }} />;
}

export function SearchSelect({ name, label, options }: { name: string; label: string; options: readonly (readonly [string, string])[] }) {
  const [value, change] = useCriterion(name);
  return <Field label={label} value={value} onChange={change} options={options} sx={{ width: 130 }} />;
}

export function SearchFlag({ name, label }: { name: string; label: string }) {
  const [value, change] = useCriterion(name);
  return <FormControlLabel sx={{ m: 0, minHeight: 44 }} control={<Checkbox checked={value === 'true'} onChange={(e) => change(e.target.checked ? 'true' : '')} />} label={label} />;
}

type Props = { fields: ReactNode; flags: ReactNode; error?: string; total?: number; totalPages?: number; nouns: [string, string]; children: ReactNode };

export function SearchResults({ fields, flags, error, total, totalPages = 0, nouns, children }: Props) {
  const [params, setParams] = useSearchParams();
  const page = Number(params.get('page')) || 1;
  const goTo = (target: number) => setParams((p) => { p.set('page', String(target)); return p; });
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: 1100 }}>
      <Box role="search" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '8px 14px' }}>
        {fields}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: '14px', ml: '-9px' }}>{flags}</Box>
      </Box>
      {error && <Alert severity="error">{error}</Alert>}
      {total !== undefined && (
        <>
          <Box role="status" sx={{ color: colors.muted }}>{total === 0 ? 'Aucun résultat' : `${total} ${nouns[total > 1 ? 1 : 0]}`}</Box>
          {total > 0 && (
            <Box component="ul" aria-label="Résultats" sx={{ listStyle: 'none', m: 0, p: 0, bgcolor: '#fff', border: `1px solid ${colors.line}`, borderRadius: '12px', overflow: 'clip' }}>
              {children}
            </Box>
          )}
          {totalPages > 1 && (
            <Box component="nav" aria-label="Pages" sx={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <Button disabled={page <= 1} onClick={() => goTo(page - 1)}>Précédent</Button>
              Page {page} sur {totalPages}
              <Button disabled={page >= totalPages} onClick={() => goTo(page + 1)}>Suivant</Button>
            </Box>
          )}
        </>
      )}
    </Box>
  );
}
