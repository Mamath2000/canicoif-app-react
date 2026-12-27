const { expect } = require('@playwright/test');
const { TOTP, Secret } = require('otpauth');
const { PASSWORD } = require('./seed');

async function submitPassword(page, username, password = PASSWORD) {
  await page.getByLabel("Nom d'utilisateur").fill(username);
  await page.getByLabel('Mot de passe').fill(password);
  await page.getByRole('button', { name: 'Continuer' }).click();
}

const expectSignedIn = (page) => expect(page.getByTitle('Déconnexion')).toBeVisible();

async function login(page, username = 'marie', password = PASSWORD) {
  await page.goto('/');
  await submitPassword(page, username, password);
  await expectSignedIn(page);
}

// Code for the current time step, or a later one: the server refuses a code already used
const totpCode = (secret, steps = 0) => new TOTP({ secret: Secret.fromBase32(secret) }).generate({ timestamp: Date.now() + steps * 30_000 });

module.exports = { expectSignedIn, login, submitPassword, totpCode };
