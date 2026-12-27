const { readFile } = require('node:fs/promises');
const { test, expect } = require('@playwright/test');
const { login, logout } = require('./helpers');

const menuEntry = (page) => page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: /^Stat/ });

test("accès accordé compte par compte, puis chiffres, périodes et export", async ({ page }) => {
  const account = 'lea';
  await login(page, account);
  await expect(menuEntry(page)).toHaveCount(0);
  await page.goto('/statistiques');
  await expect(page).toHaveURL(/agenda/);
  await logout(page);

  await login(page, 'admin');
  await page.goto('/parametres/utilisateurs');
  const access = page.getByRole('checkbox', { name: `Statistiques pour ${account}` });
  await access.click();
  await expect(access).toBeChecked();
  await logout(page);

  await login(page, account);
  await menuEntry(page).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Statistiques' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Rendez-vous', exact: true })).toContainText(/\d/);
  const activity = page.getByRole('region', { name: /^Activité/ });
  await expect(activity.getByRole('button', { name: /rendez-vous en \d{4}/ })).toHaveCount(12);
  await activity.getByRole('button', { name: "Chiffre d'affaires" }).click();
  await expect(activity.getByRole('button', { name: /€ en \d{4}/ })).toHaveCount(12);
  await activity.getByRole('button', { name: 'Par semaine' }).click();
  expect(await activity.getByRole('button', { name: /^S\d+ : / }).count()).toBeGreaterThanOrEqual(52);

  const units = page.getByRole('group', { name: 'Période' });
  await units.getByRole('button', { name: 'Trimestre' }).click();
  await expect(activity.getByRole('button', { name: /€ en T\d|rendez-vous en T\d/ })).toHaveCount(3);
  await units.getByRole('button', { name: 'Mois' }).click();
  await expect(activity.getByRole('button', { name: /^1–7 : / })).toBeVisible();
  await expect(page).toHaveURL(/periode=month/);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter en CSV' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^statistiques-\d{4}-\d{2}\.csv$/);
  expect(await readFile(await file.path(), 'utf8')).toMatch(/^\uFEFFChiffres clés;/);
});
