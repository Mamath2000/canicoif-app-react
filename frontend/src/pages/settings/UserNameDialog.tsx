import { useState } from 'react';
import { api, emit } from '../../api/client';
import { useSession } from '../../app/session';
import Field from '../../ui/Field';
import FormDialog from '../../ui/FormDialog';

export default function UserNameDialog({ user, onClose }: { user: { _id: string; username: string; name: string }; onClose: () => void }) {
  const { user: signedIn } = useSession();
  const [name, setName] = useState(user.name);
  const save = async () => {
    await api.post(`/api/users/${user._id}/name`, { name });
    emit('changed');
    if (user._id === signedIn.id) emit('account');
    onClose();
  };
  return (
    <FormDialog small title={`Nom de ${user.username}`} submit="Enregistrer" failure="Le nom n'a pas été enregistré." onSubmit={save} onClose={onClose}>
      <Field label="Nom affiché" value={name} onChange={setName} autoFocus help="Vide : le nom d'utilisateur est affiché. La connexion ne change pas." inputProps={{ maxLength: 40, autoComplete: 'off' }} />
    </FormDialog>
  );
}
