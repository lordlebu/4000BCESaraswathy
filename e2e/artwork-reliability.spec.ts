import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import type { DiaryEventEntry } from '../src/content/diaryEvents';
import type { Journey } from '../src/save';
import { journeyFixture, journeyStorageKey, seedJourney } from './journey-fixture';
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
  await page.getByText('Recipes and craft knowledge',{exact:true}).click();
  await page.locator('[data-recipe="recipe_flint_knife"]').getByRole('button', { name: 'Make', exact: true }).click();
  const card = page.getByRole('dialog').locator('.activity-card');
  await expectDecoded(card.locator('img.activity-scene'), 'work');
  await card.locator('.activity-choice.primary').click();
  await card.locator('.activity-choice').last().click();
  await expect(card).toBeHidden();
});

test('working desert ground frees sandstone once and loads the extraction painting', { tag: '@production-art' }, async ({ page }) => {
  const seed = 'artwork-sandstone';
  const map = 'field_map_dwarka';
  const at = { x: 39, y: 6 };
  const material = 'material_sandstone';
  // This tile yields one sandstone from a fresh node of five when worked by hand.
  const quarryState = () => page.evaluate(({ storageKey, map, material, node }) => {
    const journey = JSON.parse(localStorage.getItem(storageKey) ?? '{}') as Partial<Journey>;
    return { held: journey.satchel?.[material] ?? 0, left: journey.nodesByMap?.[map]?.[node]?.left ?? null };
  }, { storageKey: journeyStorageKey(seed), map, material, node: `${at.x},${at.y},${material}` });

  await seedJourney(page, seed, { fieldMapId: map });
  await page.goto(`?seed=${seed}&map=${map}&at=${at.x},${at.y}&hour=12&door=open&events=off&firsts=off`);
  await expect.poll(() => page.evaluate(() =>
    (window as Window & { __walker?: () => { x: number; y: number; biome: string } }).__walker?.()
  )).toMatchObject({ ...at, biome: 'desert' });
  const work = page.locator('.tile-actions').getByRole('button', { name: /^Work the ground/ });
  await expect(work).toContainText(/sandstone/i);
  await work.click();

  const card = page.getByRole('dialog', { name: 'Work the ground' });
  await expectDecoded(card.locator('img.activity-scene'), 'woven-underneath');
  expect(await quarryState()).toEqual({ held: 0, left: null });
  await card.getByRole('button', { name: 'Work the ground', exact: true }).click();
  await expect(card.getByRole('list', { name: 'Taken' }).getByRole('listitem')).toHaveText('Sandstone');
  await expect.poll(quarryState).toEqual({ held: 1, left: 4 });
  await card.getByRole('button', { name: 'Put it in the satchel' }).click();
  await expect(card).toBeHidden();
  await expect(work).toBeEnabled();
  expect(await quarryState()).toEqual({ held: 1, left: 4 });
});

test('a dacoit night story displays the shared meal painting', { tag: '@production-art' }, async ({ page }) => {
  const dayMs = 60 * 60 * 1000;
  const seed = 'camps';
  const fieldMapId = 'field_map_lothal';
  const path = `?seed=${seed}&map=${fieldMapId}&door=open&title=skip&events=off&firsts=off&chatter=off`;
  type Point = { x: number; y: number };
  type Camp = { id: string; kind: string; at: Point };
  type GameWindow = Window & {
    __camp?: (day?: number) => Camp | null;
    __walker?: () => Point & { travelled: number };
  };
  await page.goto(path + '&hour=12');
  await expect.poll(() => page.evaluate(() => typeof (window as GameWindow).__camp),
    { timeout: 20_000 }).toBe('function');
  const camp = await page.evaluate(() => {
    const campOn = (window as GameWindow).__camp!;
    for (let day = 1; day <= 36; day++) {
      const camp = campOn(day);
      if (camp?.kind === 'dacoits') return { day, ...camp };
    }
    return null;
  });
  if (!camp) throw new Error('The camps seed must offer a dacoit visit');

  const key = journeyStorageKey(seed);
  const eventId = 'happening_a_song_about_a_ford';
  const painting = 'woven-camp-meal-dacoits';
  const saved = journeyFixture({
    fieldMapId, travelled: camp.day * dayMs,
    flags: [`hospitality:${camp.id}`], seenEvents: ['happening_the_toll_explained']
  });
  // Seed the new document after the previous journey's pagehide save.
  await page.addInitScript(({ key, saved }) => {
    const marker = new URLSearchParams(location.search).get('dacoitFixture');
    if (!marker || sessionStorage.getItem('dacoitFixture') === marker) return;
    sessionStorage.setItem('dacoitFixture', marker);
    localStorage.setItem(key, JSON.stringify(saved));
  }, { key, saved });

  const speculativeRequests: string[] = [];
  page.on('request', request => {
    if (request.resourceType() === 'image' && request.url().includes(eventId)) speculativeRequests.push(request.url());
  });
  await page.goto(path + `&hour=22&at=${camp.at.x},${camp.at.y}&dacoitFixture=${camp.day}`);
  const rest = page.getByRole('button', { name: 'Make camp for the night', exact: true });
  await expect(rest).toBeEnabled({ timeout: 20_000 });
  await expect.poll(() => page.evaluate((dayMs) => {
    const game = window as GameWindow;
    const camp = game.__camp?.();
    const player = game.__walker?.();
    return {
      camp: camp && { id: camp.id, kind: camp.kind, at: camp.at },
      day: player && Math.floor(player.travelled / dayMs),
      position: player && { x: player.x, y: player.y }
    };
  }, dayMs)).toEqual({
    camp: { id: camp.id, kind: 'dacoits', at: camp.at },
    day: camp.day,
    position: camp.at
  });
  await rest.click();
  const restCard = page.getByRole('dialog', { name: 'Stop for the night', exact: true });
  await restCard.getByRole('button', { name: 'Stop for the night', exact: true }).click();
  await restCard.getByRole('button', { name: 'Start the day', exact: true }).click();
  await expect(restCard).toBeHidden();

  const story = page.getByRole('dialog', { name: 'A song about a ford' });
  await expectDecoded(story.locator('img.activity-scene'), painting);
  await story.locator('.activity-choices .activity-choice').first().click();
  await story.getByRole('button', { name: 'Go on' }).click();
  await expect.poll(() => page.evaluate(({ key, eventId }) => {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
    return ((saved.diaryEvents ?? []) as DiaryEventEntry[]).filter(entry => entry.eventId === eventId).map(entry => entry.art);
  }, { key, eventId })).toEqual([{ collection: 'events', key: painting, take: 0 }]);
  expect(speculativeRequests).toEqual([]);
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
