import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { api, emit, errorMessage } from '../../api/client';
import type { Client } from '../../api/types';
import Card from '../../ui/Card';
import LeaveGuard from '../../ui/LeaveGuard';
import ClientFields from './ClientFields';
import { clientBody, clientErrors, clientForm, sameField, type ClientForm } from './forms';

// Contact details, always editable on a computer. The buttons appear with the first change. children: below the form.
export default function ContactCard({ client, children }: { client: Client; children?: ReactNode }) {
  // Only what was typed: the rest follows the server
  const [changes, setChanges] = useState<Partial<ClientForm>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const saved = clientForm(client);
  const form = { ...saved, ...changes };
  const dirty = (Object.keys(changes) as (keyof ClientForm)[]).some((key) => !sameField(form[key], saved[key]));
  const errors = dirty ? clientErrors(form) : {};
  // Back to what is stored: later changes made on another device show up
  if (!dirty && Object.keys(changes).length) setChanges({});

  const dirtyRef = useRef(false);
  useEffect(() => { dirtyRef.current = dirty; }, [dirty]);
  const isDirty = useCallback(() => dirtyRef.current, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (saving || !dirty || Object.keys(errors).length) return;
    setSaving(true);
    setError('');
    try {
      const { data } = await api.put<Client>(`/api/clients/${client._id}`, clientBody(form));
      // As the server stored it (numbers, empty lines), except what was typed meanwhile
      const stored = clientForm(data);
      setChanges((c) => ({ ...stored, ...Object.fromEntries(Object.entries(c).filter(([key, value]) => value !== changes[key as keyof ClientForm])) }));
      emit('changed');
    } catch (err) {
      setError(errorMessage(err, "Le client n'a pas été enregistré."));
    }
    setSaving(false);
  };

  return (
    <Card title="Coordonnées">
      <Box component="form" onSubmit={save} noValidate aria-label="Coordonnées">
        <ClientFields form={form} errors={errors} onChange={(typed) => setChanges((c) => ({ ...c, ...typed }))} />
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
        {dirty && (
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', pt: '14px' }}>
            <Button onClick={() => { setChanges({}); setError(''); }}>Annuler</Button>
            <Button type="submit" variant="contained" color="primary" disabled={saving}>Enregistrer</Button>
          </Box>
        )}
      </Box>
      {children}
      <LeaveGuard isDirty={isDirty} onLeave={() => { dirtyRef.current = false; setChanges({}); }} />
    </Card>
  );
}
