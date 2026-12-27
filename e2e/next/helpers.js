const { expect } = require('@playwright/test');
const { PASSWORD } = require('../seed');
const { submitPassword, totpCode } = require('../helpers');

const expectSignedIn = (page) => expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeAttached();

async function login(page, username = 'marie', password = PASSWORD) {
  await page.goto('/');
  await submitPassword(page, username, password);
  await expectSignedIn(page);
}

const openAccount = (page) => page.goto('/compte');

async function logout(page) {
  await openAccount(page);
  await page.getByRole('button', { name: 'Déconnexion' }).click();
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
}

module.exports = { expectSignedIn, login, logout, openAccount, submitPassword, totpCode };
