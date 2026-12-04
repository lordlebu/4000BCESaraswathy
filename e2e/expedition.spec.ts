import { writeFile } from 'node:fs/promises';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { journeyStorageKey, seedJourney } from './journey-fixture';

const recording = process.env.PINAKA_RECORD_VIDEO === '1';
test.use({ video: recording ? 'on' : 'off' });
const flags = ['met:npc_enkidu', 'recruited:npc_enkidu', 'companion:npc_enkidu'];
const seed = 'expedition-travel';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const saved = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key)!), journeyStorageKey(seed));
const enter = async (page: Page, extra = {}, beforeEntry?: () => Promise<void>) => {
  await seedJourney(page, seed, { characterId: 'mithra', fieldMapId: 'field_map_twins', flags, ...extra });
  await page.goto(`?map=field_map_twins&seed=${seed}&door=open&title=skip&events=off&firsts=off&hour=12&at=19,17`);
  await beforeEntry?.();
  await button(page, 'Enter Archery Ground').click({ timeout: 45_000 });
  await button(page, 'Expedition party').click();
};

const capture = async (page: Page, info: TestInfo, name: string) => {
  const path = info.outputPath(`${name}.png`);
  await page.screenshot({ path });
  await info.attach(name, { path, contentType: 'image/png' });
};

test.describe('desktop workshop expedition', () => {
  test('camps, meals, rests and reloads before delivering and returning', async ({ page }, info) => {
    test.setTimeout(240_000);
    const started = Date.now();
    const chapters: Record<string, number> = {};
    const mark = (name: string) => { chapters[name] = (Date.now() - started) / 1000; };
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (/has no frame|texture .*not found/i.test(message.text())) errors.push(message.text());
    });
    await enter(page, { satchel: { material_reed_fibre: 3 } });
    await button(page, 'Form expedition party').click();
    const roster = page.getByRole('region', { name: 'Expedition party' });
    const candidates = roster.getByRole('group', { name: 'Available to invite' });
    const recruited = (await candidates.getByRole('button').first().innerText()).trim();
    await candidates.getByRole('button').first().click();
    await button(page, 'Invite to expedition').click();
    await button(page, 'Prepare expedition').click();
    const prep = page.getByRole('region', { name: 'Expedition preparation' });
    await expect(prep).toContainText(recruited);
    await expect(prep).toContainText('Deliver a unit of clay to the workshop.');
    mark('preparation');
    await expect(button(page, 'Depart')).toBeDisabled();
    await button(page, 'Issue starter supplies').click();
    for (const label of ['prepared food', 'prepared food', 'prepared food', 'water skin', 'reed mat', 'delivery clay']) {
      await button(page, `Load ${label}`).click();
    }
    await expect(button(page, 'Depart')).toBeEnabled();
    await button(page, 'Depart').click();
    await expect(page.getByTestId('cart-state')).toHaveText('Halted', { timeout: 15_000 });
    await button(page, 'Party and orders').click();
    await expect(page.getByRole('list', { name: 'Travelling party' })).toContainText(recruited);
    await button(page, 'Continue journey').click();
    await expect(page.getByTestId('expedition-progress')).toContainText('checkpoint 1 /');
    mark('departure');
    await button(page, 'Halt').click();
    await expect(page.getByTestId('cart-state')).toHaveText('Halted');
    await capture(page, info, 'gorur-gari-gameplay');
    await button(page, 'Party and orders').click();
    await button(page, 'Halt at campsite').click();
    await expect(page.getByTestId('camp-status')).toContainText('Halted at campsite', { timeout: 45_000 });
    const checkpoint = (await saved(page)).activeExpedition.checkpoint;
    await button(page, 'Make camp').click();
    mark('make-camp');
    await expect(page.getByTestId('camp-status')).toContainText('Camp established', { timeout: 30_000 });
    mark('camp-established');
    await capture(page, info, 'expedition-camp-daylight');
    await button(page, 'Party and orders').click();
    const members = page.getByRole('list', { name: 'Travelling party' });
    await expect(members).toContainText('Keeping watch');
    // The meal's seated pose is brief. Observe the open roster before starting it and keep
    // evidence of the live status even if the browser has finished the meal by the next assertion.
    await members.evaluate(list => {
      const observer = new MutationObserver(() => {
        if (!Array.from(list.querySelectorAll('li p')).some(row => /· Sharing a meal$/.test(row.textContent ?? ''))) return;
        list.dataset.mealObserved = 'true';
        observer.disconnect();
      });
      observer.observe(list, { childList: true, characterData: true, subtree: true });
    });
    const beforeMeal = (await saved(page)).travelled;
    await button(page, 'Communal meal').click();
    mark('meal');
    await expect(members).toHaveAttribute('data-meal-observed', 'true', { timeout: 25_000 });
    await capture(page, info, 'expedition-camp-meal');
    await button(page, 'Party and orders').click();
    await expect(page.getByTestId('camp-status')).toContainText('Communal meal completed', { timeout: 25_000 });
    await expect(page.getByText(/more prepared meals?/)).toHaveCount(0);
    expect((await saved(page)).travelled - beforeMeal).toBe(75_000);
    expect((await saved(page)).activeExpedition.cargo.item_prepared_food).toBeUndefined();
    const beforeRest = (await saved(page)).travelled;
    await button(page, 'Short rest').click();
    await expect(page.getByTestId('camp-status')).toContainText('Resting together');
    await expect(page.getByTestId('camp-status')).toContainText('Camp established', { timeout: 25_000 });
    expect((await saved(page)).travelled - beforeRest).toBe(150_000);

    await page.reload();
    await button(page, 'Resume expedition').click({ timeout: 45_000 });
    // The click only requests the scene. Use the same readiness barrier as first departure.
    await expect(page.getByTestId('cart-state')).toHaveText('Halted', { timeout: 15_000 });
    await expect(page.getByTestId('expedition-progress')).toContainText(`checkpoint ${checkpoint} /`);
    mark('resumed');
    await expect(page.getByTestId('camp-status')).toContainText('Camp established');
    await expect(page.getByTestId('camp-status')).toContainText('Communal meal completed');
    await expect(button(page, 'Communal meal')).toHaveCount(0);
    await expect(page.getByLabel('Expedition cargo')).toContainText('Delivery clay 1');
    expect((await saved(page)).travelled - beforeRest).toBe(150_000);
    await button(page, 'Pack camp').click();
    mark('pack-camp');
    await expect(page.getByTestId('camp-status')).toContainText('Ready to depart', { timeout: 30_000 });
    await button(page, 'Continue journey').click();
    mark('depart-camp');
    await button(page, 'Deliver clay').click({ timeout: 55_000 });
    await expect(page.getByRole('status').filter({ hasText: 'Clay delivered' })).toBeVisible();
    expect((await saved(page)).activeExpedition.delivered).toBe(true);
    const workshop = info.outputPath('earthen-workshop.png');
    await page.screenshot({ path: workshop });
    await info.attach('earthen-workshop', { path: workshop, contentType: 'image/png' });
    await button(page, 'Return').click();
    mark('return');
    await expect(button(page, 'Enter Archery Ground')).toBeVisible({ timeout: 55_000 });
    mark('safe-return');
    await expect(page.locator('.stage')).toHaveAttribute('data-traveller', 'mithra');
    expect(await saved(page)).toMatchObject({
      characterId: 'mithra', flags: expect.arrayContaining(flags),
      activeExpedition: { phase: 'returned', issued: true, delivered: true, cargo: {} },
      satchel: { material_reed_fibre: 3, item_water_skin: 1, item_reed_mat: 1 }
    });
    expect((await saved(page)).satchel.material_river_clay).toBeUndefined();
    expect((await saved(page)).satchel.item_prepared_food).toBeUndefined();
    const memories = () => saved(page).then(journey => journey.diaryEvents.filter((entry: { eventId: string }) =>
      entry.eventId === 'harappa-workshop-return'));
    expect(await memories()).toEqual([expect.objectContaining({ choiceId: 'delivered',
      outcome: expect.stringContaining('We shared a meal.') })]);
    await page.reload();
    await expect(button(page, 'Enter Archery Ground')).toBeVisible({ timeout: 45_000 });
    expect(await memories()).toHaveLength(1);
    if (recording) await writeFile(info.outputPath('camp-chapters.json'), JSON.stringify(chapters));
    expect(errors).toEqual([]);
  });
});

test.describe('portrait workshop expedition', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('keeps cart commands and direct companion controls reachable', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await enter(page, {
      expeditionParty: { duties: { varuna: 'leadership', mithra: 'scouting' }, recruits: [] },
      satchel: { item_prepared_food: 2, item_water_skin: 1, item_reed_mat: 1, material_river_clay: 1 },
      activeExpedition: {
        id: 'unavailable-definition', vehicle: 'unavailable-transport', origin: 'missing-origin',
        destination: 'missing-destination', phase: 'preparing', route: [], checkpoint: 0,
        cargo: { material_reed_fibre: 2 }, issued: true, delivered: false
      }
    }, async () => {
      await button(page, 'Map').tap();
      await button(page, 'Recover expedition cargo').tap();
      await expect(button(page, 'Recover expedition cargo')).toHaveCount(0);
      expect(await saved(page)).toMatchObject({
        activeExpedition: { phase: 'returned', issued: true, cargo: {} },
        satchel: { material_reed_fibre: 2 }, diaryEvents: []
      });
      await page.getByRole('dialog', { name: 'Map and journey' }).getByRole('button', { name: 'Close', exact: true }).tap();
    });
    await button(page, 'Prepare expedition').tap();
    await expect(page.getByRole('region', { name: 'Expedition preparation' })).toContainText('Gorur Gari');
    await expect(button(page, 'Issue starter supplies')).toHaveCount(0);
    for (const label of ['prepared food', 'prepared food', 'water skin', 'reed mat', 'delivery clay']) {
      await button(page, `Load ${label}`).tap();
    }
    await button(page, 'Depart').tap();
    await expect(page.getByTestId('cart-state')).toHaveText('Halted', { timeout: 15_000 });
    await button(page, 'Party and orders').tap();
    await page.getByRole('combobox', { name: 'Travel controller' }).selectOption('mithra');
    await expect(button(page, 'Move north')).toBeInViewport();
    await button(page, 'Move north').tap();
    await page.getByRole('combobox', { name: 'Travel order recipient' }).selectOption('all');
    await page.getByRole('combobox', { name: 'Travel order', exact: true }).selectOption('regroup');
    await expect(page.getByRole('list', { name: 'Travelling party' })).toContainText('In control');
    await page.getByRole('combobox', { name: 'Travel controller' }).selectOption('');
    await button(page, 'Party and orders').tap();
    await button(page, 'Halt at campsite').tap();
    await expect(page.getByTestId('camp-status')).toContainText('Halted at campsite', { timeout: 40_000 });
    await button(page, 'Make camp').tap();
    await expect(button(page, 'Cancel camp setup')).toBeInViewport();
    await button(page, 'Cancel camp setup').tap();
    await expect(page.getByTestId('camp-status')).toContainText('Ready to depart');
    await button(page, 'Make camp').tap();
    await expect(page.getByTestId('camp-status')).toContainText('Camp established', { timeout: 30_000 });
    await expect(button(page, 'Communal meal')).toBeInViewport();
    await expect(button(page, 'Pack camp')).toBeInViewport();
    await capture(page, info, 'expedition-camp-portrait');
    await button(page, 'Party and orders').tap();
    await page.getByRole('combobox', { name: 'Travel order recipient' }).selectOption('all');
    await page.getByRole('combobox', { name: 'Travel order', exact: true }).selectOption('hold');
    await page.getByRole('combobox', { name: 'Travel order', exact: true }).selectOption('resume-duties');
    await expect(page.getByRole('list', { name: 'Travelling party' })).toContainText('Keeping watch');
    await capture(page, info, 'expedition-camp-portrait-orders');
    await page.getByRole('combobox', { name: 'Travel order', exact: true }).selectOption('hold');
    await button(page, 'Pack camp').tap();
    await expect(page.getByTestId('camp-status')).toContainText('Waiting for an available companion');
    await button(page, 'Pack and regroup').tap();
    await expect(page.getByTestId('camp-status')).toContainText('Ready to depart');
    await expect(button(page, 'Continue journey')).toBeEnabled();
    expect(errors).toEqual([]);
  });
});
