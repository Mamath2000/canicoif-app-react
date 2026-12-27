import { expect, it } from 'vitest';
import type { Reminder } from '../api/types';
import { nextOpenDay, previousOpenDay, reminderTag, sendSummary } from './reminders';
import { toInstant } from './time';

it('skips the week-ends', () => {
  expect(nextOpenDay('2027-01-08')).toBe('2027-01-11');
  expect(nextOpenDay('2027-01-05')).toBe('2027-01-06');
  expect(['2027-01-11', '2027-01-10', '2027-01-09', '2027-01-06'].map(previousOpenDay)).toEqual(['2027-01-08', '2027-01-08', '2027-01-08', '2027-01-05']);
});

it('describes the state of a reminder', () => {
  const at = (day: string, time: string) => toInstant(day, time).toISOString();
  const reminder: Reminder = { status: 'sent', at: at('2027-01-05', '11:20'), start: at('2027-01-06', '10:45'), count: 1, simulated: false };
  const text = (state: Parameters<typeof reminderTag>[0]['state'], today: string) => reminderTag({ state, reminder }, at('2027-01-05', '15:00'), today).text;
  expect(text('planned', '2027-01-05')).toBe('Prévu à 15:00');
  expect(text('planned', '2027-01-04')).toBe('Prévu demain à 15:00');
  expect(text('planned', '2027-01-02')).toBe('Prévu 05/01 à 15:00');
  expect(text('sent', '2027-01-05')).toBe('Envoyé à 11:20');
  expect(text('sent', '2027-01-06')).toBe('Envoyé hier à 11:20');
  expect(text('changed', '2027-01-05')).toBe('Envoyé pour 10:45');
});

it('sums up a group of messages', () => {
  const names = new Map([['a', 'Dupont'], ['b', 'Leroy'], ['c', 'Petit']]);
  expect(sendSummary([{ id: 'a', ok: true }], names)).toBe('1 rappel envoyé.');
  expect(sendSummary([{ id: 'a', ok: true }, { id: 'b', ok: true }, { id: 'c', ok: false, error: 'Pas de mobile valide' }], names)).toBe('2 rappels envoyés. Non envoyé : Petit (Pas de mobile valide).');
});
