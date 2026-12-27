import Box from '@mui/material/Box';
import Field from '../../ui/Field';
import { FIELD_GRID, type ClientForm } from './forms';

type Props = { form: ClientForm; errors: Partial<Record<keyof ClientForm, string>>; onChange: (changes: Partial<ClientForm>) => void; short?: boolean; autoFocus?: boolean };

// Name and contact of a client. short: only what is needed to book an appointment.
export default function ClientFields({ form, errors, onChange, short, autoFocus }: Props) {
  const field = (name: keyof ClientForm) => ({ value: form[name], error: errors[name], onChange: (value: string) => onChange({ [name]: value }) });
  return (
    <Box sx={{ containerType: 'inline-size' }}>
      <Box sx={short ? FIELD_GRID : { ...FIELD_GRID, '@container (min-width: 700px)': { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' } }}>
        <Field label="Nom" {...field('nom')} required autoFocus={autoFocus} />
        <Field label="Prénom" {...field('prenom')} />
        <Field label="Mobile" type="tel" {...field('mobile')} />
        <Field label="Téléphone fixe" type="tel" {...field('tel')} />
        {!short && (
          <>
            <Field label="Email" type="email" {...field('email')} />
            <Field label="Rue" {...field('rue')} />
            <Field label="Code postal" {...field('codePostal')} inputProps={{ inputMode: 'numeric' }} />
            <Field label="Ville" {...field('ville')} />
          </>
        )}
      </Box>
      {!short && <Field label="Commentaire" {...field('commentaire')} multiline maxRows={6} sx={{ pt: '12px' }} />}
    </Box>
  );
}
