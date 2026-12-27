const { test, expect } = require('@playwright/test');
const { login } = require('./helpers');
const { weekDay } = require('./dates');

test.beforeEach(({ page }) => login(page));

test('résumé de la journée : liste, total et copie', async ({ page, context }, { project }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const day = weekDay(4);
  const created = await page.request.post('/api/appointments', {
    headers: { 'X-Requested-With': 'canicoif' },
    data: { title: 'Vente shampoing', tarif: 12.5, start: `${day}T10:00:00Z`, end: `${day}T10:30:00Z` },
  });
  expect(created.ok()).toBe(true);

  await page.goto(`/agenda?date=${day}`);
  await page.getByRole('button', { name: project.name === 'phone' ? 'Résumé de la journée' : 'Résumé', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /^Résumé de la/ });
  await expect(dialog.getByRole('row').filter({ hasText: 'Vente shampoing' })).toContainText('12,50');
  await expect(dialog.getByText(/^Total de la semaine/)).toBeVisible();
  const size = await dialog.boundingBox();
  const days = dialog.getByRole('group', { name: 'Période affichée' }).getByRole('button');
  await days.first().click();
  await expect(dialog.getByRole('row').filter({ hasText: 'Vente shampoing' })).toHaveCount(0);
  await days.filter({ hasText: 'Semaine' }).click();
  await expect(dialog.getByRole('row').filter({ hasText: 'Vente shampoing' })).toContainText('Ven');
  await page.screenshot({ path: `test-results/summary-week-${project.name}.png` });
  expect(await dialog.boundingBox()).toEqual(size);
  await days.nth(4).click();
  await dialog.getByRole('button', { name: 'Copier pour tableur' }).click();
  await expect(dialog.getByRole('button', { name: 'Copié' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('\tVente shampoing\t\t12,5');

  // Plain HTTP on a network address: no navigator.clipboard
  await page.evaluate(() => {
    const { clipboard } = navigator;
    window.readClipboard = () => clipboard.readText();
    return clipboard.writeText('').then(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  });
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  await page.getByRole('button', { name: project.name === 'phone' ? 'Résumé de la journée' : 'Résumé', exact: true }).click();
  await dialog.getByRole('button', { name: 'Copier pour tableur' }).click();
  await expect(dialog.getByRole('button', { name: 'Copié' })).toBeVisible();
  expect(await page.evaluate(() => window.readClipboard())).toContain('\tVente shampoing\t\t12,5');
  await page.request.delete(`/api/appointments/${(await created.json())._id}`, { headers: { 'X-Requested-With': 'canicoif' } });
});
