// Accessibility of each screen: automatic WCAG AA rules (contrast, names, roles…), and size of the touch targets
const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const { login } = require('./helpers');
const { weekDay } = require('./dates');

async function check(page, screen) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect.soft(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 4).map((n) => `${n.target} ${n.any[0]?.message || ''}`).join(' | ')}`), screen).toEqual([]);
}

// Controls smaller than 44 px, except the links inside a text and the columns of a chart, as wide as the screen allows
const smallTargets = (page) => page.evaluate(() => [...document.querySelectorAll('button, a, input, select, [role=button]')]
  .filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: false }) && !e.closest('[aria-hidden=true]') && !e.closest('p, [data-chart]'))
  .map((e) => {
    // The frame of a field and the label of a checkbox are part of the target
    const target = e.closest('.MuiOutlinedInput-root') || (e.type === 'checkbox' && e.closest('label')) || e;
    const { width, height } = target.getBoundingClientRect();
    return { name: e.getAttribute('aria-label') || e.textContent || e.id, width: Math.round(width), height: Math.round(height) };
  })
  .filter(({ width, height }) => width > 0 && (height < 44 || width < 32)));

test('écrans conformes, sur chaque page', async ({ page, isMobile }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
  await check(page, 'connexion');
  await login(page, 'admin');
  const day = weekDay(1);
  await page.goto('/parametres/utilisateurs');
  await page.getByRole('checkbox', { name: 'Statistiques pour admin' }).click();
  await expect(page.getByRole('link', { name: /^Stat/ })).toBeVisible();
  const screens = {
    statistiques: '/statistiques',
    agenda: `/agenda?date=${day}`,
    'nouveau rendez-vous': `/agenda?date=${day}&rdv=nouveau`,
    clients: '/clients?nom=dupont',
    animaux: '/animaux',
    rappels: `/rappels?jour=${day}`,
    compte: '/compte',
    ...Object.fromEntries(['salon', 'rappels', 'utilisateurs', 'securite', 'journal'].map((s) => [`paramètres, ${s}`, `/parametres/${s}`])),
  };
  for (const [screen, url] of Object.entries(screens)) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await check(page, screen);
    if (isMobile) expect.soft(await smallTargets(page), screen).toEqual([]);
  }
  await page.goto('/clients?nom=dupont');
  await page.getByRole('link', { name: /Serge Dupont/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Serge Dupont' })).toBeVisible();
  await check(page, 'fiche client');
  if (isMobile) expect.soft(await smallTargets(page), 'fiche client').toEqual([]);
  await page.getByRole('button', { name: 'Ajouter un animal' }).click();
  await expect(page.getByRole('dialog', { name: 'Nouvel animal' })).toBeVisible();
  await page.waitForTimeout(300); // opening animation: the colours are not final
  await check(page, 'nouvel animal');
});
