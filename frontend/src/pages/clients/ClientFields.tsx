import Box from '@mui/material/Box';
import Field from '../../ui/Field';
import MobileFields from './MobileFields';
import { formatOnBlur, type ClientErrors, type ClientForm } from './forms';

type Props = { form: ClientForm; errors: ClientErrors; onChange: (changes: Partial<ClientForm>) => void; short?: boolean; autoFocus?: boolean };

const WIDE = '@container (min-width: 700px)';

// Name and contact of a client. short: only what is needed to book an appointment.
export default function ClientFields({ form, errors, onChange, short, autoFocus }: Props) {
  const field = (name: Exclude<keyof ClientForm, 'mobiles'>) => ({ value: form[name], error: errors[name], onChange: (value: string) => onChange({ [name]: value }) });
  return (
    <Box sx={{ containerType: 'inline-size' }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px', ...(!short && { [WIDE]: { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' } }) }}>
        <Field label="Nom" {...field('nom')} required autoFocus={autoFocus} />
        <Field label="Prénom" {...field('prenom')} />
        <MobileFields mobiles={form.mobiles} errors={errors.mobiles} onChange={(mobiles) => onChange({ mobiles })} sx={{ gridColumn: 'span 2' }} />
        <Field label="Téléphone fixe" type="tel" {...field('tel')} onBlur={formatOnBlur(form.tel, (tel) => onChange({ tel }))} sx={short ? { gridColumn: 'span 2' } : undefined} />
        {!short && (
          <>
            <Field label="Email" type="email" {...field('email')} />
            <Box sx={{ display: 'contents', [WIDE]: { gridColumn: 'span 2', display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) 84px minmax(0, 1fr)', gap: '12px' } }}>
              <Field label="Rue" {...field('rue')} sx={{ gridColumn: 'span 2', [WIDE]: { gridColumn: 'auto' } }} />
              <Field label="Code postal" {...field('codePostal')} inputProps={{ inputMode: 'numeric' }} />
              <Field label="Ville" {...field('ville')} />
            </Box>
          </>
        )}
      </Box>
      {!short && <Field label="Commentaire" {...field('commentaire')} multiline maxRows={6} sx={{ pt: '12px' }} />}
    </Box>
  );
}
