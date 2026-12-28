import { describe, expect, it } from 'vitest';
import * as a from './animals';

const rex = { _id: '1', clientId: '2', nom: 'Rex', espece: 'chien', race: 'Labrador', client: { _id: '2', nom: 'Dupont' } };

describe('animals and appointments', () => {
  it('shows "Rex · Dupont" for the default title, and a title typed by hand as it is', () => {
    expect(a.defaultTitle(rex)).toBe('Rex (Dupont) - Labrador');
    expect(['Rex (Dupont) - Labrador', 'Rex (Ancien nom)', 'Rex', '', undefined].map((t) => a.appointmentLabel(t, rex))).toEqual(Array(5).fill('Rex · Dupont'));
    expect(a.appointmentLabel('Rex et Mina ensemble', rex)).toBe('Rex et Mina ensemble');
    expect(a.appointmentLabel('Pause', null)).toBe('Pause');
  });
  it('computes ages', () => {
    expect(a.ageText('2020-06-15T00:00:00.000Z', '2027-01-05')).toBe('6 ans');
    expect(a.ageText('2026-01-06', '2027-01-05')).toBe('11 mois');
    expect(a.ageText(null)).toBe('');
  });
  it('describes an animal', () => {
    expect(a.describeAnimal({ espece: 'chien', race: 'Labrador', taille: 'Moyen', couleur: 'chocolat' })).toBe('Labrador, moyen, chocolat');
    expect(a.describeAnimal({ espece: 'chat', race: 'Européen' })).toBe('Européen, chat');
    expect(a.describeAnimal({ espece: 'chien' })).toBe('Chien');
  });
  it('reads and writes prices and phone numbers', () => {
    expect(['48', '48,50', ' 48.5 € ', '', '-3', 'abc'].map(a.parsePrice)).toEqual([48, 48.5, 48.5, null, undefined, undefined]);
    expect(['0639980124', '+33639980124', '123'].map(a.phoneText)).toEqual(['06 39 98 01 24', '06 39 98 01 24', '123']);
  });
  it('names the mobiles, main one first', () => {
    const text = (client: Parameters<typeof a.mobilesOf>[0]) => a.mobilesOf(client).map(a.labelledPhone);
    expect(text({})).toEqual([]);
    expect(text({ mobile: '+33639980011' })).toEqual(['06 39 98 00 11']);
    expect(text({ mobile: '+33639980011', mobileLabel: 'Mme', autresMobiles: [{ numero: '+33639980012' }] })).toEqual(['Mme : 06 39 98 00 11', 'Mobile 2 : 06 39 98 00 12']);
  });
});
