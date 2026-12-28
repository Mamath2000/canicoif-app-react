import type { Animal, AnimalWithClient, Client } from '../api/types';
import type { Tone } from '../ui/Tag';
import { parisDay } from './time';

export const SPECIES = [['chien', 'Chien'], ['chat', 'Chat'], ['nac', 'NAC'], ['autre', 'Autre']] as const;
export const SIZES = ['Nain', 'Moyen', 'Grand'];
export const BEHAVIOURS = ['RAS', 'Agressif', 'Gueulard', 'Peureux'];

export const behaviourTone = (behaviour?: string): Tone => {
  if (behaviour === 'Agressif') return 'error';
  return behaviour === 'Gueulard' || behaviour === 'Peureux' ? 'warning' : 'neutral';
};
// RAS: nothing to report
export const isNotable = (behaviour?: string) => Boolean(behaviour) && behaviour !== 'RAS';

// "6 ans", "8 mois"
export function ageText(birth?: string | null, today = parisDay()): string {
  if (!birth) return '';
  const [y, m, d] = birth.slice(0, 10).split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  const months = (ty - y) * 12 + tm - m - (td < d ? 1 : 0);
  if (months < 0) return '';
  if (months < 24) return `${months} mois`;
  return `${Math.floor(months / 12)} ans`;
}

// "Labrador, moyen, chocolat": breed, or species when it is unknown
export function describeAnimal({ espece, race, taille, couleur }: Partial<Animal>, extra: string[] = []): string {
  const species = SPECIES.find(([key]) => key === espece)?.[1];
  const parts = espece === 'chien' || !species ? [race || species] : [race, species.toLowerCase()];
  return [...parts, taille?.toLowerCase(), couleur, ...extra].filter(Boolean).join(', ');
}

export const clientName = ({ nom, prenom }: Pick<Client, 'nom' | 'prenom'>) => [prenom, nom].filter(Boolean).join(' ');
export const animalLabel = ({ nom, client }: AnimalWithClient) => [nom, client?.nom].filter(Boolean).join(' · ');

// Title stored with the appointment, in the form that version 2 displays
export const defaultTitle = ({ nom, race, client }: AnimalWithClient) => `${nom}${client?.nom ? ` (${client.nom})` : ''}${race ? ` - ${race}` : ''}`;
// A title typed by hand is shown as it is; the default one gives way to "Rex · Dupont"
export const isDefaultTitle = (title: string | undefined, animal: AnimalWithClient) => !title || title === animal.nom || title.startsWith(`${animal.nom} (`) || title.startsWith(`${animal.nom} - `);
export function appointmentLabel(title: string | undefined, animal?: AnimalWithClient | null): string {
  if (animal && isDefaultTitle(title, animal)) return animalLabel(animal);
  return title || 'Sans titre';
}

// "06 39 98 01 24", from 0639980124 or +33639980124
export function phoneText(phone?: string): string {
  if (!phone) return '';
  const national = phone.replace(/[\s.\-()/]/g, '').replace(/^(\+33|0033)0?/, '0');
  return /^0\d{9}$/.test(national) ? national.replace(/(\d{2})(?=\d)/g, '$1 ') : phone;
}
// Number that can receive an SMS
export const isMobile = (phone?: string) => /^0[67]\d{8}$/.test(phoneText(phone).replace(/ /g, ''));
// Mobiles of a client with their label, main one first: "Mme", or "Mobile 2" when it has none
export function mobilesOf({ mobile, mobileLabel, autresMobiles = [] }: Pick<Client, 'mobile' | 'mobileLabel' | 'autresMobiles'>) {
  const all = [...(mobile ? [{ label: mobileLabel, numero: mobile }] : []), ...autresMobiles];
  return all.map(({ label, numero }, i) => ({ label: label || (all.length > 1 ? `Mobile ${i + 1}` : ''), numero }));
}
// "Mme : 06 39 98 01 24", or the number alone
export const labelledPhone = ({ label, numero }: { label: string; numero: string }) => [label, phoneText(numero)].filter(Boolean).join(' : ');
export const phoneLink = (phone: string) => phone.replace(/[^\d+]/g, '');

// "48 €", "52,50 €"
const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', trailingZeroDisplay: 'stripIfInteger' });
export const priceText = (price?: number | null) => (price === null || price === undefined ? '' : euros.format(price));

// Price typed by the user: null if empty, undefined if it is not a price
export function parsePrice(text: string): number | null | undefined {
  const clean = text.trim().replace(/[\s€]/g, '').replace(',', '.');
  if (!clean) return null;
  const price = Number(clean);
  return Number.isFinite(price) && price >= 0 ? price : undefined;
}
export const priceInput = (price?: number | null) => (price ? String(price).replace('.', ',') : '');
