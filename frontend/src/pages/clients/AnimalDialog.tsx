import { useState } from 'react';
import { useNavigate } from 'react-router';
import Button from '@mui/material/Button';
import { api, emit, newId } from '../../api/client';
import type { Animal, Client } from '../../api/types';
import FormDialog from '../../ui/FormDialog';
import AnimalFields from './AnimalFields';
import { animalBody, animalErrors, animalForm } from './forms';
import { reactivate, useSimilar } from './similar';
import SimilarDialog from './SimilarDialog';

export default function AnimalDialog({ client, animal, onClose }: { client: Client; animal?: Animal; onClose: () => void }) {
  const [id] = useState(() => animal?._id || newId());
  const [form, setForm] = useState(() => animalForm(animal));
  const [checked, setChecked] = useState(false);
  const errors = animalErrors(form);
  const navigate = useNavigate();
  const { question, ask } = useSimilar();

  const save = async () => {
    if (animal) await api.put(`/api/animaux/${id}`, animalBody(form));
    else {
      const choice = await ask({ nom: client.nom, animal: form.nom, client: client._id, exclude: [id] });
      if (choice === 'back') return;
      if (choice !== 'create') {
        await reactivate(choice.client);
        onClose();
        navigate(`/clients/${choice.client._id}`);
        return;
      }
      await api.post('/api/animaux', { _id: id, clientId: client._id, ...animalBody(form) });
    }
    emit('changed');
    onClose();
  };
  const submit = () => {
    setChecked(true);
    return Object.keys(errors).length ? false : save();
  };

  return (
    <FormDialog title={animal ? `Modifier ${animal.nom}` : 'Nouvel animal'} submit={animal ? 'Enregistrer' : 'Ajouter'} failure="L'animal n'a pas été enregistré." onSubmit={submit} onClose={onClose}>
      <AnimalFields form={form} errors={checked ? errors : {}} onChange={(changes) => setForm((f) => ({ ...f, ...changes }))} autoFocus={!animal} />
      <SimilarDialog question={question} create="Ajouter quand même" actions={(similar, answer) => similar._id !== client._id && (
        <Button onClick={() => answer({ client: similar })}>{similar.archive ? 'Réactiver et ouvrir cette fiche' : 'Ouvrir cette fiche'}</Button>
      )} />
    </FormDialog>
  );
}
