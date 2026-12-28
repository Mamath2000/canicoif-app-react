import { useState } from 'react';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { api, emit, newId } from '../../api/client';
import FormDialog from '../../ui/FormDialog';
import AnimalFields from '../clients/AnimalFields';
import ClientFields from '../clients/ClientFields';
import { animalBody, animalErrors, animalForm, clientBody, clientErrors, clientForm } from '../clients/forms';
import { numbersOf, reactivate, useSimilar } from '../clients/similar';
import SimilarDialog from '../clients/SimilarDialog';

// New client with a first animal, from an appointment
export default function NewClientDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (animalId: string) => void }) {
  // Kept between two attempts: sending again after a failure creates nothing twice
  const [ids] = useState(() => ({ client: newId(), animal: newId() }));
  const [client, setClient] = useState(clientForm);
  const [animal, setAnimal] = useState(animalForm);
  const [checked, setChecked] = useState(false);
  const errors = { client: clientErrors(client), animal: animalErrors(animal) };

  const { question, ask } = useSimilar();

  const save = async () => {
    const choice = await ask({ nom: client.nom, animal: animal.nom, numbers: numbersOf(client), exclude: [ids.client, ids.animal] });
    if (choice === 'back') return;
    const existing = choice === 'create' ? undefined : choice;
    if (existing) await reactivate(existing.client);
    else await api.post('/api/clients', { _id: ids.client, ...clientBody(client) });
    if (!existing?.animalId) await api.post('/api/animaux', { _id: ids.animal, clientId: existing?.client._id || ids.client, ...animalBody(animal) });
    emit('changed');
    onCreated(existing?.animalId || ids.animal);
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
      <SimilarDialog question={question} create="Créer quand même" actions={(similar, answer) => (
        <>
          {similar.similar.filter(({ decede }) => !decede).map(({ _id, nom }) => <Button key={_id} variant="contained" color="primary" onClick={() => answer({ client: similar, animalId: _id })}>Utiliser {nom}</Button>)}
          <Button onClick={() => answer({ client: similar })}>Ajouter {animal.nom.trim()} à cette fiche</Button>
        </>
      )} />
    </FormDialog>
  );
}
