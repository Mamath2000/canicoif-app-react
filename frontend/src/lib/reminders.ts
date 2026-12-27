import { api, emit } from '../api/client';
import type { Client, ReminderRow, ReminderState, SmsMode } from '../api/types';
import type { IconName } from '../ui/Icon';
import type { Tone } from '../ui/Tag';
import { openDay } from './schedule';
import { addDays, parisDay, parisTime, relativeInstant, shortTime, weekday } from './time';

export const MODES: readonly (readonly [SmsMode, string])[] = [['auto', 'Automatique'], ['demand', 'À la demande'], ['never', 'Jamais']];
export const modeName = (mode: SmsMode) => MODES.find(([key]) => key === mode)?.[1];

// Reminder sent, or that will leave by itself
export const hasReminder = (state?: ReminderState) => state === 'planned' || state === 'sent' || state === 'delivered' || state === 'changed';

// Working days: the pages of the reminders skip the week-ends
export const nextOpenDay = (day: string) => openDay(addDays(day, 1));
export const previousOpenDay = (day: string) => addDays(day, weekday(day) === 1 ? -3 : weekday(day) === 7 ? -2 : -1);

// "à 15:00" today, "hier à 15:00", "19/10/2026 à 15:00"
const when = (instant: string, today: string) => (parisDay(instant) === today ? `à ${shortTime(parisTime(instant))}` : relativeInstant(instant, today));

export function reminderTag({ state, reminder }: Pick<ReminderRow, 'state' | 'reminder'>, sendAt: string, today = parisDay()): { tone: Tone; icon?: IconName; text: string } {
  switch (state) {
    case 'planned': return { tone: 'info', icon: 'clock', text: `Prévu ${when(sendAt, today).replace(/\/\d{4}/, '')}` };
    case 'todo': return { tone: 'warning', text: 'À envoyer' };
    case 'sending': return { tone: 'neutral', text: 'Envoi en cours' };
    case 'sent': return { tone: 'success', icon: 'check', text: `Envoyé ${when(reminder!.at, today)}` };
    case 'delivered': return { tone: 'success', icon: 'check', text: 'Reçu' };
    case 'changed': return { tone: 'warning', icon: 'warning', text: `Envoyé pour ${shortTime(parisTime(reminder!.start))}` };
    case 'failed': return { tone: 'error', icon: 'warning', text: 'Échec' };
    case 'refused': return { tone: 'neutral', text: 'Ne veut pas de SMS' };
    case 'unreachable': return { tone: 'error', icon: 'warning', text: 'Non joignable' };
    default: return { tone: 'neutral', text: 'Passé' };
  }
}

type SendResult = { id: string; ok: boolean; error?: string };

// known: number of messages already sent, as shown to the user. The server refuses the others.
export async function sendReminders(day: string, clients: { client: Pick<Client, '_id' | 'nom'>; known?: number }[]) {
  const { data } = await api.post<{ results: SendResult[] }>('/api/reminders/send', { day, clients: clients.map(({ client, known = 0 }) => ({ id: client._id, known })) });
  emit('changed');
  emit(data.results.every((r) => r.ok) ? 'done' : 'message', sendSummary(data.results, new Map(clients.map(({ client }) => [client._id, client.nom]))));
}

// "2 rappels envoyés. Non envoyé : Dubois (pas de mobile valide)."
export function sendSummary(results: SendResult[], names: Map<string, string>): string {
  const sent = results.filter((r) => r.ok).length;
  const refused = results.filter((r) => !r.ok).map((r) => `${names.get(r.id)} (${r.error})`);
  return [
    sent > 0 && `${sent} ${sent > 1 ? 'rappels envoyés' : 'rappel envoyé'}.`,
    refused.length > 0 && `Non envoyé : ${refused.join(', ')}.`,
  ].filter(Boolean).join(' ');
}
