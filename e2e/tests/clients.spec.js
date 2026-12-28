const { test, expect } = require('@playwright/test');
const { login } = require('./helpers');

test.beforeEach(({ page }) => login(page));

const results = (page) => page.getByRole('list', { name: 'Résultats' });
const search = (page, label) => page.getByRole('search').getByLabel(label, { exact: true });

// One number per client: a number already known opens the duplicate message
async function createClient(page, nom, mobile) {
  await page.goto('/clients');
  await page.getByRole('button', { name: 'Nouveau client' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nouveau client' });
  await dialog.getByLabel('Nom', { exact: true }).fill(nom);
  await dialog.getByLabel('Mobile').fill(mobile);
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
  await createClient(page, 'Moreau', '06 39 98 00 71');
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
  await createClient(page, 'Girard', '06 39 98 00 77');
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
  await createClient(page, 'Girard', '06 39 98 00 77');
  await expect(page.getByRole('link', { name: 'Appeler' })).toHaveAttribute('href', 'tel:+33639980077');
  await expect(page.getByRole('link', { name: 'SMS' })).toHaveAttribute('href', 'sms:+33639980077');
  await page.getByRole('button', { name: 'Modifier le client' }).click();
  const dialog = page.getByRole('dialog', { name: 'Modifier le client' });
  await dialog.getByLabel('Ville').fill('Vouillé');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.locator('main')).toContainText('Vouillé');
});

test('plusieurs mobiles : libellés, numéro principal, recherche, retrait', async ({ page, isMobile }) => {
  await createClient(page, 'Lefort', '06 39 98 00 78');
  const open = async () => {
    if (!isMobile) return page.getByRole('form', { name: 'Coordonnées' });
    await page.getByRole('button', { name: 'Modifier le client' }).click();
    return page.getByRole('dialog', { name: 'Modifier le client' });
  };
  const save = async (form) => {
    await form.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(form.getByRole('button', { name: 'Enregistrer' })).toBeHidden();
  };
  let form = await open();
  await form.getByLabel('Libellé').fill('Mme');
  await form.getByRole('button', { name: 'Ajouter un mobile' }).click();
  await form.getByLabel('Libellé 2').fill('M.');
  await form.getByLabel('Mobile 2', { exact: true }).fill('06 39 98 00 88');
  await save(form);
  if (isMobile) {
    await expect(page.locator('main')).toContainText('Mme : 06 39 98 00 78');
    await expect(page.getByRole('link', { name: 'M. : 06 39 98 00 88' })).toHaveAttribute('href', 'tel:+33639980088');
  }
  await page.reload();
  form = await open();
  await form.getByRole('radio', { name: 'Mobile 2 : numéro principal' }).click();
  await expect(form.getByLabel('Mobile 1', { exact: true })).toHaveValue('06 39 98 00 88');
  await save(form);
  await expect(page.locator('main')).toContainText('Envoyés à M. : 06 39 98 00 88');

  // Found with either number
  await page.goto('/clients?tel=0639980078&nom=lefort');
  await results(page).getByRole('link', { name: /Lefort/ }).click();
  form = await open();
  await form.getByRole('button', { name: 'Retirer le mobile 1' }).click();
  await expect(form.getByLabel('Mobile', { exact: true })).toHaveValue('06 39 98 00 78');
  await save(form);
  await expect(page.locator('main')).not.toContainText('06 39 98 00 88');
});

test('numéros saisis sans espaces : mis en forme, puis enregistrés', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the phone uses a dialog, closed once saved');
  await createClient(page, 'Vasseur', '06 39 98 00 72');
  const contact = page.getByRole('form', { name: 'Coordonnées' });
  const saveButton = contact.getByRole('button', { name: 'Enregistrer' });
  const mobile = contact.getByLabel('Mobile 2', { exact: true });
  await contact.getByRole('button', { name: 'Ajouter un mobile' }).click();
  await mobile.fill('0639980066');
  await contact.getByLabel('Téléphone fixe').fill('0536490066');
  await expect(mobile).toHaveValue('06 39 98 00 66');
  await saveButton.click();
  await expect(saveButton).toBeHidden();
  await expect(contact.getByLabel('Téléphone fixe')).toHaveValue('05 36 49 00 66');
  // Enter does not leave the field: the stored value comes back formatted. An empty line goes away.
  await contact.getByRole('button', { name: 'Ajouter un mobile' }).click();
  await mobile.fill('+33639980067');
  await mobile.press('Enter');
  await expect(saveButton).toBeHidden();
  await expect(mobile).toHaveValue('06 39 98 00 67');
  await expect(contact.getByLabel('Mobile 3')).toHaveCount(0);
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
