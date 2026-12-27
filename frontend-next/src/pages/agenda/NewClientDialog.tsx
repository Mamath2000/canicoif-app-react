import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import { api, emit, errorMessage, newId } from '../../api/client';
import { usePhone } from '../../ui/usePhone';
import AnimalFields from '../clients/AnimalFields';
import ClientFields from '../clients/ClientFields';
import { animalBody, animalErrors, animalForm, clientBody, clientErrors, clientForm } from '../clients/forms';

// New client with a first animal, from an appointment
export default function NewClientDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (animalId: string) => void }) {
  const phone = usePhone();
  // Kept between two attempts: sending again after a failure creates nothing twice
  const [ids] = useState(() => ({ client: newId(), animal: newId() }));
  const [client, setClient] = useState(clientForm);
  const [animal, setAnimal] = useState(animalForm);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const errors = { client: clientErrors(client), animal: animalErrors(animal) };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation(); // the appointment form is around this dialog in the React tree
    setChecked(true);
    if (saving || Object.keys({ ...errors.client, ...errors.animal }).length) return;
    setSaving(true);
    setError('');
    try {
      await api.post('/api/clients', { _id: ids.client, ...clientBody(client) });
      await api.post('/api/animaux', { _id: ids.animal, clientId: ids.client, ...animalBody(animal) });
      emit('changed');
      onCreated(ids.animal);
    } catch (err) {
      setError(errorMessage(err, "Le client n'a pas été créé."));
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={(_, reason) => { if (reason === 'escapeKeyDown') onClose(); }} maxWidth="sm" fullWidth fullScreen={phone}>
      <form onSubmit={save} noValidate style={{ display: 'contents' }}>
        <DialogTitle>Nouveau client</DialogTitle>
        <DialogContent>
          <ClientFields form={client} errors={checked ? errors.client : {}} onChange={(changes) => setClient((c) => ({ ...c, ...changes }))} short autoFocus />
          <Typography variant="h2" sx={{ pt: '20px', pb: '12px' }}>Son animal</Typography>
          <AnimalFields form={animal} errors={checked ? errors.animal : {}} onChange={(changes) => setAnimal((a) => ({ ...a, ...changes }))} short />
          {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Annuler</Button>
          <Button type="submit" variant="contained" color="primary" disabled={saving}>Créer et associer</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
