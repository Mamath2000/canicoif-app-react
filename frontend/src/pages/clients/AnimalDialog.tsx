import { useState } from 'react';
import { api, emit, newId } from '../../api/client';
import type { Animal } from '../../api/types';
import FormDialog from '../../ui/FormDialog';
import AnimalFields from './AnimalFields';
import { animalBody, animalErrors, animalForm } from './forms';

export default function AnimalDialog({ clientId, animal, onClose }: { clientId: string; animal?: Animal; onClose: () => void }) {
  const [id] = useState(() => animal?._id || newId());
  const [form, setForm] = useState(() => animalForm(animal));
  const [checked, setChecked] = useState(false);
  const errors = animalErrors(form);

  const save = async () => {
    if (animal) await api.put(`/api/animaux/${id}`, animalBody(form));
    else await api.post('/api/animaux', { _id: id, clientId, ...animalBody(form) });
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
    </FormDialog>
  );
}
