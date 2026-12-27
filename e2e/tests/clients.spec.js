const { test, expect } = require('@playwright/test');
const { login } = require('./helpers');

test.beforeEach(({ page }) => login(page));

const results = (page) => page.getByRole('list', { name: 'Résultats' });
const search = (page, label) => page.getByRole('search').getByLabel(label, { exact: true });

async function createClient(page, nom) {
  await page.goto('/clients');
  await page.getByRole('button', { name: 'Nouveau client' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nouveau client' });
  await dialog.getByLabel('Nom', { exact: true }).fill(nom);
  await dialog.getByLabel('Mobile').fill('06 39 98 00 77');
  await dialog.getByRole('button', { name: 'Créer' }).click();
  await expect(page.getByRole('heading', { level: 1, name: nom })).toBeVisible();
}

test('recherche de clients par animal et par téléphone, conservée au retour', async ({ page }) => {
  await page.goto('/clients');
  await search(page, "Nom de l'animal").fill('rex');
  await expect(results(page).getByRole('link')).toHaveCount(1);
  await expect(page).toHaveURL(/animal=rex/);
  await results(page).getByRole('link', { name: /Serge Dupont/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Serge Dupont' })).toBeVisible();
  await page.goBack();
  await expect(search(page, "Nom de l'animal")).toHaveValue('rex');
  await search(page, "Nom de l'animal").fill('');
  await search(page, 'Téléphone').fill('06 39 98 11');
  await expect(results(page).getByRole('link')).toHaveText([/Anne Leroy/]);
});

test("recherche d'animaux : nom, espèce, pictogramme, fiche du maître", async ({ page }) => {
  await page.goto('/clients');
  await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Animaux' }).click();
  await search(page, 'Nom').fill('rex');
  await expect(results(page).getByRole('link')).toHaveCount(1);
  await expect(results(page).getByRole('img', { name: 'Chien' })).toBeVisible();
  await page.getByLabel('Espèce').selectOption('Chat');
  await expect(page.getByText('Aucun résultat')).toBeVisible();
  await page.getByLabel('Espèce').selectOption('Chien');
  await results(page).getByRole('link', { name: /Rex/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Serge Dupont' })).toBeVisible();
});

test('nouveau client, animal, rendez-vous depuis la fiche, animal décédé, archivage', async ({ page }) => {
  await createClient(page, 'Moreau');
  await page.getByRole('button', { name: 'Ajouter un animal' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nouvel animal' });
  await dialog.getByRole('button', { name: 'Ajouter' }).click();
  await expect(dialog.getByText('Nom obligatoire')).toBeVisible();
  await dialog.getByLabel("Nom de l'animal").fill('Plume');
  await dialog.getByLabel('Espèce').selectOption('Chat');
  await dialog.getByLabel('Tarif habituel (€)').fill('35');
  await dialog.getByRole('button', { name: 'Ajouter' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('main').getByText('35 €')).toBeVisible();

  await page.getByRole('button', { name: /^(Prendre rendez-vous|Rendez-vous)$/ }).click();
  const appointment = page.getByRole('form', { name: 'Rendez-vous' });
  await expect(appointment.getByLabel('Tarif (€)')).toHaveValue('35');
  await appointment.getByRole('button', { name: 'Annuler' }).click();

  await page.goto('/clients?animal=plume');
  await results(page).getByRole('link', { name: /Moreau/ }).click();
  await page.getByRole('button', { name: /Plume/ }).click();
  const edit = page.getByRole('dialog', { name: 'Modifier Plume' });
  await edit.getByLabel('Animal décédé').check();
  await edit.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(edit).toBeHidden();
  await expect(page.locator('main').getByText('Décédé')).toBeVisible();
  await expect(page.getByRole('button', { name: /^(Prendre rendez-vous|Rendez-vous)$/ })).toBeDisabled();

  await page.getByRole('button', { name: 'Archiver' }).click();
  await expect(page.getByRole('button', { name: 'Désarchiver' })).toBeVisible();
  await page.goto('/clients?nom=moreau');
  await expect(page.getByText('Aucun résultat')).toBeVisible();
  await page.getByLabel('Clients archivés').click(); // its state comes from the address, just after the click
  await expect(page.getByLabel('Clients archivés')).toBeChecked();
  await expect(results(page).getByRole('link', { name: /Moreau/ })).toContainText('Archivé');
});

test('historique : activité et tarif corrigés', async ({ page, isMobile }) => {
  await page.goto('/clients?nom=dupont');
  await results(page).getByRole('link', { name: /Dupont/ }).click();
  await (isMobile ? page.getByRole('button', { name: /, Rex/ }) : page.getByRole('button', { name: /Modifier le rendez-vous du/ })).first().click();
  const dialog = page.getByRole('dialog', { name: /^Rex,/ });
  await dialog.getByLabel('Activité').fill('Bain et démêlage');
  await dialog.getByLabel('Tarif (€)').fill('douze');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(dialog.getByText('Montant invalide')).toBeVisible();
  await dialog.getByLabel('Tarif (€)').fill('52,50');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('main')).toContainText('Bain et démêlage');
  await expect(page.locator('main')).toContainText(/52,50\s€/);
});

test('coordonnées sur PC : confirmation avant de quitter, puis enregistrement', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the phone uses a dialog');
  await createClient(page, 'Girard');
  const contact = page.getByRole('form', { name: 'Coordonnées' });
  await contact.getByLabel('Ville').fill('Vouillé');
  const question = page.getByRole('dialog', { name: 'Abandonner la saisie ?' });
  const agenda = page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Agenda' });
  await agenda.click();
  await question.getByRole('button', { name: 'Annuler' }).click();
  await expect(contact.getByLabel('Ville')).toHaveValue('Vouillé');
  await contact.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(contact.getByRole('button', { name: 'Enregistrer' })).toBeHidden();
  await page.reload();
  await expect(contact.getByLabel('Ville')).toHaveValue('Vouillé');
  await contact.getByLabel('Ville').fill('Autre');
  await agenda.click();
  await question.getByRole('button', { name: 'Abandonner' }).click();
  await expect(page).toHaveURL(/agenda/);
  await page.goBack();
  await expect(contact.getByLabel('Ville')).toHaveValue('Vouillé');
});

test('coordonnées sur téléphone : fiche en lecture, modification, appel', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the computer edits in place');
  await createClient(page, 'Girard');
  await expect(page.getByRole('link', { name: 'Appeler' })).toHaveAttribute('href', 'tel:+33639980077');
  await expect(page.getByRole('link', { name: 'SMS' })).toHaveAttribute('href', 'sms:+33639980077');
  await page.getByRole('button', { name: 'Modifier le client' }).click();
  const dialog = page.getByRole('dialog', { name: 'Modifier le client' });
  await dialog.getByLabel('Ville').fill('Vouillé');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.locator('main')).toContainText('Vouillé');
});

test('RDV en cours de saisie : bouton retour confirmé', async ({ page }) => {
  await page.goto('/clients');
  await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Agenda' }).click();
  await page.getByRole('button', { name: /^(Nouveau RDV|Rendez-vous)$/ }).click();
  const form = page.getByRole('form', { name: 'Rendez-vous' });
  await form.getByLabel('Titre').fill('À garder');
  await page.goBack();
  const question = page.getByRole('dialog', { name: 'Abandonner la saisie ?' });
  await question.getByRole('button', { name: 'Annuler' }).click();
  await expect(form.getByLabel('Titre')).toHaveValue('À garder');
  await page.goBack();
  await question.getByRole('button', { name: 'Abandonner' }).click();
  await expect(form).toBeHidden();
});
