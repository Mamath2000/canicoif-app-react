import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import { BEHAVIOURS, SIZES, SPECIES } from '../../lib/animals';
import Field from '../../ui/Field';
import { FIELD_GRID, type AnimalForm } from './forms';

const choices = (values: string[], current: string) => [['', '—'], ...[...new Set([...values, current])].filter(Boolean).map((value) => [value, value])] as [string, string][];
type Props = { form: AnimalForm; errors: Partial<Record<keyof AnimalForm, string>>; onChange: (changes: Partial<AnimalForm>) => void; short?: boolean; autoFocus?: boolean };

export default function AnimalFields({ form, errors, onChange, short, autoFocus }: Props) {
  const field = (name: Exclude<keyof AnimalForm, 'decede'>) => ({ value: form[name], error: errors[name], onChange: (value: string) => onChange({ [name]: value }) });
  return (
    <>
      <Box sx={FIELD_GRID}>
        <Field label="Nom de l'animal" {...field('nom')} required autoFocus={autoFocus} />
        <Field label="Espèce" {...field('espece')} options={SPECIES} />
        <Field label="Race" {...field('race')} />
        <Field label="Taille" {...field('taille')} options={choices(SIZES, form.taille)} />
        {!short && <Field label="Couleur" {...field('couleur')} />}
        {!short && <Field label="Date de naissance" type="date" {...field('dateNaissance')} />}
        <Field label="Comportement" {...field('comportement')} options={choices(BEHAVIOURS, form.comportement)} />
        <Field label="Tarif habituel (€)" {...field('price')} inputProps={{ inputMode: 'decimal' }} />
      </Box>
      <Field label="Activité habituelle" {...field('activiteDefault')} help="Reprise dans les nouveaux rendez-vous, avec le tarif" inputProps={{ maxLength: 80 }} sx={{ pt: '12px' }} />
      {!short && <FormControlLabel sx={{ mt: 1, minHeight: 44 }} control={<Checkbox checked={form.decede} onChange={(e) => onChange({ decede: e.target.checked })} />} label="Animal décédé" />}
    </>
  );
}
