import { expect, test, type Locator } from '@playwright/test';
import { journeyStorageKey, worldStorageKey } from '../src/storageKeys';
import { seedJourney } from './journey-fixture';

const hour = 150_000;
const railHead = 'station_aravali_rail_head';
const plateau = 'station_narmada_plateau';
const foothills = 'station_meru_foothills';
const platformWidth = 288;
const platformHeight = 271;
const doorPixels: Record<string, { x: number; y: number }> = {
  [railHead]: { x: 204, y: 84 }, [plateau]: { x: 212, y: 84 }, [foothills]: { x: 252, y: 84 }
};
const completion = {
  id: 'meru-soma-three-pressings', eventId: 'meru-soma-three-pressings', origin: 'woven' as const,
  title: 'The Three Pressings', prose: 'We kept Ila’s vigil.', choiceId: 'kept-vigil', choiceLabel: 'Kept the vigil',
  outcome: 'We completed the Three Pressings.', day: 7, fieldMapId: 'field_map_aravali', art: null
};
const aravali = (seed: string) =>
  `?map=field_map_aravali&at=poi_rail_head&seed=${seed}&door=open&title=skip&firsts=off&events=off`;

test.use({ video: process.env.RAIL_RECORD ? 'on' : 'off' });

async function walkToDoor(platform: Locator, id: string, touch = false) {
  const door = doorPixels[id]!;
  const canvas = platform.locator('canvas');
  const bounds = await canvas.boundingBox();
  expect(bounds).not.toBeNull();
  const position = { x: bounds!.width * door.x / platformWidth, y: bounds!.height * door.y / platformHeight };
  if (touch) await canvas.tap({ position });
  else await canvas.click({ position });
  // Wait for the full routed walk. Recording a software-rendered walk can take over five seconds.
  await expect(platform).toHaveAttribute('data-boarding', 'true', { timeout: 12_000 });
}

test('the saved pressings open the passenger station without replacing the local line', async ({ page }, info) => {
  await seedJourney(page, 'rail-locked', {});
  await seedJourney(page, 'rail-unlocked', { diaryEvents: [completion] });
  const stationAction = page.getByRole('button', { name: 'Enter passenger station' });
  await page.goto(aravali('rail-locked'));
  await expect(page.locator('.place h2')).toHaveText('The Rail-Head', { timeout: 25_000 });
  await expect(stationAction).toHaveCount(0);
  await page.goto(aravali('rail-unlocked'));
  await expect(page.locator('.place h2')).toHaveText('The Rail-Head', { timeout: 25_000 });
  await expect(page.getByRole('button', { name: 'Ride the line' })).toBeVisible();
  await stationAction.click();
  const station = page.getByRole('dialog', { name: 'The Rail-Head' });
  const scene = station.getByRole('application', { name: 'The Rail-Head platform and approach' });
  await expect(scene).toHaveAttribute('data-at', '17,29', { timeout: 25_000 });
  const mapBounds = await scene.boundingBox();
  const controls = await station.locator('#rail-platform-controls').boundingBox();
  expect(controls!.y).toBeGreaterThanOrEqual(mapBounds!.y + mapBounds!.height);
  await scene.focus();
  await page.keyboard.down('ArrowUp');
  try {
    await expect(scene).not.toHaveAttribute('data-at', '17,29');
  } finally {
    await page.keyboard.up('ArrowUp');
  }
  await walkToDoor(scene, railHead);
  await expect(station.getByRole('region', { name: 'Departures' })).toContainText('Departs daily at 06:00');
  await station.getByRole('button', { name: 'View train exterior' }).click();
  await expect(station.getByRole('img', { name: 'Charcoal-fired locomotive coupled to two teak passenger coaches' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('rail-head-station.png') });
  await station.getByRole('button', { name: 'Leave station' }).click();
  await page.reload();
  await expect(stationAction).toBeVisible({ timeout: 25_000 });
});

test('the deployed game ignores the development carriage URL', { tag: '@production-art' }, async ({ page }) => {
  await seedJourney(page, 'rail-production', { diaryEvents: [completion] });
  await page.goto(`${aravali('rail-production')}&rail=review&station=${plateau}`);
  await page.getByRole('button', { name: 'Enter passenger station' }).click({ timeout: 25_000 });
  const station = page.getByRole('dialog', { name: 'The Rail-Head' });
  const scene = station.getByRole('application', { name: 'The Rail-Head platform and approach' });
  await expect(scene).toHaveAttribute('data-at', '17,29', { timeout: 25_000 });
  await expect(scene.locator('canvas')).toHaveAttribute('width', String(platformWidth));
  await expect(station.getByRole('link', { name: 'Open boarding review' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Carriage review' })).toHaveCount(0);
});

if (!process.env.PLAYWRIGHT_PRODUCTION_ART) {
  test.describe('isolated boarding review', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

    test('boards at all three stations and resumes Plateau boarding on reload', async ({ page }, info) => {
      const seed = 'rail-review-party';
      const ordinary = journeyStorageKey(seed);
      const review = journeyStorageKey(seed, 'rail-review');
      await seedJourney(page, 'rail-review-locked', { flags: ['soma:vigil-started'] });
      await seedJourney(page, seed, { diaryEvents: [completion], travelled: 13 * hour, characterId: 'mithra',
        activeExpedition: { kind: 'regional', id: 'meru-soma', phase: 'preparing', revision: 4,
          cargo: { item_prepared_food: 2 }, issued: true },
        expeditionParty: { duties: { varuna: 'leadership', mithra: 'scouting' }, recruits: [
          { id: 'field_map_twins:archery-trainee-1', duty: 'supplies' }, { id: 'field_map_twins:archery-trainee-2', duty: 'archery' }
        ] }, satchel: { item_water_skin: 1 } });
      const saved = (key: string) => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), key);
      await page.goto(`/?rail=review&station=${foothills}&seed=rail-review-locked`);
      await page.getByRole('button', { name: 'Copy journey for review' }).tap();
      await expect(page.getByRole('status')).toContainText('needs the saved Three Pressings');
      await expect(page.getByRole('application')).toHaveCount(0);
      await page.goto(`/?rail=review&station=${plateau}&seed=${seed}`);
      const before = await saved(ordinary);
      await page.getByRole('button', { name: 'Copy journey for review' }).tap();
      await expect(page.getByText(/Departs tomorrow at 18:00 · Wait 23h/)).toBeVisible();
      await expect(page.getByText('Arrives the day after tomorrow at 06:00')).toBeVisible();
      await expect(page.getByText(/Departs today at 20:00 · Wait 1h/)).toBeVisible();
      const boardMeru = page.getByRole('button', { name: 'Board for Meru Foothills Station' });
      await expect(boardMeru).toBeDisabled();
      const scene = page.getByRole('application', { name: 'Plateau Station platform and approach' });
      await expect(scene).toHaveAttribute('data-members',
        'mithra,varuna,field_map_twins:archery-trainee-1,field_map_twins:archery-trainee-2', { timeout: 25_000 });
      await walkToDoor(scene, plateau, true);
      await page.screenshot({ path: info.outputPath('plateau-station-portrait.png') });
      await boardMeru.tap();
      await expect(page.getByRole('heading', { name: 'Carriage review' })).toBeVisible();
      const boarded = await saved(review);
      expect(boarded).toMatchObject({ travelled: 36 * hour, satchel: before.satchel, characterId: before.characterId,
        railJourney: { checkpoint: 0, origin: { id: plateau }, lastStop: { id: plateau } } });
      expect(boarded.railJourney.manifest).toHaveLength(4);
      await page.reload();
      await expect(page.getByText('Boarded at Plateau Station · 18:00')).toBeVisible({ timeout: 25_000 });
      expect(await saved(review)).toEqual(boarded);
      await page.getByRole('button', { name: 'Return to boarding platform' }).tap();
      await expect(scene).toHaveAttribute('data-boarding', 'true', { timeout: 25_000 });
      const returned = await saved(review);
      expect(returned.railJourney).toBeUndefined();
      expect(returned.travelled).toBe(boarded.travelled);
      expect(returned.diaryEvents).toEqual(boarded.diaryEvents);
      expect(returned.satchel).toEqual(boarded.satchel);
      expect(returned.expeditionParty).toEqual(boarded.expeditionParty);
      expect(returned.activeExpedition).toEqual(before.activeExpedition);
      const pick = page.getByLabel('Review station');
      for (const [id, origin, destination] of [
        [foothills, 'Meru Foothills Station', 'The Rail-Head'],
        [railHead, 'The Rail-Head', 'Meru Foothills Station']
      ]) {
        await pick.selectOption(id);
        const platform = page.getByRole('application', { name: `${origin} platform and approach` });
        await expect(platform).toHaveAttribute('data-boarding', 'false', { timeout: 25_000 });
        if (id === foothills) await page.screenshot({ path: info.outputPath('meru-foothills-station.png') });
        await walkToDoor(platform, id, true);
        await page.getByRole('button', { name: `Board for ${destination}` }).tap();
        await expect(page.getByText(`Boarded at ${origin} · 06:00`)).toBeVisible();
        await page.getByRole('button', { name: 'Return to boarding platform' }).tap();
      }
      expect(await saved(ordinary)).toEqual(before);
      const bakes = await page.evaluate(({ ordinaryKey, reviewKey }) =>
        [localStorage.getItem(ordinaryKey), localStorage.getItem(reviewKey)],
      { ordinaryKey: worldStorageKey(seed, 'field_map_meru_foothills'),
        reviewKey: worldStorageKey(seed, 'field_map_meru_foothills', 'rail-review') });
      expect(bakes[0]).toBeNull();
      expect(bakes[1]).not.toBeNull();
    });
  });
}
