import { describe, expect, it } from 'vitest';
import type { Appointment } from '../api/types';
import { summaryRows, summaryTotal, summaryTsv } from './daySummary';

const at = (_id: string, start: string, extra: Partial<Appointment>): Appointment => ({ _id, start, end: start, ...extra });
const animal = { _id: 'a', clientId: 'c', nom: 'Rex', espece: 'chien', client: { _id: 'c', nom: 'Dupont', prenom: 'Anne' } };

describe('day summary', () => {
  const rows = summaryRows([
    at('3', '2026-12-22T14:00:00Z', { title: 'Vente shampoing', tarif: 12.2 }),
    at('1', '2026-12-22T08:00:00Z', { animalId: 'a', animal, comment: 'Bain\n\ttonte', tarif: 48.5 }),
    at('2', '2026-12-22T11:00:00Z', { title: 'Pause' }),
    at('4', '2026-12-23T08:00:00Z', { animalId: 'a', animal }),
    at('5', '2026-12-22T15:00:00Z', { animalId: 'a', animal, comment: '=1+1' }),
  ], '2026-12-22');

  it('lists the animals and the charged free appointments of the day, in order', () => {
    expect(rows.map((r) => r.id)).toEqual(['1', '3', '5']);
    expect(rows[0]).toMatchObject({ time: '09:00', client: 'Anne Dupont', animal: 'Rex', price: 48.5 });
    expect(summaryTotal(rows)).toBe(60.7);
  });

  it('copies one line per row, in tab separated columns', () => {
    expect(summaryTsv(rows).split('\n')).toEqual([
      'Date\tClient\tAnimal\tPrestation\tTarif (€)',
      '22/12/2026\tAnne Dupont\tRex\tBain tonte\t48,5',
      '22/12/2026\t\tVente shampoing\t\t12,2',
      "22/12/2026\tAnne Dupont\tRex\t'=1+1\t",
    ]);
  });
});
