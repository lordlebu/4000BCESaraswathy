import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import type { DiaryEventEntry } from '../src/content/diaryEvents';
import { journeyStorageKey, seedJourney } from './journey-fixture';
import { openRecords } from './records';

// Network failures must reach the image element instead of being handled by the offline cache.
test.use({ serviceWorkers: 'block' });

const cave = 'poi_northwest_cave_camp';
const caveArt = `${cave}-painted`;
const caveSeed = 'artwork-cave';
const cavePath = `?map=field_map_twins&seed=${caveSeed}&hour=12&door=open&title=skip&events=off&chatter=off&firsts=off&at=${cave}`;

async function expectDecoded(image: Locator, key: string) {
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((node: HTMLImageElement) => ({
    file: node.currentSrc && new URL(node.currentSrc).pathname.split('/').at(-1)?.replace(/-[\w-]{8}(?=\.[^.]+$)/, ''),
    decoded: node.complete && node.naturalWidth > 0
  }))).toEqual({ file: `${key}.png`, decoded: true });
}

const occurrences = (page: Page) => page.evaluate((key) => {
  const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
  return (saved.diaryEvents ?? []) as DiaryEventEntry[];
}, journeyStorageKey(caveSeed));

test('a knapping bench loads its compatible base painting', { tag: '@production-art' }, async ({ page }) => {
  const seed = 'artwork-knap';
  await seedJourney(page, seed, { satchel: { material_flint: 2 } });
  await page.goto(`?seed=${seed}&hour=12&door=open&events=off&firsts=off`);
  await expect(page.locator('.map-surface canvas')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /^Workshop/ }).click();
  await page.locator('[data-recipe="recipe_flint_knife"]').getByRole('button', { name: 'Make', exact: true }).click();
  const card = page.getByRole('dialog').locator('.activity-card');
  await expectDecoded(card.locator('img.activity-scene'), 'work');
  await card.locator('.activity-choice.primary').click();
  await card.locator('.activity-choice').last().click();
  await expect(card).toBeHidden();
});

test.describe('artwork on a touch screen', { tag: '@production-art' }, () => {
  test.use({
    viewport: devices['Pixel 7'].viewport,
    hasTouch: true,
    isMobile: true
  });

  test('discoveries and rooms remember the decoded fallback after reload', async ({ page }) => {
    const discoveryAsset = /\/discovery_twin_cave(?:-[\w-]{8})?\.png(?:\?|$)/;
    const roomAsset = /\/poi_northwest_cave_camp-cave_threshold(?:-[\w-]{8})?\.png(?:\?|$)/;
    const requested = new Set<string>();
    await page.route(discoveryAsset, route => {
      if (route.request().resourceType() !== 'image') return route.continue();
      requested.add('discovery');
      return route.fulfill({ contentType: 'image/png', body: 'invalid PNG bytes' });
    });
    await page.route(roomAsset, route => {
      if (route.request().resourceType() !== 'image') return route.continue();
      requested.add('room');
      return route.abort('failed');
    });
    await page.goto(cavePath);
    const place = page.locator('.place');
    await expect(place.getByRole('heading', { name: 'The Windward Cave' })).toBeVisible({ timeout: 45_000 });
    const card = page.getByRole('dialog', { name: 'Examine location' });
    await place.locator('.examine-trigger').tap();
    await expectDecoded(card.locator('img.activity-scene'), caveArt);
    await card.locator('.activity-choices .activity-choice').first().tap();
    await expectDecoded(card.locator('img.activity-scene'), caveArt);
    await card.getByRole('button', { name: 'Set aside' }).tap();

    await place.locator('.examine-trigger').tap();
    const leads = card.getByRole('button', { name: 'Other leads' });
    if (await card.locator('.examine-frame').getAttribute('aria-label') !== 'The open threshold') {
      await leads.tap();
      await card.getByRole('button', { name: 'The open threshold' }).tap();
    }
    await expectDecoded(card.locator('img.activity-scene'), caveArt);
    await card.getByRole('button', { name: 'Go in', exact: true }).tap();
    await card.getByRole('button', { name: 'Set aside' }).tap();
    expect([...requested].sort()).toEqual(['discovery', 'room']);

    const savedArt = { collection: 'places', key: caveArt, take: 0 };
    await expect.poll(async () => (await occurrences(page)).map(({ origin, art }) => ({ origin, art }))).toEqual([
      { origin: 'discovery', art: savedArt },
      { origin: 'sub-location', art: savedArt }
    ]);
    await page.unroute(discoveryAsset);
    await page.unroute(roomAsset);
    await page.reload();
    await expect(place.getByRole('heading', { name: 'The Windward Cave' })).toBeVisible({ timeout: 45_000 });
    await place.getByRole('button', { name: 'Leave', exact: true }).tap();
    await openRecords(page);
    await page.locator('.diary-event-open').filter({ hasText: 'The open threshold' }).tap();
    await expectDecoded(page.locator('.event-memory img.activity-scene'), caveArt);
  });

  test('an exhausted portrait still opens a compact profile', async ({ page }) => {
    const portrait = /\/mirlepa(?:-painted)?(?:-[\w-]{8})?\.png(?:\?|$)/;
    await page.route(portrait, route => route.request().resourceType() === 'image'
      ? route.abort('failed') : route.continue());
    await page.goto(cavePath);
    const talk = page.locator('button.who').filter({ hasText: 'Mirlepa' });
    await expect(talk).toBeVisible({ timeout: 45_000 });
    await talk.tap();
    const profile = page.getByRole('button', { name: 'Mirlepa — open profile' });
    await expect(profile.locator('img')).toHaveCount(0);
    await expect(profile.getByText('Mirlepa', { exact: true })).toBeVisible();
    await profile.tap();
    const card = page.locator('.profile-card');
    await expect(card.getByRole('heading', { name: 'Mirlepa' })).toBeVisible();
    await expect(card.locator('.profile-card-image')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await card.getByRole('button', { name: 'Close', exact: true }).tap();

    await page.unroute(portrait);
    await page.reload();
    await expect(talk).toBeVisible({ timeout: 45_000 });
    await talk.tap();
    await expectDecoded(profile.locator('img'), 'mirlepa-painted');
  });
});
