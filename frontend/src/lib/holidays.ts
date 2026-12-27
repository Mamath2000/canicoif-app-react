import { addDays } from './time';

// Easter Sunday (Meeus/Jones/Butcher)
function easter(year: number): string {
  const f = Math.floor;
  const G = year % 19;
  const C = f(year / 100);
  const H = (C - f(C / 4) - f((8 * C + 13) / 25) + 19 * G + 15) % 30;
  const I = H - f(H / 28) * (1 - f(29 / (H + 1)) * f((21 - G) / 11));
  const J = (year + f(year / 4) + I + 2 - C + f(C / 4)) % 7;
  const L = I - J;
  const month = 3 + f((L + 40) / 44);
  const day = L + 28 - 31 * f(month / 4);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// Name of the French public holiday on this day, if any
export function holidayName(day: string): string | undefined {
  const fixed: Record<string, string> = {
    '01-01': "Jour de l'an", '05-01': 'Fête du Travail', '05-08': 'Victoire 1945', '07-14': 'Fête nationale',
    '08-15': 'Assomption', '11-01': 'Toussaint', '11-11': 'Armistice', '12-25': 'Noël',
  };
  const sunday = easter(Number(day.slice(0, 4)));
  const moving: Record<string, string> = {
    [sunday]: 'Pâques', [addDays(sunday, 1)]: 'Lundi de Pâques', [addDays(sunday, 39)]: 'Ascension', [addDays(sunday, 50)]: 'Lundi de Pentecôte',
  };
  return fixed[day.slice(5)] || moving[day];
}
