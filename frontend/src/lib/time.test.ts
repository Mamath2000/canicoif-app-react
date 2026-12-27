import { describe, expect, it } from 'vitest';
import * as t from './time';
import { holidayName } from './holidays';

describe('Paris time', () => {
  it('converts wall clock to instants on both sides of the clock changes', () => {
    expect(t.toInstant('2027-01-05', '08:00').toISOString()).toBe('2027-01-05T07:00:00.000Z');
    // Clocks change on Sunday 28 March and Sunday 31 October 2027
    expect(t.toInstant('2027-03-26', '08:00').toISOString()).toBe('2027-03-26T07:00:00.000Z');
    expect(t.toInstant('2027-03-29', '08:00').toISOString()).toBe('2027-03-29T06:00:00.000Z');
    expect(t.toInstant('2027-03-28', '00:00').toISOString()).toBe('2027-03-27T23:00:00.000Z');
    expect(t.toInstant('2027-10-29', '18:45').toISOString()).toBe('2027-10-29T16:45:00.000Z');
    expect(t.toInstant('2027-11-02', '18:45').toISOString()).toBe('2027-11-02T17:45:00.000Z');
    expect(t.toInstant('2027-10-31', '12:00').toISOString()).toBe('2027-10-31T11:00:00.000Z');
  });

  it('reads an instant back as the same Paris day and time', () => {
    for (const day of ['2027-01-05', '2027-03-28', '2027-03-29', '2027-10-31', '2027-11-01']) {
      const instant = t.toInstant(day, '14:30');
      expect([t.parisDay(instant), t.parisTime(instant)]).toEqual([day, '14:30']);
      expect(t.fromCalendarDate(t.toCalendarDate(instant))).toEqual({ day, time: '14:30' });
    }
    expect(t.parisDay('2026-12-31T23:30:00Z')).toBe('2027-01-01');
  });

  it('computes weeks across clock changes and years', () => {
    expect(t.mondayOf('2027-03-28')).toBe('2027-03-22');
    expect(t.addDays('2027-03-27', 2)).toBe('2027-03-29');
    expect(t.mondayOf('2027-01-01')).toBe('2026-12-28');
    expect(t.addMonths('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('writes dates in French', () => {
    expect(t.weekTitle('2027-01-04')).toBe('4 au 8 janvier 2027');
    expect(t.weekTitle('2026-12-28')).toBe('28 décembre 2026 au 1 janvier 2027');
    expect(t.weekTitle('2027-03-29')).toBe('29 mars au 2 avril 2027');
    expect(t.relativeInstant('2027-01-04T14:00:00Z', '2027-01-05')).toBe('hier à 15:00');
    expect([45, 60, 105].map(t.durationText)).toEqual(['45 min', '1 h', '1 h 45']);
  });

  it('rejects days that do not exist', () => {
    expect(['2027-02-30', 'hier', '', null, '2027-2-3'].map((d) => t.isDay(d))).toEqual([false, false, false, false, false]);
    expect(t.isDay('2028-02-29')).toBe(true);
  });
});

describe('public holidays', () => {
  it('knows the fixed and moving ones', () => {
    expect(holidayName('2027-03-29')).toBe('Lundi de Pâques');
    expect(holidayName('2027-05-06')).toBe('Ascension');
    expect(holidayName('2027-05-17')).toBe('Lundi de Pentecôte');
    expect(holidayName('2027-07-14')).toBe('Fête nationale');
    expect(holidayName('2027-07-15')).toBeUndefined();
  });
});
