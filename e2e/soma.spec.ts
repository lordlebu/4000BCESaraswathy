import { expect, test, type Page } from '@playwright/test';
import { journeyStorageKey, seedJourney } from './journey-fixture';
import type { Journey } from '../src/save';

const aravali = 'field_map_aravali';
const meru = 'field_map_meru_foothills';
const legTime = 18_000_000;
const open = (seed: string) => `/?seed=${seed}&map=${aravali}&at=poi_rail_head&hour=20&door=open&title=skip&firsts=off&events=off`;
type Walker = { x: number; y: number; travelled: number; somaMembers: string[]; meru: { art: string } | null; moving: boolean };
const walker = (page: Page) => page.evaluate(() =>
  (window as Window & { __walker?: () => Walker }).__walker?.());
const read = (page: Page, seed: string): Promise<Journey> =>
  page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}') as Journey, journeyStorageKey(seed));
const place = (page: Page) => page.locator('.place h2');

test('Ila’s expedition settles both narrated legs once across reloads', async ({ page }, info) => {
  const seed = 'soma-desktop';
  await page.clock.setFixedTime(new Date(2026, 0, 1, 22));
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await seedJourney(page, seed, { characterId: 'guyuk', fieldMapId: aravali, discovered: ['0,0'],
    flags: ['unrelated-story'], travelled: 200, satchel: { item_prepared_food: 3, item_water_skin: 1, item_reed_mat: 1 },
    expeditionParty: { duties: { varuna: 'supplies', mithra: 'leadership' },
      recruits: [{ id: 'field_map_twins:archery-trainee-1', duty: 'scouting' }] } });
  const reviewSeed = `meru-review:${seed}`;
  await seedJourney(page, reviewSeed, { fieldMapId: meru, discovered: ['2,2'], satchel: { item_reed_mat: 8 }, travelled: 800 });
  await page.goto(open(seed));
  await expect(place(page)).toHaveText('The Rail-Head', { timeout: 25_000 });
  const review = await read(page, reviewSeed);
  await page.getByRole('button', { name: /Ila.*apothecary/i }).click();
  await page.getByRole('button', { name: 'Ask about Mount Meru' }).click();
  await expect(page.getByText('Start at Base Camp.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Defer the invitation' }).click();
  expect((await read(page, seed)).flags).toEqual(['unrelated-story']);
  await page.getByRole('button', { name: /Ila.*apothecary/i }).click();
  await page.getByRole('button', { name: 'Accept the expedition' }).click();
  await expect.poll(async () => (await read(page, seed)).flags).toContain('soma:invitation-accepted');
  expect((await read(page, seed)).activeExpedition).toBeUndefined();
  // Ila has arrived by evening. Review the assembly and headquarters in daylight.
  await page.goto(open(seed).replace('hour=20', 'hour=10'));
  await page.getByRole('button', { name: 'Prepare the Soma expedition' }).click();
  const prep = page.getByRole('dialog', { name: 'The Soma Expedition' });
  await expect(prep.getByRole('list', { name: 'Expedition members' }).getByRole('listitem')).toHaveCount(3);
  await expect(prep.getByRole('button', { name: 'Confirm departure' })).toBeDisabled();
  await prep.getByRole('button', { name: 'Commit prepared food', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Resume Soma preparation' }).click();
  await expect(prep.getByTestId('item_prepared_food')).toContainText('1 / 3');
  for (let i = 0; i < 2; i++) await prep.getByRole('button', { name: 'Commit prepared food', exact: true }).click();
  await prep.getByRole('button', { name: 'Commit water skin', exact: true }).click();
  await expect(prep.getByRole('button', { name: 'Confirm departure' })).toBeEnabled();
  await page.screenshot({ path: info.outputPath('ready-at-rail-head.png') });
  await prep.getByRole('button', { name: 'Confirm departure' }).click();
  const cards = page.getByRole('dialog', { name: 'Soma expedition journey' });
  await expect(cards).toBeVisible();
  expect(await read(page, seed)).toMatchObject({ fieldMapId: aravali, travelled: 200, activeExpedition: { phase: 'outbound' } });
  await page.reload();
  await cards.getByRole('button', { name: 'Continue' }).click();
  await expect(cards.getByText('The party walks south', { exact: false })).toBeVisible();
  // Drop the test's daylight override. The crossing should carry the live regional clock
  // instead of taking its time of day from the wall clock on the incoming map.
  await page.evaluate(() => {
    const url = new URL(location.href);
    url.searchParams.delete('hour');
    history.replaceState(null, '', url);
  });
  await expect.poll(async () => (await read(page, seed)).railClockOrigin).toBeGreaterThan((10 - 6) / 24);
  const departureClock = (await read(page, seed)).railClockOrigin!;
  await cards.getByRole('button', { name: 'Skip' }).click();
  await expect(place(page)).toHaveText('Mount Meru Base Camp', { timeout: 25_000 });
  await expect.poll(async () => (await read(page, seed)).activeExpedition?.phase).toBe('arrived');
  await expect(page.locator('.stage')).toHaveAttribute('data-traveller', 'varuna');
  expect(await read(page, seed)).toMatchObject({ characterId: 'guyuk', fieldMapId: meru, travelled: 200 + legTime,
    activeExpedition: { cargo: { item_prepared_food: 3, item_water_skin: 1 } }, satchel: { item_reed_mat: 1 } });
  expect((await read(page, seed)).railClockOrigin).toBeCloseTo(departureClock, 2);
  const details = page.getByRole('dialog', { name: 'Soma expedition details' });
  await expect(details).toHaveCount(0);
  await expect.poll(() => walker(page)).toMatchObject({ x: 24, y: 28, meru: { art: 'meru:foothills-art' }, somaMembers: [
    'mithra', 'field_map_twins:archery-trainee-1'
  ] });
  await page.screenshot({ path: info.outputPath('base-camp-party.png') });
  await page.reload();
  await expect(place(page)).toHaveText('Mount Meru Base Camp', { timeout: 25_000 });
  await expect(cards.locator('[data-card]')).toHaveAttribute('data-card', 'arrive');
  await cards.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Expedition details', exact: true }).click();
  await details.getByRole('button', { name: 'Confirm return to The Rail-Head' }).click();
  await expect(cards).toBeVisible();
  await page.reload();
  await cards.getByRole('button', { name: 'Continue' }).click();
  await page.reload();
  await expect(cards.locator('[data-card]')).toHaveAttribute('data-card', 'road', {timeout:25000});
  await cards.getByRole('button', { name: 'Arrive', exact: true }).click();
  await expect(place(page)).toHaveText('The Rail-Head', { timeout: 25_000 });
  await expect(page.locator('.stage')).toHaveAttribute('data-traveller', 'guyuk');
  await expect.poll(async () => (await read(page, seed)).activeExpedition?.phase).toBe('returned');
  await expect(cards.locator('[data-card]')).toHaveAttribute('data-card', 'arrive');
  await cards.getByRole('button', { name: 'Continue' }).click();
  const returned = await read(page, seed);
  expect(returned).toMatchObject({ characterId: 'guyuk', fieldMapId: aravali, travelled: 200 + 2 * legTime,
    activeExpedition: { issued: false, cargo: {} }, satchel: { item_reed_mat: 1, item_water_skin: 1, item_prepared_food: 3 },
    expeditionParty: { duties: { varuna: 'supplies', mithra: 'leadership' } } });
  expect(returned.flags).toEqual(expect.arrayContaining(['soma:returned-incomplete', 'unrelated-story']));
  expect(returned.discovered).toContain('0,0');
  expect(returned.somaFog?.[meru]?.length).toBeGreaterThan(0);
  expect(returned.diaryEvents).toEqual([]);
  await page.reload();
  await expect(place(page)).toHaveText('The Rail-Head', { timeout: 25_000 });
  expect(await read(page, seed)).toMatchObject({ travelled: returned.travelled, satchel: returned.satchel });
  expect(await read(page, reviewSeed)).toEqual(review);
  expect(errors).toEqual([]);
});

test.describe('portrait preparation', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test('forms the core pair, conserves starter supplies and closes the Meru URL shortcut', async ({ page }, info) => {
    const seed = 'soma-touch';
    await seedJourney(page, seed, { fieldMapId: aravali, flags: ['soma:invitation-accepted'], characterId: 'mithra' });
    await page.goto(`/?seed=${seed}&map=${meru}&at=poi_rail_head&hour=10&door=open&title=skip&events=off&firsts=off`);
    await expect(place(page)).toHaveText('The Rail-Head', { timeout: 25_000 });
    expect((await walker(page))?.meru).toBeNull();
    await page.getByRole('button', { name: 'Prepare the Soma expedition' }).tap();
    const prep = page.getByRole('dialog', { name: 'The Soma Expedition' });
    await expect(prep.getByRole('listitem')).toHaveCount(2);
    await prep.getByRole('button', { name: 'Issue starter supplies' }).tap();
    await prep.getByRole('button', { name: 'Commit prepared food', exact: true }).tap();
    await expect(prep.getByTestId('item_prepared_food')).toContainText('1 / 2');
    const sheet = prep.locator('.soma-preparation');
    await expect(sheet).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    expect((await prep.getByRole('button', { name: 'Cancel preparation' }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: info.outputPath('portrait-soma-preparation.png') });
    await prep.getByRole('button', { name: 'Cancel preparation' }).tap();
    await expect.poll(async () => (await read(page, seed)).satchel.item_prepared_food).toBe(2);
    await page.getByRole('button', { name: 'Prepare the Soma expedition' }).tap();
    await expect(prep.getByRole('button', { name: 'Issue starter supplies' })).toHaveCount(0);
    await expect(prep.getByRole('button', { name: 'Confirm departure' })).toBeDisabled();
  });
});
