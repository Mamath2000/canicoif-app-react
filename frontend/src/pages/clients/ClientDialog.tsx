import { useState } from 'react';
import { api, emit, newId } from '../../api/client';
import type { Client } from '../../api/types';
import FormDialog from '../../ui/FormDialog';
import ClientFields from './ClientFields';
import { clientBody, clientErrors, clientForm } from './forms';

// New client, or contact details of a client on a phone
export default function ClientDialog({ client, onClose, onSaved }: { client?: Client; onClose: () => void; onSaved: (id: string) => void }) {
  const [id] = useState(() => client?._id || newId());
  const [form, setForm] = useState(() => clientForm(client));
  const [checked, setChecked] = useState(false);
  const errors = clientErrors(form);

  const save = async () => {
    if (client) await api.put(`/api/clients/${id}`, clientBody(form));
    else await api.post('/api/clients', { _id: id, ...clientBody(form) });
    emit('changed');
    onSaved(id);
  };
  const submit = () => {
    setChecked(true);
    return Object.keys(errors).length ? false : save();
  };

  return (
    <FormDialog title={client ? 'Modifier le client' : 'Nouveau client'} submit={client ? 'Enregistrer' : 'Créer'} failure="Le client n'a pas été enregistré." onSubmit={submit} onClose={onClose}>
      <ClientFields form={form} errors={checked ? errors : {}} onChange={(changes) => setForm((f) => ({ ...f, ...changes }))} autoFocus={!client} />
    </FormDialog>
  );
}
