import type { Appointment } from '../api/types';
import { appointmentLabel, clientName } from './animals';
import { parisDay, parisTime, shortDate } from './time';

export type SummaryRow = { id: string; day: string; time: string; client: string; animal: string; done: string; price: number | null };

// Appointments of the day with an animal, plus the free ones that were charged (a break is not part of the report)
export function summaryRows(appointments: Appointment[], day: string): SummaryRow[] {
  return appointments
    .filter((a) => parisDay(a.start) === day && (a.animalId || a.tarif))
    .sort((a, b) => a.start.localeCompare(b.start))
    .map(({ _id, start, title, comment, tarif, animal }) => ({
      id: _id,
      day,
      time: parisTime(start),
      client: animal?.client ? clientName(animal.client) : '',
      animal: animal?.nom || appointmentLabel(title),
      done: comment || '',
      price: tarif ?? null,
    }));
}

export const summaryTotal = (rows: SummaryRow[]) => rows.reduce((cents, row) => cents + Math.round((row.price || 0) * 100), 0) / 100;

// One cell of the copied table: on a single line, and never read as a formula by the spreadsheet
function cell(text: string): string {
  const flat = text.replace(/[\t\r\n]+/g, ' ').trim();
  return /^[=+\-@"]/.test(flat) ? `'${flat}` : flat;
}

// Tabs: pasted text goes straight into the columns of a spreadsheet, which semicolons would not
export function summaryTsv(rows: SummaryRow[]): string {
  const lines = [
    ['Date', 'Client', 'Animal', 'Prestation', 'Tarif (€)'],
    ...rows.map((r) => [shortDate(r.day), cell(r.client), cell(r.animal), cell(r.done), r.price === null ? '' : String(r.price).replace('.', ',')]),
  ];
  return lines.map((line) => line.join('\t')).join('\n');
}
