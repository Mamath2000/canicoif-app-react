const { test, expect } = require('@playwright/test');
const { PASSWORD } = require('../seed');
const { expectSignedIn, login, logout, openAccount, submitPassword, totpCode } = require('./helpers');

async function confirmPassword(page) {
  await page.getByLabel('Mot de passe actuel').fill(PASSWORD);
  await page.getByRole('button', { name: 'Continuer' }).click();
}

test('2FA : activation, connexion avec code, appareil de confiance, code de secours, désactivation', async ({ page, browser }, { project }) => {
  const user = `julie-${project.name}`;
  await login(page, user);
  await openAccount(page);
  await page.getByRole('button', { name: 'Activer' }).click();
  await confirmPassword(page);
  const secret = await page.getByText('saisir cette clé').locator('strong').innerText();
  await page.getByLabel('Code à 6 chiffres').fill(totpCode(secret, -1));
  await page.getByRole('button', { name: 'Activer' }).last().click();
  const items = page.getByRole('list', { name: 'Codes de secours' }).getByRole('listitem');
  await expect(items).toHaveCount(10);
  const codes = await items.allInnerTexts();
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
  await other.getByRole('button', { name: 'Se connecter' }).click();
  await expect(other.getByText('Faire confiance à cet appareil pendant 30 jours ?')).toBeVisible();
  await other.getByRole('button', { name: 'Oui' }).click();
  await expectSignedIn(other);
  await logout(other);
  await submitPassword(other, user);
  await expectSignedIn(other);
  await context.close();

  // Recovery code from a browser that is not trusted
  await logout(page);
  await submitPassword(page, user);
  await page.getByRole('button', { name: 'Code de secours' }).click();
  await page.getByRole('textbox', { name: 'Code de secours' }).fill(codes[0]);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.getByRole('button', { name: 'Non' }).click();
  await expectSignedIn(page);

  await openAccount(page);
  await expect(page.getByText('Codes de secours restants : 9.')).toBeVisible();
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
  await openAccount(page);
  await page.getByRole('button', { name: 'Ajouter une clé' }).click();
  await page.getByLabel('Nom de la clé').fill('Téléphone de Julie');
  await confirmPassword(page);
  await expect(page.getByText('Téléphone de Julie')).toBeVisible();
  await logout(page);
  await page.getByRole('button', { name: "Utiliser l'empreinte ou une clé" }).click();
  await expectSignedIn(page);
});

test('mot de passe oublié : code temporaire, nouveau mot de passe, puis connexion', async ({ page }, { project }) => {
  const user = `paul-${project.name}`;
  await login(page, 'admin');
  await page.goto('/parametres/utilisateurs');
  await page.getByRole('listitem', { name: user }).getByRole('button', { name: 'Réinit. mot de passe' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Réinitialiser' }).click();
  const code = (await page.getByRole('alert').getByText(/^\d{8}$/).innerText());
  await logout(page);

  await submitPassword(page, user, code);
  await page.getByLabel('Nouveau mot de passe').fill('court');
  await page.getByLabel('Confirmer le mot de passe').fill('court');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByRole('alert')).toContainText('au moins 12 caractères');
  await page.getByLabel('Nouveau mot de passe').fill('un-nouveau-mot-de-passe');
  await page.getByLabel('Confirmer le mot de passe').fill('un-nouveau-mot-de-passe');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText('Se connecter avec le nouveau')).toBeVisible();
  await submitPassword(page, user, 'un-nouveau-mot-de-passe');
  await expectSignedIn(page);
});

test('paramètres : réservés à l\'admin, refus expliqué, journal', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/parametres/securite');
  await page.getByRole('button', { name: 'Obligatoire' }).click();
  await expect(page.getByRole('alert')).toContainText('comptes sans double authentification');
  await page.getByLabel('Jours').fill('60');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
  await page.getByLabel('Jours').fill('30');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await page.getByRole('link', { name: 'Journal' }).click();
  await expect(page.getByRole('cell', { name: 'Paramètres modifiés' }).first()).toBeVisible();

  await logout(page);
  await submitPassword(page, 'marie');
  await expectSignedIn(page);
  await page.goto('/parametres/securite');
  await expect(page).not.toHaveURL(/parametres/);
});

test('session révoquée : retour à la connexion', async ({ page }) => {
  await login(page);
  await page.waitForLoadState('networkidle');
  await page.context().clearCookies();
  await page.goto('/compte');
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
});
