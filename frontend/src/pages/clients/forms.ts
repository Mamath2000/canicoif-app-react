import type { Animal, Client } from '../../api/types';
import { parsePrice, phoneText, priceInput } from '../../lib/animals';

// Fields side by side, as many as fit
export const FIELD_GRID = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(150px, 100%), 1fr))', gap: '12px' };

// Fields of the client form, all as text
export const clientForm = (client?: Partial<Client>) => ({
  nom: client?.nom || '',
  prenom: client?.prenom || '',
  // Main one first ; always at least one line to fill in
  mobiles: [{ label: client?.mobileLabel || '', numero: phoneText(client?.mobile) }, ...(client?.autresMobiles || []).map(({ label, numero }) => ({ label: label || '', numero: phoneText(numero) }))],
  tel: phoneText(client?.tel),
  email: client?.email || '',
  rue: client?.adresse?.rue || '',
  codePostal: client?.adresse?.codePostal || '',
  ville: client?.adresse?.ville || '',
  commentaire: client?.commentaire || '',
});
export type ClientForm = ReturnType<typeof clientForm>;
export type ClientErrors = Partial<Record<Exclude<keyof ClientForm, 'mobiles'>, string>> & { mobiles?: (string | undefined)[] };
export const MAX_MOBILES = 6;
export const sameField = (a: ClientForm[keyof ClientForm], b: ClientForm[keyof ClientForm]) => JSON.stringify(a) === JSON.stringify(b);

// Lines without a number are left out: the first number is the main one
export function clientBody({ rue, codePostal, ville, mobiles, ...fields }: ClientForm) {
  const [main, ...autresMobiles] = mobiles.filter(({ numero }) => numero.trim());
  return { ...fields, mobile: main?.numero || '', mobileLabel: main?.label || '', autresMobiles, nom: fields.nom.trim(), prenom: fields.prenom.trim(), adresse: { rue, codePostal, ville } };
}

// Shows a number as "06 39 98 01 24" when its field is left
export const formatOnBlur = (value: string, onChange: (value: string) => void) => () => { if (phoneText(value) !== value) onChange(phoneText(value)); };

// Typed with or without separators: the server stores the digits only
const isPhone = (value: string) => !value || /^\+?\d{6,15}$/.test(value.replace(/[\s.\-()/]/g, ''));
export const clientErrors = ({ nom, mobiles, tel, email }: ClientForm): ClientErrors => ({
  ...(!nom.trim() && { nom: 'Nom obligatoire' }),
  ...(mobiles.some(({ numero }) => !isPhone(numero)) && { mobiles: mobiles.map(({ numero }) => (isPhone(numero) ? undefined : 'Numéro invalide')) }),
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
