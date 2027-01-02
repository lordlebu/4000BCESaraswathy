import { expeditionScreenshot } from './expedition-screenshot';
import { expect, test, type Page } from '@playwright/test';
import { worldStorageKey } from '../src/storageKeys';
import { journeyStorageKey, seedJourney } from './journey-fixture';
import { examineFirst } from './context-event';
import { step } from './walk';
import { walkerIdle, type WalkerState } from './walkerIdle';

const seed = 'foothills-review';
const map = 'field_map_meru_foothills';
const reviewSeed = `meru-review:${seed}`;
const setup = `/?meru=review&seed=${seed}&door=open&title=skip&events=off&firsts=off`;
const ordinaryKey = journeyStorageKey(seed);
const reviewKey = journeyStorageKey(reviewSeed);
const bakeKey = worldStorageKey(reviewSeed, map);

const place = (page: Page) => page.locator('.place h2');
const read = (page: Page, key: string) => page.evaluate(k => localStorage.getItem(k), key);
type Inspect = WalkerState & { screen: { x: number; y: number }; cell: number; travelled: number;
  meru: { terrain: string; fogImages: number; headquarters: string; art: string } | null };
const walker = (page: Page) => page.evaluate(() => (window as Window & { __walker?: () => Inspect }).__walker?.());

async function approachHabitat(page: Page, habitat: string, name: string) {
  const raw = await read(page, bakeKey);
  const baked = JSON.parse(raw!) as { placed: [string, number, number][]; flags: string[] };
  const [, x, y] = baked.placed.find(([id]) => id === habitat)!;
  const approach = [
    { from: [x, y + 1], key: 'ArrowUp' },
    { from: [x + 1, y], key: 'ArrowLeft' },
    { from: [x - 1, y], key: 'ArrowRight' },
    { from: [x, y - 1], key: 'ArrowDown' }
  ].find(({ from: [sx, sy] }) => Number.parseInt(baked.flags[sy]?.[sx] ?? '', 36) & 1);
  expect(approach, `no path approaches ${name}`).toBeTruthy();
  await page.goto(`${setup}&hour=10&at=${approach!.from.join(',')}`);
  await expect(page.locator('.journal h2')).toBeVisible({ timeout: 20_000 });
  await step(page, approach!.key);
  await expect(place(page)).toHaveText(name, { timeout: 15_000 });
}

test('Meru review keeps the headquarters, habitat notes and ordinary journey separate', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (/has no frame|texture .*not found/i.test(message.text())) errors.push(message.text());
  });
  await seedJourney(page, seed, { characterId: 'mithra', satchel: { item_reed_mat: 2 } });
  await page.goto(`${setup}&hour=10`);
  await expect(place(page)).toHaveText('Mount Meru Base Camp', { timeout: 25_000 });
  await expect.poll(() => walker(page)).toMatchObject({
    meruFrames: expect.arrayContaining(['lodge-base', 'lodge-top', 'station-top', 'kitchen-base', 'tread']),
    meru: { terrain: 'meru-foothill-terrain', fogImages: 1,
    headquarters: 'meru:headquarters', art: 'meru:foothills-art' } });
  await expeditionScreenshot(page, info, 'base-camp.png');
  const ordinarySave = await read(page, ordinaryKey);
  const originalBake = await read(page, bakeKey);
  expect(originalBake).not.toBeNull();

  await approachHabitat(page, 'poi_meru_west_habitat', 'Western Foothill Habitat');
  await expeditionScreenshot(page, info, 'western-habitat.png');
  await examineFirst(page);
  await approachHabitat(page, 'poi_meru_east_habitat', 'Eastern Foothill Habitat');
  await examineFirst(page);

  await expect.poll(async () => {
    const raw = await read(page, reviewKey);
    return JSON.parse(raw ?? '{}').progress?.rungs;
  }).toMatchObject({ discovery_meru_western_stalks: 0, discovery_meru_eastern_stalks: 0 });
  await page.goto(`${setup}&hour=10`);
  await expect(place(page)).toHaveText('Mount Meru Base Camp', { timeout: 25_000 });
  expect(await read(page, bakeKey)).toBe(originalBake);
  expect(JSON.parse((await read(page, reviewKey))!).progress.rungs).toMatchObject({
    discovery_meru_western_stalks: 0, discovery_meru_eastern_stalks: 0
  });
  expect(await read(page, ordinaryKey)).toBe(ordinarySave);
  expect(errors).toEqual([]);

  await page.goto(`/?map=${map}&seed=${seed}&door=open&title=skip`);
  await expect(page.locator('.stage')).toHaveAttribute('data-traveller', 'mithra', { timeout: 25_000 });
  await expect(page.locator('.journal h2, .place h2').first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Where to go' }).click();
  await expect(page.getByRole('heading', { name: 'The country' })).toBeVisible();
  await expect(page.getByText('Meru Foothills', { exact: true })).toHaveCount(0);
});

test('Meru trail grades work by keyboard and tap after reload and the scar blocks a direct step', async ({ page }) => {
  const foot = { x: 22, y: 26 };
  const shelf = { x: 22, y: 25 };
  // At noon a pilgrim occupies the shelf and receives the tap instead of the ground.
  await page.goto(`${setup}&hour=8&at=${foot.x},${foot.y}`);
  await expect(page.locator('.journal h2')).toBeVisible({ timeout: 25_000 });
  await step(page, 'ArrowUp');
  await step(page, 'ArrowDown');
  const originalBake = await read(page, bakeKey);
  await page.reload();
  await expect(page.locator('.journal h2')).toBeVisible({ timeout: 25_000 });
  await page.waitForFunction(walkerIdle, foot, { timeout: 15_000 });

  async function tapTile(target: typeof foot) {
    const before = (await walker(page))!;
    const box = (await page.locator('.map-surface canvas').boundingBox())!;
    await page.mouse.click(box.x + before.screen.x + (target.x - before.x) * before.cell,
      box.y + before.screen.y + (target.y - before.y) * before.cell);
    await page.waitForFunction(walkerIdle, target, { timeout: 15_000 });
  }
  await tapTile(shelf);
  await tapTile(foot);
  expect(await read(page, bakeKey)).toBe(originalBake);

  const baked = JSON.parse(originalBake!) as { bands: string[]; flags: string[] };
  // Find an actual north-facing cliff off the trail near the scar on this stored map.
  const rim = [23, 24, 25, 22, 26].flatMap(x => [9, 8, 10, 7].map(y => ({ x, y })))
    .find(({ x, y }) => baked.bands[y - 1]?.[x] === '2' && baked.bands[y]?.[x] === '1' &&
      !(Number.parseInt(baked.flags[y]?.[x] ?? '0', 36) & 1));
  expect(rim, 'the northern scar needs a real blocking edge').toBeTruthy();
  await page.goto(`${setup}&hour=12&at=${rim!.x},${rim!.y}`);
  await expect(page.locator('.journal h2')).toBeVisible({ timeout: 25_000 });
  await page.waitForFunction(walkerIdle, rim!, { timeout: 15_000 });
  const before = (await walker(page))!;
  await page.keyboard.press('ArrowUp');
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  expect(await walker(page)).toMatchObject({ ...rim, travelled: before.travelled, moving: false, pending: false });
});

test.describe('portrait Meru review', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });

  test('an off-path clearing is reachable and offers ordinary overnight shelter', async ({ page }, info) => {
    await page.addInitScript(() => window.localStorage.setItem('varuna:showing', JSON.stringify({
      readingSize: 'large', satchelRibbon: false
    })));
    await page.goto(`${setup}&hour=10&at=poi_meru_east_clearing`);
    await expect(place(page)).toHaveText('East Path Clearing', { timeout: 25_000 });
    await expeditionScreenshot(page, info, 'east-clearing-portrait.png');
    await page.goto(`${setup}&hour=22&at=poi_meru_east_clearing`);
    await expect(place(page)).toHaveText('East Path Clearing', { timeout: 25_000 });
    await page.getByRole('button', { name: 'Leave', exact: true }).tap();
    const camp = page.getByRole('button', { name: 'Make camp for the night' });
    await expect(camp).toBeEnabled();
    await expect(camp).toBeInViewport({ ratio: 1 });
    await camp.tap();
    await expect(page.getByRole('button', { name: 'Sleep now', exact: true })).toBeVisible();
  });
});
