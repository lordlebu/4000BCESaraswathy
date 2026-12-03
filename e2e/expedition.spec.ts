import { expect, test, type Page } from '@playwright/test';
import { journeyStorageKey, seedJourney } from './journey-fixture';

const recording = process.env.PINAKA_RECORD_VIDEO === '1';
test.use({ video: recording ? 'on' : 'off' });
const flags = ['met:npc_enkidu', 'recruited:npc_enkidu', 'companion:npc_enkidu'];
const seed = 'expedition-travel';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const saved = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key)!), journeyStorageKey(seed));
const enter = async (page: Page, extra = {}) => {
  await seedJourney(page, seed, { characterId: 'mithra', fieldMapId: 'field_map_twins', flags, ...extra });
  await page.goto(`?map=field_map_twins&seed=${seed}&door=open&title=skip&events=off&firsts=off&at=19,17`);
  await button(page, 'Enter Archery Ground').click({ timeout: 45_000 });
  await button(page, 'Expedition party').click();
};

test.describe('desktop workshop expedition', () => {
  test('loads cargo, travels with the party, reloads and delivers before safe return', async ({ page }, info) => {
    test.setTimeout(210_000);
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
    await button(page, 'Halt').click();
    await expect(page.getByTestId('cart-state')).toHaveText('Halted');
    const checkpoint = (await saved(page)).activeExpedition.checkpoint;
    expect(checkpoint).toBeGreaterThan(0);
    await button(page, 'Regroup party').click();
    const screenshot = info.outputPath('workshop-road.png');
    await page.screenshot({ path: screenshot });
    await info.attach('workshop-road', { path: screenshot, contentType: 'image/png' });
    if (recording) await page.waitForTimeout(850);

    await page.reload();
    await button(page, 'Resume expedition').click({ timeout: 45_000 });
    await expect(page.getByTestId('expedition-progress')).toContainText(`checkpoint ${checkpoint} /`);
    await expect(page.getByTestId('cart-state')).toHaveText('Halted');
    await expect(page.getByLabel('Expedition cargo')).toContainText('Delivery clay 1');
    await button(page, 'Continue journey').click();
    await button(page, 'Deliver clay').click({ timeout: 55_000 });
    await expect(page.getByRole('status').filter({ hasText: 'Clay delivered' })).toBeVisible();
    expect((await saved(page)).activeExpedition.delivered).toBe(true);
    const workshop = info.outputPath('earthen-workshop.png');
    await page.screenshot({ path: workshop });
    await info.attach('earthen-workshop', { path: workshop, contentType: 'image/png' });
    await button(page, 'Return').click();
    await expect(button(page, 'Enter Archery Ground')).toBeVisible({ timeout: 55_000 });
    await expect(page.locator('.stage')).toHaveAttribute('data-traveller', 'mithra');
    expect(await saved(page)).toMatchObject({
      characterId: 'mithra', flags: expect.arrayContaining(flags),
      activeExpedition: { phase: 'returned', issued: true, delivered: true, cargo: {} },
      satchel: { material_reed_fibre: 3, item_prepared_food: 3, item_water_skin: 1, item_reed_mat: 1 }
    });
    expect((await saved(page)).satchel.material_river_clay).toBeUndefined();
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
      satchel: { item_prepared_food: 2, item_water_skin: 1, item_reed_mat: 1, material_river_clay: 1 }
    });
    await button(page, 'Prepare expedition').tap();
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
    const screenshot = info.outputPath('workshop-road-portrait.png');
    await page.screenshot({ path: screenshot });
    await info.attach('workshop-road-portrait', { path: screenshot, contentType: 'image/png' });
    await page.getByRole('combobox', { name: 'Travel controller' }).selectOption('');
    await button(page, 'Party and orders').tap();
    await button(page, 'Continue journey').tap();
    await expect(page.getByTestId('expedition-progress')).toContainText('checkpoint 1 /');
    await button(page, 'Return').tap();
    await expect(button(page, 'Enter Archery Ground')).toBeVisible({ timeout: 25_000 });
    expect(errors).toEqual([]);
  });
});
