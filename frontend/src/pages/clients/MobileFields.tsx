import { useId } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Radio from '@mui/material/Radio';
import type { SxProps } from '@mui/material/styles';
import { colors } from '../../app/theme';
import Field from '../../ui/Field';
import Icon from '../../ui/Icon';
import { formatOnBlur, MAX_MOBILES, type ClientForm } from './forms';

type Mobiles = ClientForm['mobiles'];
type Props = { mobiles: Mobiles; errors?: (string | undefined)[]; onChange: (mobiles: Mobiles) => void; sx?: SxProps };

const LABELS = ['M.', 'Mme', 'Famille', 'Travail'];

// Mobiles of a client, each with a free label. The first one is the main one: choosing another moves it to the top.
export default function MobileFields({ mobiles, errors, onChange, sx }: Props) {
  const id = useId();
  const several = mobiles.length > 1;
  const nameOf = (i: number) => (several ? `Mobile ${i + 1}` : 'Mobile');
  const change = (index: number, changes: Partial<Mobiles[number]>) => onChange(mobiles.map((m, i) => (i === index ? { ...m, ...changes } : m)));
  return (
    <Box role="group" aria-label="Téléphones portables" sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '8px', ...(sx as object) }}>
      <datalist id={id}>{LABELS.map((label) => <option key={label} value={label} />)}</datalist>
      {mobiles.map((mobile, i) => (
        <Box key={i} sx={{ display: 'grid', gridTemplateColumns: `minmax(0, 1fr) minmax(0, 1.7fr)${several ? ' 32px 32px' : ''}`, gap: '8px' }}>
          <Field label={several ? `Libellé ${i + 1}` : 'Libellé'} value={mobile.label} onChange={(label) => change(i, { label })} placeholder="M., Mme…" inputProps={{ list: id, maxLength: 30 }} />
          <Field label={nameOf(i)} type="tel" value={mobile.numero} error={errors?.[i]} onChange={(numero) => change(i, { numero })} onBlur={formatOnBlur(mobile.numero, (numero) => change(i, { numero }))} />
          {several && (
            <>
              <Radio
                name={`${id}-main`} checked={i === 0} sx={{ mt: '25px', p: 0, width: 32, height: 44 }} slotProps={{ input: { 'aria-label': `${nameOf(i)} : numéro principal` } }}
                onChange={() => onChange([mobile, ...mobiles.filter((m) => m !== mobile)])}
              />
              <IconButton aria-label={`Retirer le mobile ${i + 1}`} onClick={() => onChange(mobiles.filter((m) => m !== mobile))} sx={{ mt: '25px', width: 32 }}><Icon name="close" /></IconButton>
            </>
          )}
        </Box>
      ))}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 12px', color: colors.muted, fontSize: 13 }}>
        {mobiles.length < MAX_MOBILES && <Button onClick={() => onChange([...mobiles, { label: '', numero: '' }])} sx={{ border: 0, px: '8px', ml: '-8px' }}><Icon name="plus" />Ajouter un mobile</Button>}
        {several && <span>Le numéro coché est le principal : il reçoit les rappels SMS.</span>}
      </Box>
    </Box>
  );
}
