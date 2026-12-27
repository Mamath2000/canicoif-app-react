import type { Animal, Client } from '../../api/types';
import { parsePrice, phoneText, priceInput } from '../../lib/animals';

// Fields side by side, as many as fit
export const FIELD_GRID = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(150px, 100%), 1fr))', gap: '12px' };

// Fields of the client form, all as text
export const clientForm = (client?: Partial<Client>) => ({
  nom: client?.nom || '',
  prenom: client?.prenom || '',
  mobile: phoneText(client?.mobile),
  tel: phoneText(client?.tel),
  email: client?.email || '',
  rue: client?.adresse?.rue || '',
  codePostal: client?.adresse?.codePostal || '',
  ville: client?.adresse?.ville || '',
  commentaire: client?.commentaire || '',
});
export type ClientForm = ReturnType<typeof clientForm>;

export const clientBody = ({ rue, codePostal, ville, ...fields }: ClientForm) => ({ ...fields, nom: fields.nom.trim(), prenom: fields.prenom.trim(), adresse: { rue, codePostal, ville } });

// Typed with or without separators: the server stores the digits only
const isPhone = (value: string) => !value || /^\+?\d{6,15}$/.test(value.replace(/[\s.\-()/]/g, ''));
export const clientErrors = ({ nom, mobile, tel, email }: ClientForm): Partial<Record<keyof ClientForm, string>> => ({
  ...(!nom.trim() && { nom: 'Nom obligatoire' }),
  ...(!isPhone(mobile) && { mobile: 'Numéro invalide' }),
  ...(!isPhone(tel) && { tel: 'Numéro invalide' }),
  ...(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && { email: 'Email invalide' }),
});

export const animalForm = (animal?: Partial<Animal>) => ({
  nom: animal?.nom || '',
  espece: animal?.espece || 'chien',
  race: animal?.race || '',
  taille: animal?.taille || '',
  couleur: animal?.couleur || '',
  comportement: animal?.comportement || '',
  dateNaissance: animal?.dateNaissance?.slice(0, 10) || '',
  activiteDefault: animal?.activiteDefault || '',
  price: priceInput(animal?.tarif),
  decede: Boolean(animal?.decede),
});
export type AnimalForm = ReturnType<typeof animalForm>;

export const animalBody = ({ price, dateNaissance, ...fields }: AnimalForm) => ({ ...fields, nom: fields.nom.trim(), dateNaissance: dateNaissance || null, tarif: parsePrice(price) ?? null });
export const animalErrors = ({ nom, price }: AnimalForm): Partial<Record<keyof AnimalForm, string>> => ({
  ...(!nom.trim() && { nom: 'Nom obligatoire' }),
  ...(parsePrice(price) === undefined && { price: 'Montant invalide' }),
});
