import { useRef, useState } from 'react';
import { api, emit, errorMessage } from '../../api/client';
import type { Client, SimilarClient } from '../../api/types';
import { useFetch } from '../../api/useFetch';
import type { ClientForm } from './forms';

// "même téléphone, Jelly / Gelly"
export const similarReason = ({ samePhone, similar }: Pick<SimilarClient, 'samePhone' | 'similar'>) =>
  [samePhone && 'même téléphone', ...similar.map(({ own, nom }) => (own === nom ? `même animal : ${nom}` : `${own} / ${nom}`))].filter(Boolean).join(', ');

// Possible duplicates of a client, and the clients confirmed not to be duplicates. setDistinct: puts one in the other list.
export function useDuplicates(clientId: string) {
  const { data, reload } = useFetch<{ clients: SimilarClient[]; distinct: Pick<Client, '_id' | 'nom' | 'prenom'>[] }>(`/api/clients/${clientId}/similar`);
  const setDistinct = async (other: string, isDistinct: boolean) => {
    const url = `/api/clients/${clientId}/distinct/${other}`;
    try {
      await (isDistinct ? api.put(url) : api.delete(url));
      reload();
    } catch (err) {
      emit('message', errorMessage(err, "Le choix n'a pas été enregistré."));
    }
  };
  return { clients: data?.clients || [], distinct: data?.distinct || [], setDistinct };
}
export type Duplicates = ReturnType<typeof useDuplicates>;

type Described = { nom: string; animal?: string; client?: string; exclude: string[]; numbers?: string[] };
export const numbersOf = ({ mobiles, tel }: ClientForm) => [...mobiles.map(({ numero }) => numero), tel].filter((number) => number.trim());

// 'create': nothing similar, or the user wants a new record anyway ; 'back': to the form ; otherwise the existing record to use
export type Choice = 'create' | 'back' | { client: SimilarClient; animalId?: string };
export type Question = { clients: SimilarClient[]; answer: (choice: Choice) => void };

// Asks what to do when a record about to be created looks like existing ones. question: to show in a SimilarDialog.
export function useSimilar() {
  const [question, setQuestion] = useState<Question>();
  // Accepted once: not asked again for the same input, when a failed creation is sent again
  const accepted = useRef('');

  const ask = async ({ nom, animal = '', client = '', exclude, numbers = [] }: Described): Promise<Choice> => {
    const params = new URLSearchParams({ nom: nom.trim(), animal: animal.trim(), client });
    numbers.forEach((number) => params.append('tel', number));
    const input = params.toString();
    if (accepted.current === input) return 'create';
    exclude.forEach((id) => params.append('exclude', id));
    const { data } = await api.get<{ clients: SimilarClient[] }>(`/api/search/similar?${params}`);
    if (!data.clients.length) return 'create';
    const choice = await new Promise<Choice>((answer) => setQuestion({ clients: data.clients, answer }));
    setQuestion(undefined);
    if (choice === 'create') accepted.current = input;
    return choice;
  };
  return { question, ask };
}

// The existing record is used again: no longer archived
export async function reactivate(client: SimilarClient) {
  if (!client.archive) return;
  await api.put(`/api/clients/${client._id}`, { archive: false });
  emit('changed');
}
