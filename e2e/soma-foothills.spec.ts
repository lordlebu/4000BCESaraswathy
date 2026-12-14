import { expeditionScreenshot } from './expedition-screenshot';
import { expect, test } from '@playwright/test';
import { journeyStorageKey, seedJourney } from './journey-fixture';
import { step } from './walk';

const map = 'field_map_meru_foothills';
const prepared = { item_prepared_food: 3, item_water_skin: 1, item_reed_mat: 1 };
const recruit = { id: 'field_map_twins:archery-trainee-1' as const, duty: 'supplies' as const };
const secondRecruit = { id: 'field_map_twins:archery-trainee-2' as const, duty: 'archery' as const };
const base = { characterId: 'guyuk', fieldMapId: map,
  expeditionParty: { duties: { varuna: 'leadership' as const, mithra: 'scouting' as const }, recruits: [recruit] } };
const trip = { id: 'meru-soma', kind: 'regional' as const, phase: 'arrived' as const, issued: true, revision: 5, cargo: prepared };
const equipment = (page: import('@playwright/test').Page) => page.evaluate(() =>
  (window as Window & { __walker?: () => { somaCampEquipment: string[] } }).__walker?.().somaCampEquipment.sort() ?? []);
const open = (seed: string) => `/?seed=${seed}&hour=10&door=open&title=skip&firsts=off&events=off`;

test('four-member foot party resumes away from Base Camp and settles a clearing camp exactly once', async ({ page }, info) => {
  const seed = 's3b-foot-camp';
  await seedJourney(page, seed, { ...base, travelled: 500,
    expeditionParty: { ...base.expeditionParty, recruits: [recruit, secondRecruit] },
    activeExpedition: { ...trip, cargo: { ...prepared, item_prepared_food: 4 }, foot: { controller: 'varuna', at: { x: 13, y: 24 }, companions: [
      { id: 'mithra', at: { x: 13, y: 23 }, order: 'follow' },
      { id: recruit.id, at: { x: 12, y: 24 }, order: 'follow' },
      { id: secondRecruit.id, at: { x: 13, y: 25 }, order: 'follow' }
    ] } } });
  await page.goto(open(seed));
  await expect(page.locator('.place h2')).toHaveText('West Path Clearing', { timeout: 25_000 });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const save = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)!), journeyStorageKey(seed));
  await button('Pitch camp').click();
  await expect(page.getByRole('status').filter({ hasText: 'Setting up camp' })).toBeVisible();
  await expect(button('Cancel unfinished activity')).toBeVisible();
  expect(await equipment(page)).toEqual([]);
  await page.reload();
  await expect(page.locator('.place h2')).toHaveText('West Path Clearing', { timeout: 25_000 });
  // Each piece marks different work finishing. A stalled station should fail at that piece,
  // independent of how long Chromium took to draw the preceding walking and setup.
  for (const piece of ['shelter', 'cargo', 'hearth']) {
    await expect.poll(() => equipment(page), { timeout: 20_000, message: `Pitching camp placed the ${piece}` }).toContain(piece);
  }
  await expect(page.getByRole('status').filter({ hasText: 'Camp ready' })).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => equipment(page)).toEqual(['cargo', 'hearth', 'shelter']);
  const beforeMeal = await save();
  const camp = page.getByRole('dialog', { name: 'Camp activities' });
  const activity = async (name: string) => {
    await button('Camp activities').click();
    await camp.getByRole('button', { name, exact: true }).click();
  };
  await activity('Communal meal');
  await expect.poll(async () => (await save()).activeExpedition.revision).toBeGreaterThan(beforeMeal.activeExpedition.revision);
  await expect(page.getByText('Communal meal completed.')).toBeVisible({ timeout: 15_000 });
  const afterMeal = await save();
  expect(afterMeal).toMatchObject({ travelled: beforeMeal.travelled + 75_000,
    activeExpedition: { camp: { ate: true }, cargo: { item_water_skin: 1 } },
    characterId: 'guyuk' });
  expect(afterMeal.activeExpedition.cargo.item_prepared_food).toBeUndefined();
  await activity('Short rest');
  await expect.poll(async () => (await save()).activeExpedition.revision).toBeGreaterThan(afterMeal.activeExpedition.revision);
  await expect.poll(async () => (await save()).activeExpedition.campHistory.rested, { timeout: 15_000 }).toBe(true);
  expect((await save()).travelled).toBe(beforeMeal.travelled + 225_000);
  await expeditionScreenshot(page, info, 'west-foot-camp.png');
  await activity('Pack camp');
  for (const piece of ['hearth', 'cargo', 'shelter']) {
    await expect.poll(() => equipment(page), { timeout: 20_000, message: `Packing camp removed the ${piece}` }).not.toContain(piece);
  }
  await expect.poll(async () => (await save()).activeExpedition.camp).toBeUndefined();
  await expect.poll(() => equipment(page)).toEqual([]);
  await button('Leave').click();
  await button('Party orders').click();
  const orders = page.getByRole('region', { name: 'Party orders' });
  await expect(orders).toBeVisible();
  const actors = (await save()).activeExpedition.foot.companions as { at: { x: number; y: number } }[];
  // These four tiles are navigable in this seed. Choose one that camp packing left unoccupied.
  const moves = [
    ['ArrowRight', { x: 14, y: 24 }], ['ArrowLeft', { x: 12, y: 24 }],
    ['ArrowUp', { x: 13, y: 23 }], ['ArrowDown', { x: 13, y: 25 }]
  ] as const;
  const free = moves.find(([, at]) => !actors.some(actor => actor.at.x === at.x && actor.at.y === at.y))!;
  await step(page, free[0]);
  await expect.poll(async () => (await save()).activeExpedition.foot.at).toEqual(free[1]);
  await expect(orders).toBeVisible();
  await page.reload();
  await page.waitForFunction(({ x, y }) => {
    const walker = (window as Window & { __walker?: () => { x: number; y: number } }).__walker?.();
    return walker?.x === x && walker.y === y;
  }, free[1]);
  await button('Party orders').click();
  await button('Control Mithra').click();
  await expect(page.locator('.stage')).toHaveAttribute('data-traveller', 'mithra');
  expect(await save()).toMatchObject({ characterId: 'guyuk', activeExpedition: { foot: { controller: 'mithra' } } });
});

test('asks before replacing a corrupt checkpoint and preserves the expedition supplies', async ({ page }) => {
  const seed = 's3b-invalid-checkpoint';
  await seedJourney(page, seed, { ...base, travelled: 713, activeExpedition: {
    ...trip, foot: { controller: 'varuna', at: { x: 999, y: 999 }, companions: [
      { id: 'mithra', at: { x: 13, y: 23 }, order: 'hold' },
      { id: recruit.id, at: { x: 12, y: 24 }, order: 'hold' }
    ] }
  } });
  const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)!), journeyStorageKey(seed));
  await page.goto(open(seed));
  const recovery = page.getByRole('dialog', { name: 'Recover the foot party' });
  await expect(recovery).toBeVisible({ timeout: 25_000 });
  expect((await saved()).activeExpedition.foot.at.x).toBe(999);
  await recovery.getByRole('button', { name: 'Regroup at Base Camp' }).click();
  await expect(recovery).not.toBeVisible();
  expect(await saved()).toMatchObject({ travelled: 713, characterId: 'guyuk',
    activeExpedition: { cargo: prepared, foot: { at: { x: 24, y: 28 } } } });
});

test.describe('portrait protected habitat', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('takes one permitted specimen and preserves the spent entitlement on reload', async ({ page }, info) => {
    const seed = 's3b-specimen';
    await seedJourney(page, seed, { ...base, flags: ['soma:specimen-permitted'],
      progress: { rungs: { discovery_meru_western_stalks: 0, discovery_meru_eastern_stalks: 0 },
        words: [], recipes: [], made: [], answered: {}, questions: [] },
      activeExpedition: { ...trip, foot: { controller: 'varuna', at: { x: 38, y: 15 }, companions: [
        { id: 'mithra', at: { x: 38, y: 14 }, order: 'follow' },
        { id: recruit.id, at: { x: 37, y: 15 }, order: 'follow' }
      ] } } });
    await page.goto(open(seed));
    await expect(page.locator('.place h2')).toHaveText('Eastern Foothill Habitat', { timeout: 25_000 });
    await expect.poll(() => page.evaluate(() => (window as Window & {
      __walker?: () => { meru?: { somaPlants: string[] } };
    }).__walker?.().meru?.somaPlants)).toEqual(['poi:poi_meru_east_habitat']);
    await page.getByRole('button', { name: 'Leave', exact: true }).tap();
    await page.getByRole('button', { name: 'Party orders', exact: true }).tap();
    const recipient = page.getByRole('combobox', { name: 'Order recipient', exact: true });
    await expect(recipient).toBeVisible();
    expect((await recipient.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.getByRole('region', { name: 'Party orders' }).getByRole('button', { name: 'Close' }).tap();
    const read = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)!), journeyStorageKey(seed));
    const camera = () => page.evaluate(() => {
      const { x, y, cell, screen } = (window as unknown as { __walker: () => {
        x: number; y: number; cell: number; screen: { x: number; y: number };
      } }).__walker();
      return { x, y, cell, screen };
    });
    const before = await read();
    let framing = await camera();
    let settledSamples = 0;
    await expect.poll(async () => {
      const current = await camera();
      const drift = Math.hypot(current.screen.x - framing.screen.x, current.screen.y - framing.screen.y);
      framing = current;
      settledSamples = drift < 0.25 ? settledSamples + 1 : 0;
      return settledSamples;
    }, { timeout: 15_000, intervals: [250] }).toBeGreaterThanOrEqual(3);
    const detailsEntry = page.getByRole('button', { name: 'Expedition details', exact: true });
    for (const action of await page.locator('.field-dock .tile-actions-rail button').all()) {
      await expect(action).toBeInViewport({ ratio: 1 });
    }
    await detailsEntry.tap();
    const details = page.getByRole('dialog', { name: 'Soma expedition details' });
    await expect(details).toBeVisible();
    await page.keyboard.press('Equal');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    await expect(detailsEntry).toBeFocused();
    const after = await camera();
    expect(after).toMatchObject({ x: framing.x, y: framing.y, cell: framing.cell });
    expect(Math.hypot(after.screen.x - framing.screen.x, after.screen.y - framing.screen.y)).toBeLessThan(1);
    expect(await read()).toMatchObject({ fieldMapId: before.fieldMapId, characterId: before.characterId,
      activeExpedition: before.activeExpedition, travelled: before.travelled, progress: before.progress,
      satchel: before.satchel, flags: before.flags });
    await page.getByRole('button', { name: 'Soma fieldwork', exact: true }).tap();
    const plate = page.getByRole('img', { name: 'Botanical study of Soma’s jointed stems and red cone' });
    await expect.poll(() => plate.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(512);
    await page.screenshot({ path: info.outputPath('mobile-fieldwork.png') });
    await page.getByRole('button', { name: 'Collect one stalk', exact: true }).tap();
    await expect(page.getByText('One specimen has already been taken.')).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'Soma fieldwork', exact: true }).tap();
    await expect(page.getByText('One specimen has already been taken.')).toBeVisible();
    const save = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), journeyStorageKey(seed));
    expect(save.satchel.material_soma_stalk).toBe(1);
    expect(save.characterId).toBe('guyuk');
    await page.getByRole('dialog', { name: 'Soma fieldwork' }).getByRole('button', { name: 'Close', exact: true }).tap();
    const icon = page.locator('.satchel-held img[src*="material_soma_stalk"]');
    await expect.poll(() => icon.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(13);
  });
});
