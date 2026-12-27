import type { Client } from '../../api/types';
import { clientName, phoneText } from '../../lib/animals';
import { capitalize, shortDate } from '../../lib/time';

export type Totals = { count: number; revenue: number; average: number | null; withoutPrice: number; newClients: number };
type Sum = { count: number; revenue: number };
export type Bucket = { key: number; current: Sum; previous: Sum; from?: number; to?: number };
export type Grouping = 'months' | 'weeks' | 'days';
export type Report = {
  until?: string;
  current: Totals;
  previous: Totals;
  activity: Partial<Record<Grouping, Bucket[]>>;
  breakdown: { label: string; count: number }[];
  // [Monday…Friday][8:00…18:00], in percent ; null: never worked
  agendaUse: (number | null)[][];
  firstAppointment?: string;
};
export type Lapsed = { client: Pick<Client, '_id' | 'nom' | 'prenom' | 'mobile' | 'tel'>; animal: string; lastVisit: string; rhythm: number; delay: number };

export const DAYS = ['Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.'];
export const HOURS = Array.from({ length: 11 }, (_, i) => `${i + 8} h`);

const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const percent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });
export const countText = (value: number) => number.format(value);
export const eurosText = (value: number) => euros.format(value);
export const centsText = (value: number | null) => (value === null ? '–' : cents.format(value));

// Change since the year before, or null when it cannot be computed
export const changeOf = (current: number | null, previous: number | null) => (current === null || !previous ? null : current / previous - 1);
export const changeText = (change: number) => percent.format(change).replace('-', '−');

const monthFormat = new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' });
export function bucketName({ key, from, to }: Bucket, grouping: Grouping): string {
  if (grouping === 'weeks') return `S${key}`;
  if (grouping === 'days') return from === to ? String(from) : `${from}–${to}`;
  return capitalize(monthFormat.format(Date.UTC(2026, key - 1, 1)));
}

export const weeksText = (days: number) => {
  const weeks = Math.max(1, Math.round(days / 7));
  return `${weeks} ${weeks > 1 ? 'semaines' : 'semaine'}`;
};

// Shares in whole percents
export const shareOf = (count: number, total: number) => (total ? Math.round((count / total) * 100) : 0);

type Cell = string | number | null | undefined;
// French spreadsheets: semicolons and decimal commas. A text that a spreadsheet would run as a formula is made harmless.
function csvCell(value: Cell): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(Math.round(value * 100) / 100).replace('.', ',');
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// Everything the page shows, one block after the other
export function toCsv(report: Report, lapsed: Lapsed[], names: { current: string; previous: string }): string {
  const { current, previous, activity, breakdown, agendaUse, until } = report;
  const total = breakdown.reduce((sum, row) => sum + row.count, 0);
  const rows: Cell[][] = [
    ['Chiffres clés', names.current, names.previous],
    ...(until ? [['Arrêtés au', shortDate(until), shortDate(until).replace(/\d{4}$/, (year) => String(Number(year) - 1))]] : []),
    ['Rendez-vous', current.count, previous.count],
    ["Chiffre d'affaires (tarifs saisis)", current.revenue, previous.revenue],
    ['Panier moyen', current.average, previous.average],
    ['Rendez-vous sans tarif', current.withoutPrice, previous.withoutPrice],
    ['Nouveaux clients', current.newClients, previous.newClients],
  ];
  const titles: Record<Grouping, string> = { months: 'Mois', weeks: 'Semaine', days: 'Jours' };
  for (const grouping of ['months', 'weeks', 'days'] as const) {
    const buckets = activity[grouping];
    if (!buckets) continue;
    rows.push([], [titles[grouping], `Rendez-vous ${names.current}`, `Rendez-vous ${names.previous}`, `Chiffre d'affaires ${names.current}`, `Chiffre d'affaires ${names.previous}`]);
    // "1 au 7" and not "1-7", which a spreadsheet would turn into a date
    for (const b of buckets) rows.push([bucketName(b, grouping).replace('–', ' au '), b.current.count, b.previous.count, b.current.revenue, b.previous.revenue]);
  }
  rows.push([], ['Taille et espèce', 'Rendez-vous', 'Part (%)'], ...breakdown.map((b) => [b.label, b.count, shareOf(b.count, total)]));
  rows.push([], ['Remplissage (%)', ...HOURS], ...agendaUse.map((hours, i) => [DAYS[i], ...hours]));
  rows.push([], ['Clients à relancer', 'Animal', 'Téléphone', 'Dernière visite', 'Rythme (jours)', 'Retard (jours)'],
    ...lapsed.map((l) => [clientName(l.client), l.animal, phoneText(l.client.mobile || l.client.tel), shortDate(l.lastVisit), l.rhythm, l.delay]));
  // The mark at the start makes the spreadsheet read the accents
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(';')).join('\r\n')}\r\n`;
}
