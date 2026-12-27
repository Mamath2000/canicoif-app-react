import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { useSession } from '../../app/session';
import Card from '../../ui/Card';
import Field from '../../ui/Field';
import Segmented from '../../ui/Segmented';
import SettingRow from './SettingRow';
import { useSaveSettings } from './useSaveSettings';

export default function SecuritySection() {
  const { settings } = useSession();
  const { save, saving, error } = useSaveSettings();
  const [days, setDays] = useState(String(settings.trustedDeviceDays));
  return (
    <Card title="Sécurité">
      <SettingRow title="Double authentification" text="Obligatoire : plus personne ne peut la désactiver, et un nouveau compte l'active à sa première connexion. Possible quand tous les comptes l'ont activée.">
        <Segmented
          label="Double authentification" disabled={saving}
          value={settings.require2fa ? 'required' : 'optional'}
          options={[['optional', 'Facultative'], ['required', 'Obligatoire']]}
          onChange={(value) => save({ require2fa: value === 'required' })}
        />
      </SettingRow>
      <SettingRow title="Confiance d'un appareil" text="Durée sans ressaisir le code, de 1 à 90 jours. S'applique aussi aux appareils déjà enregistrés.">
        <Box component="form" onSubmit={(e) => { e.preventDefault(); void save({ trustedDeviceDays: Number(days) }); }} sx={{ display: 'flex', alignItems: 'flex-end', gap: 1 }}>
          <Field label="Jours" type="number" value={days} onChange={setDays} required inputProps={{ min: 1, max: 90 }} sx={{ width: 110 }} />
          <Button type="submit" disabled={saving || days === String(settings.trustedDeviceDays)}>Enregistrer</Button>
        </Box>
      </SettingRow>
      {error && <Alert severity="error">{error}</Alert>}
    </Card>
  );
}
