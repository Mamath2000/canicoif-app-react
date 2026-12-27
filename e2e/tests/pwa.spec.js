// Installable application, that keeps no client data on the device
const { test, expect } = require('@playwright/test');
const { login } = require('./helpers');

test('manifeste, page sans réseau, aucune donnée gardée sur l\'appareil', async ({ page, context }) => {
  await login(page);
  const manifest = await page.evaluate(() => fetch(document.querySelector('link[rel=manifest]').href).then((r) => r.json()));
  expect(manifest).toMatchObject({ display: 'standalone', start_url: '/agenda' });
  for (const { src, sizes } of manifest.icons) {
    const size = await page.evaluate(async (url) => { const image = await createImageBitmap(await (await fetch(url)).blob()); return `${image.width}x${image.height}`; }, src);
    expect(size, src).toBe(sizes);
  }

  // Pages with client data, with the service worker in control
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.goto('/clients?nom=dupont');
  await page.getByRole('link', { name: /Serge Dupont/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Serge Dupont' })).toBeVisible();
  await page.goto('/agenda');
  const stored = await page.evaluate(async () => {
    const urls = [];
    for (const name of await caches.keys()) urls.push(...(await (await caches.open(name)).keys()).map((r) => new URL(r.url).pathname));
    return { urls, local: { ...localStorage }, databases: (await indexedDB.databases()).length, api: (await fetch('/api/banner', { headers: { 'X-Requested-With': 'canicoif' } })).headers.get('Cache-Control') };
  });
  expect(stored).toEqual({ urls: ['/offline.html'], local: {}, databases: 0, api: 'no-store' });

  await context.setOffline(true);
  await page.goto('/agenda');
  await expect(page.getByRole('heading', { name: 'Pas de connexion' })).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Dupont');
  await context.setOffline(false);
  await page.getByRole('link', { name: 'Réessayer' }).click();
  await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeAttached();
});
