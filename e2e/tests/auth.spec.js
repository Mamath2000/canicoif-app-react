const { test, expect } = require('@playwright/test');
const { PASSWORD } = require('../seed');
const { expectSignedIn, login, submitPassword, totpCode } = require('../helpers');

const openSecurity = (page) => page.getByRole('button', { name: 'Sécurité' }).click();

async function confirmPassword(page) {
  await page.getByLabel('Mot de passe actuel').fill(PASSWORD);
  await page.getByRole('button', { name: 'Continuer' }).click();
}

test('2FA : activation, connexion avec code, appareil de confiance, code de secours, désactivation', async ({ page, browser }, { project }) => {
  const user = `julie-${project.name}`;
  await login(page, user);
  await openSecurity(page);
  await page.getByRole('button', { name: 'Activer' }).click();
  await confirmPassword(page);
  const secret = await page.getByText('saisir cette clé').locator('strong').innerText();
  await page.getByLabel('Code à 6 chiffres').fill(totpCode(secret, -1));
  await page.getByRole('button', { name: 'Activer' }).last().click();
  const codes = (await page.getByLabel('Codes de secours').innerText()).trim().split(/\s+/);
  expect(codes).toHaveLength(10);
  await page.getByRole('button', { name: "J'ai noté les codes" }).click();
  await expect(page.getByText('Codes de secours restants : 10')).toBeVisible();

  // New browser: the code is asked, the device becomes trusted
  const context = await browser.newContext();
  const other = await context.newPage();
  await other.goto('/');
  await submitPassword(other, user);
  await expect(other.getByRole('heading', { name: 'Code de vérification' })).toBeVisible();
  await other.getByRole('textbox', { name: 'Code' }).fill('000000');
  await other.getByRole('button', { name: 'Se connecter' }).click();
  await expect(other.getByRole('alert')).toContainText('Code incorrect');
  await other.getByRole('textbox', { name: 'Code' }).fill(totpCode(secret));
  await expect(other.getByLabel('Faire confiance à cet appareil 30 jours')).toBeChecked();
  await other.getByRole('button', { name: 'Se connecter' }).click();
  await expectSignedIn(other);
  await other.getByTitle('Déconnexion').click();
  await submitPassword(other, user);
  await expectSignedIn(other);
  await context.close();

  // Recovery code from a browser that is not trusted
  await page.getByRole('button', { name: 'Fermer' }).click();
  await page.getByTitle('Déconnexion').click();
  await submitPassword(page, user);
  await page.getByRole('button', { name: 'Code de secours' }).click();
  await page.getByRole('textbox', { name: 'Code de secours' }).fill(codes[0]);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expectSignedIn(page);

  await openSecurity(page);
  await expect(page.getByText('Codes de secours restants : 9')).toBeVisible();
  await page.getByRole('button', { name: 'Désactiver' }).click();
  await confirmPassword(page);
  await expect(page.getByText("Un code du téléphone est demandé")).toBeVisible();
});

test("clé d'accès : ajout puis connexion sans mot de passe", async ({ page }, { project }) => {
  const user = `julie-${project.name}`;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
  await login(page, user);
  await openSecurity(page);
  await page.getByRole('button', { name: 'Ajouter une clé' }).click();
  await page.getByLabel('Nom de la clé').fill('Téléphone de Julie');
  await confirmPassword(page);
  await expect(page.getByText('Téléphone de Julie')).toBeVisible();
  await page.getByRole('button', { name: 'Fermer' }).click();
  await page.getByTitle('Déconnexion').click();
  await page.getByRole('button', { name: "Utiliser l'empreinte ou une clé" }).click();
  await expectSignedIn(page);
});

test('mot de passe oublié : code temporaire, nouveau mot de passe, puis connexion', async ({ page }, { project }) => {
  const user = `paul-${project.name}`;
  await login(page, 'admin');
  await page.getByRole('button', { name: 'Paramètres' }).click();
  const row = page.getByRole('row', { name: user });
  await row.getByRole('button', { name: 'Réinit. mot de passe' }).click();
  const code = (await row.getByText(/Nouveau code : \d{8}/).innerText()).match(/\d{8}/)[0];
  await page.getByRole('button', { name: 'Fermer' }).click();
  await page.getByTitle('Déconnexion').click();

  await submitPassword(page, user, code);
  await page.getByRole('textbox', { name: 'Nouveau mot de passe' }).fill('court');
  await page.getByLabel('Confirmer le mot de passe').fill('court');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByRole('alert')).toContainText('au moins 12 caractères');
  await page.getByRole('textbox', { name: 'Nouveau mot de passe' }).fill('un-nouveau-mot-de-passe');
  await page.getByLabel('Confirmer le mot de passe').fill('un-nouveau-mot-de-passe');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText('Se connecter avec le nouveau')).toBeVisible();
  await submitPassword(page, user, 'un-nouveau-mot-de-passe');
  await expectSignedIn(page);
});

test('paramètres et journal : réservés à l\'admin, refus expliqué', async ({ page }) => {
  await login(page, 'admin');
  await page.getByRole('button', { name: 'Paramètres' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Paramètres' }).click();
  await page.getByLabel(/Double authentification obligatoire/).click();
  await expect(page.getByRole('alert')).toContainText('comptes sans double authentification');
  await page.getByLabel(/Confiance d'un appareil/).fill('60');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
  await page.getByLabel(/Confiance d'un appareil/).fill('30');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await page.getByRole('button', { name: 'Journal' }).click();
  await expect(page.getByRole('cell', { name: 'Paramètres modifiés' }).first()).toBeVisible();
});

test('session révoquée : retour à la connexion', async ({ page }) => {
  await login(page);
  await page.waitForLoadState('networkidle');
  await page.context().clearCookies();
  await page.getByRole('button', { name: 'Sécurité' }).click();
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
});
