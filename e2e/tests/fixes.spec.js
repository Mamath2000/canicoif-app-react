const { test, expect } = require('@playwright/test');
const { PASSWORD } = require('../seed');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByLabel("Nom d'utilisateur").fill('marie');
  await page.getByLabel('Mot de passe').fill(PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByText('Pause')).toBeVisible();
});

test('RDV : échec affiché, saisie gardée, puis enregistrement', async ({ page }) => {
  await page.getByText('Pause').click();
  await page.getByLabel('Titre du rendez-vous').fill('Pause longue');
  await page.route('**/api/appointments/*', (route) => route.abort());
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByRole('alert')).toContainText("Le rendez-vous n'a pas été enregistré.");
  await expect(page.getByLabel('Titre du rendez-vous')).toHaveValue('Pause longue');
  await page.unroute('**/api/appointments/*');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText('Pause longue')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('client : numéro avec espaces ou points accepté, échec affiché', async ({ page }) => {
  await page.getByRole('button', { name: 'Recherche client' }).click();
  await page.getByRole('row', { name: /Dupont/ }).getByRole('button').click();
  const dialog = page.getByRole('dialog', { name: 'Modifier le client' });
  await dialog.getByLabel('Mobile').fill('06 39 98 01.99');
  await expect(dialog.getByText('Numéro invalide')).toHaveCount(0);

  await page.route('**/api/clients/*', (route) => (route.request().method() === 'PUT' ? route.fulfill({ status: 500, json: {} }) : route.continue()));
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(dialog.getByRole('alert')).toContainText("Le client n'a pas été enregistré.");
  await expect(dialog.getByLabel('Mobile')).toHaveValue('06 39 98 01.99');
  await page.unroute('**/api/clients/*');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('cell', { name: '0639980199' })).toBeVisible();
});

test('nouveau client : la fenêtre passe en édition après la création', async ({ page }) => {
  await page.getByRole('button', { name: 'Recherche client' }).click();
  await page.getByRole('button', { name: 'Ajouter un nouveau client' }).click();
  await page.getByRole('dialog', { name: 'Nouveau client' }).getByLabel(/^Nom/).fill('Garnier');
  await page.getByRole('button', { name: 'Créer', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Modifier le client' }).getByLabel(/^Nom/)).toHaveValue('Garnier');
});

test('animal : échec affiché, saisie gardée', async ({ page }) => {
  await page.getByText('Mina', { exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Couleur').fill('noir');
  await page.route('**/api/animaux/*', (route) => route.abort());
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(dialog.getByRole('alert')).toContainText("L'animal n'a pas été enregistré.");
  await expect(dialog.getByLabel('Couleur')).toHaveValue('noir');
});

test('déplacement par glisser-déposer : erreur affichée, le RDV revient à sa place', async ({ page }) => {
  const event = page.locator('.rbc-event', { hasText: 'Mina' });
  await event.scrollIntoViewIfNeeded();
  const box = await event.boundingBox();
  await page.route('**/api/appointments/*', (route) => route.abort());
  await page.mouse.move(box.x + 30, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 30, box.y + 80, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByRole('alert')).toContainText("Le rendez-vous n'a pas été déplacé.");
  await expect.poll(async () => Math.round((await event.boundingBox()).y)).toBe(Math.round(box.y));
});
