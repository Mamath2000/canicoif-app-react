import { useState } from 'react';
import { api, emit, errorMessage } from '../../api/client';
import type { Settings } from '../../api/types';

// Saves some settings; the others are left as they are
export function useSaveSettings() {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const save = async (changes: Partial<Settings>) => {
    setSaving(true);
    setError('');
    try {
      await api.post('/api/settings', changes);
      emit('changed');
      return true;
    } catch (err) {
      setError(errorMessage(err, "Les paramètres n'ont pas été enregistrés."));
      return false;
    } finally {
      setSaving(false);
    }
  };
  return { save, saving, error };
}
