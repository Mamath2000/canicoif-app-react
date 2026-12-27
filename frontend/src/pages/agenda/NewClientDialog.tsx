import { useState } from 'react';
import Typography from '@mui/material/Typography';
import { api, emit, newId } from '../../api/client';
import FormDialog from '../../ui/FormDialog';
import AnimalFields from '../clients/AnimalFields';
import ClientFields from '../clients/ClientFields';
import { animalBody, animalErrors, animalForm, clientBody, clientErrors, clientForm } from '../clients/forms';

// New client with a first animal, from an appointment
export default function NewClientDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (animalId: string) => void }) {
  // Kept between two attempts: sending again after a failure creates nothing twice
  const [ids] = useState(() => ({ client: newId(), animal: newId() }));
  const [client, setClient] = useState(clientForm);
  const [animal, setAnimal] = useState(animalForm);
  const [checked, setChecked] = useState(false);
  const errors = { client: clientErrors(client), animal: animalErrors(animal) };

  const save = async () => {
    await api.post('/api/clients', { _id: ids.client, ...clientBody(client) });
    await api.post('/api/animaux', { _id: ids.animal, clientId: ids.client, ...animalBody(animal) });
    emit('changed');
    onCreated(ids.animal);
  };
  const submit = () => {
    setChecked(true);
    return Object.keys({ ...errors.client, ...errors.animal }).length ? false : save();
  };

  return (
    <FormDialog title="Nouveau client" submit="Créer et associer" failure="Le client n'a pas été créé." onSubmit={submit} onClose={onClose}>
      <ClientFields form={client} errors={checked ? errors.client : {}} onChange={(changes) => setClient((c) => ({ ...c, ...changes }))} short autoFocus />
      <Typography variant="h2" sx={{ pt: '20px', pb: '12px' }}>Son animal</Typography>
      <AnimalFields form={animal} errors={checked ? errors.animal : {}} onChange={(changes) => setAnimal((a) => ({ ...a, ...changes }))} short />
    </FormDialog>
  );
}
