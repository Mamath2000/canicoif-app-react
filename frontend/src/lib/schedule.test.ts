import { expect, it } from 'vitest';
import { defaultEnd, shownUntil, slotError, suggestedSlot } from './schedule';
import { toInstant } from './time';

it('suggests a slot when the shop is open', () => {
  const at = (day: string, time: string) => toInstant(day, time);
  expect(suggestedSlot('2027-01-05', at('2027-01-05', '10:07'))).toEqual({ day: '2027-01-05', start: '10:15', end: '11:15' });
  expect(suggestedSlot('2027-01-05', at('2027-01-05', '17:40'))).toEqual({ day: '2027-01-05', start: '17:45', end: '18:00' });
  expect(suggestedSlot('2027-01-05', at('2027-01-05', '20:00'))).toMatchObject({ start: '08:00', end: '09:00' });
  expect(suggestedSlot('2027-01-09', at('2027-01-05', '10:00'))).toEqual({ day: '2027-01-11', start: '08:00', end: '09:00' });
});

it('shows the agenda until 18:00, without refusing a later appointment', () => {
  expect(slotError({ day: '2027-01-05', start: '17:30', end: '19:15' })).toBe('');
  expect([defaultEnd('17:30'), defaultEnd('18:00')]).toEqual(['18:00', '19:00']);
  expect(shownUntil([])).toBe(18 * 60);
  expect(shownUntil(['12:00', '18:00'])).toBe(18 * 60);
  expect(shownUntil(['12:00', '18:15'])).toBe(19 * 60);
});

it('refuses slots outside of the agenda', () => {
  const slot = { day: '2027-01-05', start: '10:00', end: '11:00' };
  expect(slotError(slot)).toBe('');
  expect(slotError({ ...slot, end: '10:00' })).toContain('après le début');
  expect(slotError({ ...slot, start: '07:45' })).toContain('8:00');
  expect(slotError({ ...slot, day: '2027-01-09' })).toContain('vendredi');
  expect(slotError({ ...slot, end: '' })).toContain('obligatoires');
});
