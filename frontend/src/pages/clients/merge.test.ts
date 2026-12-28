import { expect, test } from 'vitest';
import { animalPairs, firstSelection, mergedClient, mergeRows, toggle } from './merge';
import type { ClientFile } from './visits';

const animal = (_id: string, nom: string) => ({ _id, nom, espece: 'chien', clientId: 'x', appointments: [] });
const one: ClientFile = { _id: '1', nom: 'Hautbois', mobile: '+33639980001', mobileLabel: 'Mme', tel: '0536490001', email: 'a@exemple.fr', commentaire: 'Matin', animaux: [animal('a', 'Rio'), animal('b', 'Rio')] };
const two: ClientFile = { _id: '2', nom: 'Hautebois', prenom: 'Léa', mobile: '0639980001', autresMobiles: [{ numero: '+33639980002' }], tel: '0536490002', email: 'b@exemple.fr', adresse: { ville: 'Vouillé' }, commentaire: 'Soir', archive: true, animaux: [animal('c', 'Rio')] };
const clients: [ClientFile, ClientFile] = [one, two];
const rows = mergeRows(clients);
const row = (name: string) => rows.find((r) => r.name === name)!;

test('au départ : tout ce qui peut être gardé, le même numéro une seule fois', () => {
  expect(row('mobiles').tiles.map(({ key, sides }) => [key, sides])).toEqual([['06 39 98 00 01', [0, 1]], ['06 39 98 00 02', [1]]]);
  expect(mergedClient(clients, rows, firstSelection(rows))).toMatchObject({
    nom: 'Hautbois', prenom: 'Léa', mobile: '06 39 98 00 01', mobileLabel: 'Mme', autresMobiles: [{ numero: '06 39 98 00 02' }],
    tel: '05 36 49 00 01', email: 'a@exemple.fr', adresse: { ville: 'Vouillé' }, commentaire: 'Matin\nSoir\nAutre fixe : 05 36 49 00 02', archive: false,
  });
});

test('un choix en exclut un autre, ou se laisse vide ; le nom et l’état restent', () => {
  let selection = toggle(firstSelection(rows), row('email'), 'b@exemple.fr');
  expect(selection.email).toEqual(['b@exemple.fr']);
  selection = toggle(selection, row('email'), 'b@exemple.fr');
  selection = toggle(selection, row('nom'), 'Hautbois');
  selection = toggle(selection, row('archive'), 'Archivée');
  selection = toggle(toggle(selection, row('mobiles'), '06 39 98 00 01'), row('mobiles'), '06 39 98 00 01');
  expect(mergedClient(clients, rows, selection)).toMatchObject({ nom: 'Hautbois', email: '', archive: true, mobile: '06 39 98 00 02' });
});

test('animaux proches : chacun dans une seule paire', () => {
  const near = (_id: string) => ({ _id, nom: 'Rio', own: 'Rio' });
  expect(animalPairs(one, two, { similar: [near('c'), near('parti')] })).toEqual([['a', 'c']]);
});
