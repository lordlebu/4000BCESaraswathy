import { expect, test, type Page } from '@playwright/test';
import { journeyStorageKey, seedJourney } from './journey-fixture';
import type { Journey } from '../src/save';

const aravali = 'field_map_aravali';
const meru = 'field_map_meru_foothills';
const open = (seed: string) => `/?seed=${seed}&map=${aravali}&at=poi_rail_head&hour=20&door=open&title=skip&firsts=off&events=off`;
const read = (page: Page, seed: string): Promise<Journey> =>
  page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}') as Journey, journeyStorageKey(seed));
const place = (page: Page) => page.locator('.place h2');

test('Ila’s expedition uses the public platform without provisioning', async ({ page }, info) => {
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
  await page.getByRole('button', {name:'Enter passenger station'}).click();
  await page.getByRole('button', {name:'Walk to platform'}).click();
  await page.getByRole('button', {name:'Coach door'}).click();
  await expect(page.getByRole('button', {name:'Wait and board next train to Meru Foothills Station'})).toBeEnabled();
  await expect(page.getByRole('button', {name:/Board for Soma|Workshop|Issue starter supplies/})).toHaveCount(0);
  await page.screenshot({path:info.outputPath('ordinary-platform.png')});
  expect((await read(page, seed)).satchel).toEqual({});
  expect(await read(page, reviewSeed)).toEqual(review);
  expect(errors).toEqual([]);
});
