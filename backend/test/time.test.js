const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parisDate, parisDayStart, parisParts, isoWeek, isoWeeksInYear, isoYearStart } = require('../utils/time');

test('minuit à Paris : hiver, été et jours de changement d\'heure', () => {
  assert.equal(parisDayStart('2026-01-15').toISOString(), '2026-01-14T23:00:00.000Z');
  assert.equal(parisDayStart('2026-07-15').toISOString(), '2026-07-14T22:00:00.000Z');
  // 29/03/2026 lasts 23 hours, 25/10/2026 lasts 25 hours
  assert.equal(parisDayStart('2026-03-30') - parisDayStart('2026-03-29'), 23 * 3600e3);
  assert.equal(parisDayStart('2026-10-26') - parisDayStart('2026-10-25'), 25 * 3600e3);
});

test('heure de Paris de part et d\'autre des changements d\'heure', () => {
  assert.equal(parisDate(2026, 3, 29, 1, 30).toISOString(), '2026-03-29T00:30:00.000Z');
  assert.equal(parisDate(2026, 3, 29, 8, 0).toISOString(), '2026-03-29T06:00:00.000Z');
  assert.equal(parisDate(2026, 10, 25, 8, 0).toISOString(), '2026-10-25T07:00:00.000Z');
  assert.equal(parisParts(new Date('2026-10-25T07:00:00Z')).hour, 8);
});

test('jours invalides refusés', () => {
  for (const bad of ['2026-02-30', '2026-13-01', '15/01/2026', '', undefined, null]) assert.equal(parisDayStart(bad), null);
});

test('semaines ISO : 2026 en a 53, l\'année ISO déborde sur janvier', () => {
  assert.equal(isoWeeksInYear(2026), 53);
  assert.equal(isoWeeksInYear(2025), 52);
  assert.deepEqual(isoWeek(2026, 12, 28), { isoYear: 2026, week: 53 });
  assert.deepEqual(isoWeek(2027, 1, 3), { isoYear: 2026, week: 53 });
  assert.deepEqual(isoWeek(2027, 1, 4), { isoYear: 2027, week: 1 });
  assert.equal(isoYearStart(2026).toISOString(), '2025-12-28T23:00:00.000Z');
});
