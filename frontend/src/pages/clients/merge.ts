import type { SimilarClient } from '../../api/types';
import { clientName, mobilesOf, phoneText } from '../../lib/animals';
import type { ClientFile } from './visits';

export type Side = 0 | 1;
// What can be taken from the clients. single: one side excludes the other ; otherwise all can be kept.
export type Tile = { key: string; sides: Side[]; text: string; label?: string };
export type Row = { name: 'nom' | 'prenom' | 'mobiles' | 'tel' | 'email' | 'adresse' | 'commentaire' | 'archive'; title: string; single?: boolean; required?: boolean; tiles: Tile[] };
// Keys of the selected tiles of each row, in the order of the choice: the first mobile is the main one
export type Selection = Record<Row['name'], string[]>;

const ACTIVE = 'Active';
const ARCHIVED = 'Archivée';

const addressText = ({ adresse }: ClientFile) => [adresse?.rue, [adresse?.codePostal, adresse?.ville].filter(Boolean).join(' ')].filter(Boolean).join(', ');

// The same value on both sides makes one tile
function tilesOf(values: { text: string; label?: string }[][]): Tile[] {
  const tiles: Tile[] = [];
  values.forEach((list, side) => list.forEach(({ text, label }) => {
    if (!text.trim()) return;
    const known = tiles.find((tile) => tile.key === text.trim());
    if (known) known.sides = [...new Set([...known.sides, side as Side])];
    else tiles.push({ key: text.trim(), sides: [side as Side], text: text.trim(), label });
  }));
  return tiles;
}

export function mergeRows(clients: [ClientFile, ClientFile]): Row[] {
  const row = (name: Row['name'], title: string, read: (client: ClientFile) => string | undefined, options = {}) => ({ name, title, tiles: tilesOf(clients.map((client) => [{ text: read(client) || '' }])), ...options });
  const states = clients.map(({ archive }, side) => ({ key: archive ? ARCHIVED : ACTIVE, sides: [side as Side], text: archive ? ARCHIVED : ACTIVE }));
  const rows: Row[] = [
    // Only when they differ ; active first, chosen by default
    { name: 'archive', title: 'État', single: true, required: true, tiles: states[0].key === states[1].key ? [] : states.sort((a) => (a.key === ACTIVE ? -1 : 1)) },
    row('nom', 'Nom', (c) => c.nom, { single: true, required: true }),
    row('prenom', 'Prénom', (c) => c.prenom, { single: true }),
    { name: 'mobiles', title: 'Mobiles', tiles: tilesOf(clients.map((client) => mobilesOf({ ...client, mobileLabel: client.mobileLabel }).map(({ numero }, i) => ({ text: phoneText(numero), label: i ? client.autresMobiles?.[client.mobile ? i - 1 : i]?.label : client.mobileLabel })))) },
    row('tel', 'Fixe', (c) => phoneText(c.tel)),
    row('email', 'Email', (c) => c.email, { single: true }),
    row('adresse', 'Adresse', addressText, { single: true }),
    row('commentaire', 'Commentaires', (c) => c.commentaire),
  ];
  return rows.filter(({ tiles }) => tiles.length);
}

// At first: everything that can be kept, and the first side when one excludes the other
export const firstSelection = (rows: Row[]): Selection => ({
  nom: [], prenom: [], mobiles: [], tel: [], email: [], adresse: [], commentaire: [], archive: [],
  ...Object.fromEntries(rows.map(({ name, single, tiles }) => [name, (single ? tiles.slice(0, 1) : tiles).map(({ key }) => key)])),
});

export function toggle(selection: Selection, { name, single, required }: Row, key: string): Selection {
  const chosen = selection[name];
  if (chosen.includes(key)) return required ? selection : { ...selection, [name]: chosen.filter((k) => k !== key) };
  return { ...selection, [name]: single ? [key] : [...chosen, key] };
}

// As chosen when the clients differ, otherwise as both are
export const isArchived = (clients: [ClientFile, ClientFile], { archive }: Selection) => (archive.length ? archive[0] === ARCHIVED : Boolean(clients[0].archive));

// Values of the final client. A client has one landline: the other one goes to the comment.
export function mergedClient(clients: [ClientFile, ClientFile], rows: Row[], selection: Selection) {
  const mobiles = selection.mobiles.map((numero) => ({ numero, label: rows.find(({ name }) => name === 'mobiles')?.tiles.find(({ key }) => key === numero)?.label || '' }));
  const comments = rows.find(({ name }) => name === 'commentaire')?.tiles.filter(({ key }) => selection.commentaire.includes(key)).map(({ text }) => text) || [];
  const [tel = '', ...otherLandlines] = selection.tel;
  return {
    nom: selection.nom[0], prenom: selection.prenom[0] || '',
    mobile: mobiles[0]?.numero || '', mobileLabel: mobiles[0]?.label || '', autresMobiles: mobiles.slice(1),
    tel, email: selection.email[0] || '',
    adresse: clients.find((client) => addressText(client) === selection.adresse[0])?.adresse || { rue: '', codePostal: '', ville: '' },
    commentaire: [...comments, ...otherLandlines.map((number) => `Autre fixe : ${number}`)].join('\n'),
    archive: isArchived(clients, selection),
  };
}

// Animals of both clients with a close name, two by two
export function animalPairs(client: ClientFile, other: ClientFile, { similar }: Pick<SimilarClient, 'similar'>) {
  const pairs: [string, string][] = [];
  for (const { _id, own } of similar) {
    const mine = client.animaux.find((a) => a.nom === own && !pairs.some(([id]) => id === a._id));
    if (mine && other.animaux.some((a) => a._id === _id)) pairs.push([mine._id, _id]);
  }
  return pairs;
}

export const finalName = (selection: Selection) => clientName({ nom: selection.nom[0], prenom: selection.prenom[0] });
