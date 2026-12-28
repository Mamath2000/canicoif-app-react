// SMS reminders, with the "log" driver: nothing leaves the server
const { test, expect } = require('@playwright/test');
const { login } = require('./helpers');

// A day of its own for each project and test, far from the seeded week: a Tuesday
function tuesday(weeks) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() || 7) + 2 + weeks * 7);
  return date.toISOString().slice(0, 10);
}

// Client, animal and appointment, through the API with the session of the page
const book = (page, day, client) => page.evaluate(async ({ day, client }) => {
  const post = async (url, body) => (await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'canicoif' }, body: JSON.stringify(body) })).json();
  const { _id: clientId } = await post('/api/clients', client);
  const { _id: animalId } = await post('/api/animaux', { nom: client.animal, espece: 'chien', clientId });
  await post('/api/appointments', { animalId, title: client.animal, start: `${day}T${client.hour}:00:00Z`, end: `${day}T${client.hour + 1}:00:00Z` });
  return clientId;
}, { day, client });

const row = (page, text) => page.locator('tr, [data-row]').filter({ hasText: text });

test("rappels du jour : sélection, envoi simulé, renvoi confirmé", async ({ page }) => {
  await login(page);
  const day = tuesday(6);
  await book(page, day, { nom: 'Vidal', animal: 'Zoé', mobile: '06 39 98 00 51', hour: 10 });
  await book(page, day, { nom: 'Colin', animal: 'Yuki', mobile: '06 39 98 00 52', hour: 11 });
  await book(page, day, { nom: 'Fontaine', animal: 'Xena', hour: 12 });
  await book(page, day, { nom: 'Gautier', animal: 'Woody', mobile: '06 39 98 00 53', smsMode: 'never', hour: 13 });

  await page.goto(`/rappels?jour=${day}`);
  await expect(page.getByText('Envois simulés')).toBeVisible();
  await expect(row(page, 'Xena · Fontaine')).toContainText('Non joignable');
  await expect(row(page, 'Woody · Gautier')).toContainText('Ne veut pas de SMS');
  await expect(page.getByRole('button', { name: 'Envoyer la sélection (2)' })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Sélectionner Yuki · Colin' }).uncheck();
  await page.getByRole('button', { name: 'Envoyer la sélection (1)' }).click();
  await expect(page.getByText('1 rappel envoyé.')).toBeVisible();
  await expect(row(page, 'Zoé · Vidal')).toContainText('Envoyé à');
  await expect(row(page, 'Yuki · Colin')).toContainText('À envoyer');

  await row(page, 'Zoé · Vidal').getByRole('button', { name: 'Renvoyer' }).click();
  const dialog = page.getByRole('dialog', { name: 'Renvoyer le rappel' });
  await expect(dialog).toContainText('a déjà reçu un rappel');
  await dialog.getByRole('button', { name: 'Renvoyer' }).click();
  await expect(dialog).toBeHidden();
  await row(page, 'Zoé · Vidal').getByRole(page.viewportSize().width > 900 ? 'button' : 'link', { name: /Zoé · Vidal/ }).click();
  await expect(page.getByRole('list', { name: 'Rappels envoyés' }).getByRole('listitem')).toHaveCount(2);
});

test("envoi depuis le rendez-vous, mode de rappel du client", async ({ page, isMobile }) => {
  await login(page);
  const day = tuesday(7);
  const client = await book(page, day, { nom: 'Barbier', prenom: 'Lou', animal: 'Ivoire', mobile: '06 39 98 00 61', hour: 10 });
  await page.goto(`/agenda?date=${day}`);
  await page.getByRole('button', { name: /Ivoire · Barbier/ }).click();
  const block = page.getByRole('region', { name: 'Rappel SMS' });
  await expect(block).toContainText('À envoyer');
  // The message is about what is saved
  const activity = page.getByRole('form', { name: 'Rendez-vous' }).getByLabel('Activité');
  await activity.fill('Bain');
  await expect(block.getByRole('button', { name: /^Envoyer/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await page.getByRole('button', { name: /Ivoire · Barbier/ }).click();
  await expect(activity).toHaveValue('Bain');
  await block.getByRole('button', { name: /^Envoyer/ }).click();
  await expect(block).toContainText('Envoyé à');
  await page.getByRole('button', { name: isMobile ? 'Retour' : 'Fermer' }).click();
  await expect(isMobile ? page.getByText('Prévenu') : page.getByRole('img', { name: 'Rappel SMS envoyé' })).toBeVisible();

  await page.goto(`/clients/${client}`);
  await expect(page.getByText('Mobile valide')).toBeVisible();
  const modes = page.getByRole('group', { name: 'Mode de rappel' });
  await expect(modes.getByRole('button', { name: 'À la demande' })).toHaveAttribute('aria-pressed', 'true');
  await modes.getByRole('button', { name: 'Jamais' }).click();
  await expect(modes.getByRole('button', { name: 'Jamais' })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(modes.getByRole('button', { name: 'Jamais' })).toHaveAttribute('aria-pressed', 'true');
});

test('paramètres : aperçu du message, champ inconnu, enregistrement', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/parametres/rappels');
  await expect(page.getByText(/rappel de votre RDV pour Lola/)).toBeVisible();
  const message = page.getByLabel('Message', { exact: true });
  const before = await message.inputValue();
  await message.fill('Bonjour {prenom}');
  await expect(page.getByText(/champ inconnu/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
  await message.fill('Fête : ');
  await page.getByRole('button', { name: 'Insérer animal' }).click();
  await expect(message).toHaveValue('Fête : {animal}');
  await expect(page.getByText('Fete : Lola')).toBeVisible();
  await expect(page.getByText(/11 caractères, 1 SMS/)).toBeVisible();
  await message.fill(before);
  await page.getByLabel('SMS par mois').fill('120');
  // The button is also disabled while saving: only the answer tells that the page can be left
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/api/settings') && r.ok());
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await saved;
  await expect(page.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
  await page.goto('/rappels');
  await expect(page.getByText('120', { exact: true })).toBeVisible();
});
