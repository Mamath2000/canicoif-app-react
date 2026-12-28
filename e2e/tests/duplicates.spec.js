// Clients entered twice: message before a creation, flag on the client
const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const { login } = require('./helpers');
const { weekDay } = require('./dates');

test.beforeEach(({ page }) => login(page));

const warning = (page) => page.getByRole('dialog', { name: 'Cette fiche existe peut-être déjà' });
const flag = (page) => page.getByRole('button', { name: 'Doublon possible' });
const heading = (page, name) => page.getByRole('heading', { level: 1, name });

// Written through the API: no message there
async function addClient(page, client, ...animals) {
  const post = async (url, data) => (await page.request.post(url, { data, headers: { 'X-Requested-With': 'canicoif' } })).json();
  const { _id } = await post('/api/clients', client);
  for (const animal of animals) await post('/api/animaux', { espece: 'chien', clientId: _id, ...animal });
  return _id;
}

async function newClientFromAppointment(page, { nom, mobile, animal }) {
  await page.goto(`/agenda?date=${weekDay(3)}&rdv=nouveau`);
  await page.getByRole('form', { name: 'Rendez-vous' }).getByRole('button', { name: 'Nouveau client' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nouveau client' });
  await dialog.getByLabel('Nom', { exact: true }).fill(nom);
  if (mobile) await dialog.getByLabel('Mobile').fill(mobile);
  await dialog.getByLabel("Nom de l'animal").fill(animal);
  await dialog.getByRole('button', { name: 'Créer et associer' }).click();
  return dialog;
}

test('depuis un RDV : animal existant repris, client archivé réactivé', async ({ page }) => {
  const id = await addClient(page, { nom: 'Durault', archive: true }, { nom: 'Jelly', race: 'Berger', tarif: 41 });
  const dialog = await newClientFromAppointment(page, { nom: 'Duraud', animal: 'Gelly' });
  await expect(warning(page)).toContainText('Gelly / Jelly');
  await expect(warning(page)).toContainText('Archivé');
  await page.waitForTimeout(300); // opening animation
  const { violations } = await new AxeBuilder({ page }).include('[role=dialog][aria-labelledby=similar-title]').analyze();
  expect(violations.map((v) => v.id)).toEqual([]);

  // Back to the form with the input, by the button then by the keyboard
  await warning(page).getByRole('button', { name: 'Retour' }).click();
  await expect(dialog.getByLabel('Nom', { exact: true })).toHaveValue('Duraud');
  await dialog.getByRole('button', { name: 'Créer et associer' }).click();
  await expect(warning(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(warning(page)).toBeHidden();
  await expect(dialog).toBeVisible();

  await dialog.getByRole('button', { name: 'Créer et associer' }).click();
  await warning(page).getByRole('button', { name: 'Utiliser Jelly' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('form', { name: 'Rendez-vous' }).getByLabel('Tarif (€)')).toHaveValue('41');
  await page.goto(`/clients/${id}`);
  await expect(page.getByRole('button', { name: 'Archiver' })).toBeVisible();
  await page.goto('/clients?nom=duraud&archives=true');
  await expect(page.getByText('Aucun résultat')).toBeVisible();
});

test('depuis un RDV : même téléphone, animal ajouté à la fiche existante', async ({ page }) => {
  const id = await addClient(page, { nom: 'Lambert', mobile: '0639980031' }, { nom: 'Rio' });
  const dialog = await newClientFromAppointment(page, { nom: 'Berger', mobile: '06 39 98 00 31', animal: 'Praline' });
  await expect(warning(page)).toContainText('même téléphone');
  await warning(page).getByRole('button', { name: 'Ajouter Praline à cette fiche' }).click();
  await expect(dialog).toBeHidden();
  await page.goto(`/clients/${id}`);
  await expect(page.locator('main')).toContainText('Praline');
  await expect(page.locator('main')).toContainText('Rio');
});

test('nouveau client : fiche existante ouverte, ou création quand même', async ({ page }) => {
  await addClient(page, { nom: 'Fontaine', mobile: '0639980032' });
  const create = async () => {
    await page.goto('/clients');
    await page.getByRole('button', { name: 'Nouveau client' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nouveau client' });
    await dialog.getByLabel('Nom', { exact: true }).fill('Rivière');
    await dialog.getByLabel('Mobile').fill('06 39 98 00 32');
    await dialog.getByRole('button', { name: 'Créer' }).click();
  };
  await create();
  await warning(page).getByRole('button', { name: 'Ouvrir cette fiche' }).click();
  await expect(heading(page, 'Fontaine')).toBeVisible();
  await create();
  await warning(page).getByRole('button', { name: 'Créer quand même' }).click();
  await expect(heading(page, 'Rivière')).toBeVisible();
  await expect(flag(page)).toBeVisible();
});

test("ajout d'un animal déjà connu", async ({ page }) => {
  const id = await addClient(page, { nom: 'Garnier' }, { nom: 'Noisette' });
  await addClient(page, { nom: 'Garnié' }, { nom: 'Caramel' });
  await page.goto(`/clients/${id}`);
  await expect(heading(page, 'Garnier')).toBeVisible();
  await expect(flag(page)).toHaveCount(0);
  const add = async (nom) => {
    await page.getByRole('button', { name: 'Ajouter un animal' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nouvel animal' });
    await dialog.getByLabel("Nom de l'animal").fill(nom);
    await dialog.getByRole('button', { name: 'Ajouter' }).click();
  };
  await add('Noisete');
  await expect(warning(page).getByRole('button', { name: 'Ouvrir cette fiche' })).toHaveCount(0); // this client itself
  await warning(page).getByRole('button', { name: 'Ajouter quand même' }).click();
  await expect(page.locator('main')).toContainText('Noisete');
  await add('Caramel');
  await warning(page).getByRole('button', { name: 'Ouvrir cette fiche' }).click();
  await expect(heading(page, 'Garnié')).toBeVisible();
});

test('flag : liste, ouverture, doublon écarté puis rétabli', async ({ page }, { project }) => {
  const one = await addClient(page, { nom: 'Hautebois' }, { nom: 'Cookie' });
  await addClient(page, { nom: 'Hautbois', prenom: 'Léa' }, { nom: 'Cookie' });
  await page.goto(`/clients/${one}`);
  const list = page.getByRole('dialog', { name: 'Fiches similaires' });
  await flag(page).click();
  await expect(list).toContainText('même animal : Cookie');
  await page.waitForTimeout(300); // opening animation
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id} ${v.nodes[0].target}`)).toEqual([]);
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/flag-${project.name}.png` });
  await list.getByRole('link', { name: 'Ouvrir la fiche' }).click();
  await expect(heading(page, 'Léa Hautbois')).toBeVisible();

  // Set aside: the flag gives way to a line, on both clients. The cross brings the flag back.
  await flag(page).click();
  await list.getByRole('button', { name: 'Pas un doublon' }).click();
  await expect(flag(page)).toHaveCount(0);
  await expect(list).toHaveCount(0);
  const setAside = page.getByRole('list', { name: 'Doublons écartés' });
  await setAside.getByRole('link', { name: 'Hautebois' }).click();
  await expect(heading(page, 'Hautebois')).toBeVisible();
  await expect(setAside).toContainText('pas un doublon de Léa Hautbois');
  await expect(flag(page)).toHaveCount(0);
  await setAside.getByRole('button', { name: 'Ne plus écarter Léa Hautbois' }).click();
  await expect(flag(page)).toBeVisible();
  await expect(setAside).toHaveCount(0);
});

test('fusion : choix par tuiles, animal réuni, historique regroupé', async ({ page }, { project }) => {
  const one = await addClient(page, { nom: 'Marchand', mobile: '0639980041', email: 'un@exemple.fr' }, { nom: 'Biscuit', race: 'Caniche', decede: true });
  const two = await addClient(page, { nom: 'Marchant', prenom: 'Zoé', mobile: '0639980042', email: 'deux@exemple.fr', archive: true }, { nom: 'Biscuit', race: 'Caniche' }, { nom: 'Olive' });
  await page.goto('/clients?archives=true&nom=marchan');
  await page.getByLabel('Doublons possibles').click();
  await expect(page.getByRole('list', { name: 'Résultats' }).getByRole('link')).toHaveCount(2);

  await page.goto(`/clients/${one}`);
  await flag(page).click();
  await page.getByRole('dialog', { name: 'Fiches similaires' }).getByRole('button', { name: 'Fusionner' }).click();
  const dialog = page.getByRole('dialog', { name: 'Fusionner deux fiches' });
  const tile = (section, name) => dialog.getByRole('region', { name: section }).getByRole('button', { name, exact: true });
  const chosen = (locator, value) => expect(locator).toHaveAttribute('aria-pressed', String(value));

  // One excludes the other
  await chosen(tile('Email', 'un@exemple.fr'), true);
  await tile('Email', 'deux@exemple.fr').click();
  await chosen(tile('Email', 'un@exemple.fr'), false);
  await chosen(tile('Email', 'deux@exemple.fr'), true);
  // Several at once ; nothing at all
  await expect(dialog.getByRole('region', { name: 'Mobiles' }).getByRole('button', { pressed: true })).toHaveCount(2);
  await tile('Prénom', 'Prénom : laisser vide').click();
  await chosen(tile('Prénom', 'Zoé'), false);
  await chosen(tile('État', 'Active'), true);
  await dialog.getByRole('button', { name: 'Vivant' }).click();
  await expect(dialog.getByRole('status')).toContainText('2 animaux');
  await page.waitForTimeout(300); // opening animation
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id} ${v.nodes[0].target}`)).toEqual([]);
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/merge-${project.name}.png` });

  await dialog.getByRole('button', { name: 'Fusionner' }).click();
  await expect(dialog).toBeHidden();
  await expect(heading(page, 'Marchand')).toBeVisible();
  await expect(flag(page)).toHaveCount(0);
  const file = await (await page.request.get(`/api/clients/${one}?withAnimaux=true`)).json();
  expect(file).toMatchObject({ prenom: '', email: 'deux@exemple.fr', archive: false, mobile: '+33639980041', autresMobiles: [{ numero: '+33639980042' }] });
  expect(file.animaux.map((a) => [a.nom, a.decede]).sort()).toEqual([['Biscuit', false], ['Olive', false]]);
  expect((await page.request.get(`/api/clients/${two}`)).status()).toBe(404);
});
