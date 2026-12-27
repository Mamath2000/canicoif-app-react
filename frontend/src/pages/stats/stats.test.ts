import { expect, it } from 'vitest';
import { bucketName, changeOf, changeText, toCsv, type Report } from './figures';
import { periodName, periodsSince, periodStart, yearBefore } from './periods';

it('names the periods', () => {
  expect((['year', 'quarter', 'month'] as const).map((unit) => periodStart(unit, '2026-12-27'))).toEqual(['2026-01', '2026-10', '2026-12']);
  expect([periodName('year', '2026-01'), periodName('quarter', '2026-10'), periodName('month', '2026-12')]).toEqual(['2026', 'T4 2026', 'décembre 2026']);
  expect(yearBefore('2026-10')).toBe('2025-10');
  expect(periodsSince('quarter', '2026-02-10', '2026-12-27')).toEqual(['2026-10', '2026-07', '2026-04', '2026-01']);
  expect(periodsSince('month', '2025-11-30', '2026-01-02')).toEqual(['2026-01', '2025-12', '2025-11']);
  // First appointment still to come
  expect(periodsSince('year', '2027-01-05', '2026-12-27')).toEqual(['2026-01']);
});

it('compares with the year before', () => {
  expect(changeText(changeOf(1375, 1290)!)).toMatch(/^\+6,6\s%$/);
  expect(changeText(changeOf(84, 90)!)).toMatch(/^−6,7\s%$/);
  expect(changeText(changeOf(5, 5)!)).toMatch(/^0\s%$/);
  expect([changeOf(5, 0), changeOf(null, 40)]).toEqual([null, null]);
});

it('exports for a French spreadsheet, without formulas', () => {
  const totals = { count: 2, revenue: 92.5, average: 46.25, withoutPrice: 0, newClients: 1 };
  const bucket = { key: 0, from: 1, to: 7, current: { count: 2, revenue: 92.5 }, previous: { count: 0, revenue: 0 } };
  const report: Report = { until: '2026-12-27', current: totals, previous: { ...totals, average: null }, activity: { days: [bucket] }, breakdown: [{ label: 'Chat', count: 2 }], agendaUse: [[0, 50, null]] };
  const csv = toCsv(report, [{ client: { _id: '1', nom: '=1+1', mobile: '+33639980001' }, animal: 'Rex; "le grand"', lastVisit: '2026-08-14', rhythm: 56, delay: 84 }], { current: 'Décembre 2026', previous: 'Décembre 2025' });
  expect(csv.startsWith('\uFEFFChiffres clés;Décembre 2026;Décembre 2025\r\nArrêtés au;27/12/2026;27/12/2025\r\n')).toBe(true);
  expect(csv).toContain('Panier moyen;46,25;\r\n');
  expect(csv).toContain('\r\n1 au 7;2;0;92,5;0\r\n');
  expect(csv).toContain("\r\n'=1+1;\"Rex; \"\"le grand\"\"\";06 39 98 00 01;14/08/2026;56;84\r\n");
  expect(bucketName({ ...bucket, key: 7 }, 'months')).toBe('Juil.');
});
