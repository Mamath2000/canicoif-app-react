const { test, expect } = require('@playwright/test');
const { login } = require('./helpers');
const { weekDay } = require('./dates');

const form = (page) => page.getByRole('form', { name: 'Rendez-vous' });
const card = (page, text) => page.locator('main').getByRole('button').filter({ hasText: text });
const openDay = (page, offset) => page.goto(`/agenda?date=${weekDay(offset)}`);
const save = (page) => form(page).getByRole('button', { name: 'Enregistrer' }).click();
const newAppointment = (page) => page.getByRole('button', { name: /^(Nouveau RDV|Rendez-vous)$/ }).click();

test.beforeEach(({ page }) => login(page));

test('RDV associé à un animal : création, date et heures par les champs, suppression', async ({ page }, { project }) => {
  await openDay(page, 2);
  await newAppointment(page);
  await form(page).getByLabel('Associer un animal').fill('mina ler');
  await page.getByRole('option', { name: /Mina · Leroy/ }).click();
  await expect(form(page).getByLabel('Activité')).toHaveValue('Tonte');
  await expect(form(page).getByLabel('Tarif (€)')).toHaveValue('40');
  await form(page).getByLabel('Date').fill(weekDay(2));
  await form(page).getByLabel('Début').fill('10:00');
  if (project.name === 'phone') await form(page).getByLabel('Durée').selectOption({ label: '1 h 30' });
  else await form(page).getByLabel('Fin').fill('11:30');
  await form(page).getByLabel('Activité').fill('Bain moussant');
  await save(page);
  await expect(form(page)).toBeHidden();
  const created = card(page, 'Bain moussant');
  await expect(created).toContainText('Mina · Leroy');

  await created.click();
  await form(page).getByLabel('Date').fill(weekDay(3));
  await form(page).getByLabel('Début').fill('16:00');
  await save(page);
  await expect(form(page)).toBeHidden();
  await openDay(page, 3);
  await card(page, 'Bain moussant').click();
  await expect(form(page).getByLabel('Début')).toHaveValue('16:00');
  if (project.name === 'phone') await expect(form(page).getByLabel('Durée')).toHaveValue('90');
  else await expect(form(page).getByLabel('Fin')).toHaveValue('17:30');

  await form(page).getByRole('button', { name: 'Supprimer' }).click();
  await page.getByRole('dialog', { name: 'Supprimer le rendez-vous' }).getByRole('button', { name: 'Supprimer' }).click();
  await expect(form(page)).toBeHidden();
  await openDay(page, 3);
  await expect(card(page, 'Bain moussant')).toHaveCount(0);
});

test('RDV libre : contrôles, coupure réseau, saisie gardée, pas de doublon', async ({ page }) => {
  await openDay(page, 3);
  await newAppointment(page);
  await form(page).getByLabel('Date').fill(weekDay(3));
  await form(page).getByLabel('Début').fill('09:00');
  await save(page);
  await expect(form(page).getByRole('alert')).toContainText('Choisir un animal ou saisir un titre');
  await form(page).getByLabel('Titre').fill('Fournisseur');
  await form(page).getByLabel('Début').fill('07:00');
  await save(page);
  await expect(form(page).getByRole('alert')).toContainText('de 8:00 à 19:00');
  await form(page).getByLabel('Début').fill('09:00');

  // The server saves, but its answer is lost
  await page.route('**/api/appointments', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.fetch();
    return route.abort();
  });
  await save(page);
  await expect(form(page).getByRole('alert')).toContainText("n'a pas été enregistré");
  await expect(form(page).getByLabel('Titre')).toHaveValue('Fournisseur');
  await page.unroute('**/api/appointments');
  await save(page);
  await expect(form(page)).toBeHidden();
  await openDay(page, 3);
  await expect(card(page, 'Fournisseur')).toHaveCount(1);
});

test("nouveau client et son animal depuis un RDV, puis dissociation", async ({ page }) => {
  await openDay(page, 0);
  await newAppointment(page);
  await form(page).getByRole('button', { name: 'Nouveau client' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nouveau client' });
  await dialog.getByRole('button', { name: 'Créer et associer' }).click();
  await expect(dialog.getByText('Nom obligatoire')).toHaveCount(2);
  await dialog.getByLabel('Nom', { exact: true }).fill('Petit');
  await dialog.getByLabel('Mobile').fill('06 39 98 00 55');
  await dialog.getByLabel("Nom de l'animal").fill('Filou');
  await dialog.getByLabel('Comportement').selectOption('Gueulard');
  await dialog.getByLabel('Tarif habituel (€)').fill('32,50');
  await dialog.getByLabel('Activité habituelle').fill('Griffes');
  await dialog.getByRole('button', { name: 'Créer et associer' }).click();
  await expect(dialog).toBeHidden();
  await expect(form(page).getByLabel('Tarif (€)')).toHaveValue('32,5');
  await form(page).getByLabel('Date').fill(weekDay(0));
  await form(page).getByLabel('Début').fill('14:00');
  await form(page).getByLabel('Mettre en avant').check();
  await save(page);
  await expect(form(page)).toBeHidden();
  await expect(card(page, 'Filou · Petit')).toContainText('Gueulard');

  await card(page, 'Filou · Petit').click();
  await form(page).getByRole('button', { name: "Dissocier l'animal" }).click();
  await form(page).getByLabel('Titre').fill('Créneau libéré');
  await save(page);
  await expect(card(page, 'Créneau libéré')).toBeVisible();
  await expect(card(page, 'Filou · Petit')).toHaveCount(0);
});

test('saisie non enregistrée : confirmation avant de la quitter', async ({ page }) => {
  await openDay(page, 1);
  await card(page, 'Pause').click();
  await form(page).getByLabel('Titre').fill('Pause modifiée');
  await form(page).getByRole('button', { name: /Fermer|Retour/ }).click();
  const question = page.getByRole('dialog', { name: 'Abandonner la saisie ?' });
  await question.getByRole('button', { name: 'Annuler' }).click();
  await expect(form(page).getByLabel('Titre')).toHaveValue('Pause modifiée');
  await form(page).getByRole('button', { name: /Fermer|Retour/ }).click();
  await question.getByRole('button', { name: 'Abandonner' }).click();
  await expect(form(page)).toBeHidden();
  await expect(card(page, 'Pause modifiée')).toHaveCount(0);
});
