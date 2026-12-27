import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { useSession } from '../../app/session';
import Card from '../../ui/Card';
import Field from '../../ui/Field';
import SettingRow from './SettingRow';
import { useSaveSettings } from './useSaveSettings';

export default function SalonSection() {
  const { settings } = useSession();
  const { save, saving, error } = useSaveSettings();
  const [name, setName] = useState(settings.salonName);
  const [phone, setPhone] = useState(settings.salonPhone);
  const changes = { salonName: name.trim(), salonPhone: phone.trim() };
  const unchanged = changes.salonName === settings.salonName && changes.salonPhone === settings.salonPhone;
  return (
    <Card title="Salon et horaires">
      <Box component="form" onSubmit={(e: FormEvent) => { e.preventDefault(); void save(changes); }}>
        <SettingRow title="Coordonnées du salon" text="Nom et téléphone, repris dans les messages aux clients.">
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <Field label="Nom" value={name} onChange={setName} required inputProps={{ maxLength: 40 }} />
            <Field label="Téléphone" type="tel" value={phone} onChange={setPhone} inputProps={{ maxLength: 20 }} />
          </Box>
        </SettingRow>
        <SettingRow title="Horaires de l'agenda" text="Fixes dans cette version.">Lundi au vendredi, 8:00 à 19:00</SettingRow>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}><Button type="submit" variant="contained" color="primary" disabled={saving || unchanged || !changes.salonName}>Enregistrer</Button></Box>
      </Box>
    </Card>
  );
}
