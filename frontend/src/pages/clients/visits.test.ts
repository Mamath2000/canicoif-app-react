import { expect, test } from 'vitest';
import type { AnimalFile } from './visits';
import { sortAnimals, visitsOf, visitSummary } from './visits';

const now = new Date('2027-01-05T12:00:00Z');
const animal = (nom: string, starts: string[], decede = false) => ({ _id: nom, nom, espece: 'chien', clientId: 'c', decede, appointments: starts.map((start) => ({ _id: start, start, end: start })) }) as AnimalFile;

test('visits of all the animals, latest first, upcoming ones marked', () => {
  const visits = visitsOf([animal('Rex', ['2026-10-20T08:00:00.000Z', '2027-01-05T13:30:00.000Z']), animal('Mina', ['2026-12-01T08:00:00.000Z'])], now);
  expect(visits.map((v) => [v.animalName, v.upcoming])).toEqual([['Rex', true], ['Mina', false], ['Rex', false]]);
});

test('summary of an animal: next appointment, otherwise last visit', () => {
  expect(visitSummary(animal('Rex', ['2099-02-02T09:00:00.000Z', '2099-01-05T13:30:00.000Z', '2020-01-01T09:00:00.000Z']), now)).toBe('Prochain rendez-vous : 05/01/2099 à 14:30');
  expect(visitSummary(animal('Rex', ['2020-01-01T09:00:00.000Z', '2020-06-02T09:00:00.000Z']), now)).toBe('Dernière visite : 02/06/2020');
  expect(visitSummary(animal('Rex', []), now)).toBe('Aucun rendez-vous');
});

test('deceased animals last', () => {
  expect(sortAnimals([animal('Bob', [], true), animal('Zoé', []), animal('Élan', [])]).map((a) => a.nom)).toEqual(['Élan', 'Zoé', 'Bob']);
});
