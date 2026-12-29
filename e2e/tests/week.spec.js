// Week on a computer
const { test, expect } = require('@playwright/test');
const { login } = require('./helpers');
const { weekDay } = require('./dates');

test.skip(({ isMobile }) => isMobile, 'computer only');
test.beforeEach(({ page }) => login(page));

const event = (page, text) => page.locator('.rbc-event').filter({ hasText: text });
const form = (page) => page.getByRole('form', { name: 'Rendez-vous' });

// Moves the mouse by steps: react-big-calendar follows the pointer
async function drag(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
}
async function column(page, offset) {
  const box = await page.locator('.rbc-day-slot').nth(offset).boundingBox();
  // Point of an hour (13.5 = 13:30) in the column
  return (hour) => ({ x: box.x + box.width / 2, y: box.y + ((hour - 8) / 10) * box.height + 2 });
}

test('déplacement par glisser-déposer, puis échec : le RDV revient à sa place', async ({ page }) => {
  await page.goto(`/agenda?date=${weekDay(0)}`);
  const [from, to] = [await column(page, 0), await column(page, 2)];
  await expect(event(page, 'Mina · Leroy')).toContainText('8:30');
  const saved = page.waitForResponse((r) => r.request().method() === 'PUT' && r.ok());
  await drag(page, from(8.75), to(13.35));
  await saved;
  await expect(event(page, 'Mina · Leroy')).toContainText('13:00');
  await page.reload();
  await event(page, 'Mina · Leroy').click();
  await expect(form(page).getByLabel('Date')).toHaveValue(weekDay(2));
  await expect(form(page).getByLabel('Fin')).toHaveValue('14:30');
  await form(page).getByRole('button', { name: 'Fermer' }).click();

  await page.route('**/api/appointments/*', (route) => (route.request().method() === 'PUT' ? route.abort() : route.continue()));
  await drag(page, to(13.35), from(8.75));
  await expect(page.getByRole('alert')).toContainText("n'a pas été déplacé");
  await expect(event(page, 'Mina · Leroy')).toContainText('13:00');
});

test('étirement : seule la fin change', async ({ page }) => {
  await page.goto(`/agenda?date=${weekDay(0)}`);
  const at = await column(page, 1);
  const pause = event(page, 'Pause');
  await pause.hover();
  const handle = await pause.locator('.rbc-addons-dnd-resize-ns-anchor').last().boundingBox();
  const saved = page.waitForResponse((r) => r.request().method() === 'PUT' && r.ok());
  await drag(page, { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 }, at(16.1));
  await saved;
  await page.reload();
  await pause.click();
  await expect(form(page).getByLabel('Début')).toHaveValue('12:00');
  await expect(form(page).getByLabel('Fin')).toHaveValue(/^16:(00|15)$/);
});

test('créneau sélectionné à la souris : heures reprises', async ({ page }) => {
  await page.goto(`/agenda?date=${weekDay(0)}`);
  const at = await column(page, 3);
  await drag(page, at(15), at(16.6));
  await expect(form(page).getByLabel('Date')).toHaveValue(weekDay(3));
  await expect(form(page).getByLabel('Début')).toHaveValue('15:00');
  await expect(form(page).getByLabel('Fin')).toHaveValue('16:45');
});

test("RDV pris depuis une fiche client : un clic dans l'agenda le place, animal et saisie gardés", async ({ page }) => {
  await page.goto(`/agenda?date=${weekDay(0)}`);
  await event(page, 'Mina · Leroy').click();
  await form(page).getByRole('link', { name: 'Ouvrir la fiche client' }).click();
  await page.getByRole('button', { name: 'Prendre rendez-vous' }).click();
  await expect(form(page).getByRole('heading', { name: /Mina/ })).toBeVisible();
  await form(page).getByLabel('Activité').fill('Bain sec');
  // Another week, then two clicks: the last one wins
  const [wednesday, thursday, friday] = [await column(page, 2), await column(page, 3), await column(page, 4)];
  const week = page.getByRole('heading', { level: 1 });
  const shown = await week.textContent();
  await page.getByRole('button', { name: 'Semaine suivante' }).click();
  await expect(week).not.toHaveText(shown);
  await expect(form(page).getByLabel('Activité')).toHaveValue('Bain sec');
  for (const [{ x, y }, start, end] of [[thursday(10), '10:00', '11:00'], [friday(14), '14:00', '15:00']]) {
    await page.mouse.click(x, y);
    await expect(form(page).getByLabel('Début')).toHaveValue(start);
    await expect(form(page).getByLabel('Fin')).toHaveValue(end);
    await expect(form(page).getByRole('heading', { name: /Mina/ })).toBeVisible();
    await expect(form(page).getByLabel('Activité')).toHaveValue('Bain sec');
  }
  await form(page).getByRole('button', { name: 'Enregistrer' }).click();
  await expect(form(page)).toBeHidden();
  await expect(event(page, 'Bain sec')).toContainText('Mina · Leroy');
  await expect(event(page, 'Bain sec')).toContainText('14:00');

  // "Nouveau RDV" starts again from an empty form
  await page.mouse.click(wednesday(9).x, wednesday(9).y);
  await form(page).getByLabel('Titre').fill('Pause');
  await page.getByRole('button', { name: 'Nouveau RDV' }).click();
  await page.getByRole('dialog', { name: 'Abandonner la saisie ?' }).getByRole('button', { name: 'Abandonner' }).click();
  await expect(form(page).getByLabel('Titre')).toHaveValue('');
});

test('agenda sans barre de défilement, panneau fermé ou ouvert', async ({ page }) => {
  for (const [width, height] of [[1280, 600], [1366, 650], [1440, 900], [1920, 950]]) {
    await page.setViewportSize({ width, height });
    await page.goto(`/agenda?date=${weekDay(1)}`);
    await expect(event(page, 'Rex')).toBeVisible();
    for (const open of [false, true]) {
      if (open) await event(page, 'Rex').click();
      if (open) await expect(form(page).getByText('Première visite').or(form(page).getByText('Ouvrir la fiche')).first()).toBeAttached();
      const size = `${width}×${height}, panneau ${open ? 'ouvert' : 'fermé'}`;
      const layout = await page.evaluate(() => {
        const { bottom, right } = document.querySelector('.rbc-time-content').getBoundingClientRect();
        const lastHour = [...document.querySelectorAll('.rbc-time-gutter .rbc-timeslot-group')].at(-1).getBoundingClientRect().bottom;
        const scrolling = [...document.querySelectorAll('*')].filter((e) => {
          const { overflowX, overflowY } = getComputedStyle(e);
          return (/auto|scroll/.test(overflowY) && e.scrollHeight > e.clientHeight + 1) || (/auto|scroll/.test(overflowX) && e.scrollWidth > e.clientWidth + 1);
        }).length;
        return { bottom: Math.round(bottom), lastHour: Math.round(lastHour), right: Math.round(right), scrolling, page: [document.documentElement.scrollWidth, document.documentElement.scrollHeight] };
      });
      expect(layout, size).toEqual({ bottom: height, lastHour: height, right: open ? width - 330 : width, scrolling: 0, page: [width, height] });
    }
  }
});

test('clavier : un RDV s\'ouvre avec Entrée, jour férié indiqué', async ({ page }) => {
  await page.goto('/agenda?date=2027-05-06');
  await expect(page.getByText('Ascension')).toBeVisible();
  await page.goto(`/agenda?date=${weekDay(1)}`);
  await event(page, 'Pause').focus();
  await page.keyboard.press('Enter');
  await expect(form(page).getByLabel('Titre')).toHaveValue('Pause');
});

test('RDV finissant après 18:00 : accepté, la semaine s\'étend pour le montrer', async ({ page }) => {
  await page.goto(`/agenda?date=${weekDay(0)}`);
  const hours = page.locator('.rbc-time-gutter .rbc-timeslot-group');
  await expect(hours).toHaveCount(10);
  await page.getByRole('button', { name: 'Nouveau RDV' }).click();
  await form(page).getByLabel('Date').fill(weekDay(4));
  await form(page).getByLabel('Titre').fill('Tardif');
  await form(page).getByLabel('Début').fill('17:30');
  await form(page).getByLabel('Fin').fill('18:30');
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/api/appointments'));
  await form(page).getByRole('button', { name: 'Enregistrer' }).click();
  const { _id } = (await saved).request().postDataJSON();
  await expect(event(page, 'Tardif')).toBeVisible();
  await expect(hours).toHaveCount(11);
  const content = await page.locator('.rbc-time-content').evaluate((e) => e.scrollHeight - e.clientHeight);
  expect(content).toBeLessThanOrEqual(1);
  await page.request.delete(`/api/appointments/${_id}`, { headers: { 'X-Requested-With': 'canicoif' } });
});
