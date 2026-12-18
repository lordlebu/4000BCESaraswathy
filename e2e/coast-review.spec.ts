import { expect, test } from '@playwright/test';
import { examineFirst } from './context-event';
import { journeyFixture } from './journey-fixture';
import { JOURNEY_VERSION } from '../src/storageKeys';

for (const [map, at, width, height] of [
  ['field_map_lothal', 'poi_lothal_camp', 64, 48],
  ['field_map_dwarka', 'poi_tide_market', 48, 48]
] as const) {
  test('coastal review renders and reloads ' + map, async ({ page }, info) => {
    const seed = 'jambhudweepa-evening';
    const key = 'south-of-tethys-v' + JOURNEY_VERSION + ':world:' + seed + ':' + map;
    await page.addInitScript(k => {
      if (!localStorage.getItem(k)) localStorage.setItem(k, 'ordinary journey sentinel');
    }, key);
    await page.goto('?door=open&title=skip&firsts=off&events=off&chatter=off&hour=12&seed=' + seed +
      '&coastReview=on&map=' + map + '&at=' + at, { waitUntil: 'domcontentloaded' });
    const ready = () => expect.poll(() => page.evaluate(() =>
      (window as unknown as { __walker?: () => { coast: unknown } }).__walker?.().coast),
      { timeout: 60000 }).toEqual({ key: 'coast-review', settled: true, sown: false, width, height });
    await ready();
    const baked = () => page.evaluate(k => localStorage.getItem(k),
      'salt-review-v' + JOURNEY_VERSION + ':world:' + seed + ':' + map);
    const snapshot = await baked();
    expect(snapshot).toBeTruthy();
    await info.attach(map, { body: await page.screenshot(), contentType: 'image/png' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await ready();
    expect(await baked()).toEqual(snapshot);
    expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe('ordinary journey sentinel');
  });
}

test('completing red rice plants the Eastern Field in play and on re-entry', async ({ page }) => {
  const seed = 'coast-restoration';
  const key = 'salt-review-v' + JOURNEY_VERSION + ':journey:' + seed;
  const save = journeyFixture();
  save.progress.rungs = { discovery_dockyard_reef: 3, discovery_poisoned_ground: 4, discovery_red_rice_survival: 5 };
  await page.addInitScript(({ key, save }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
  }, { key, save });
  await page.goto('?door=open&title=skip&firsts=off&chatter=off&hour=12&seed=' + seed +
    '&coastReview=on&map=field_map_lothal&at=poi_silted_granary', { waitUntil: 'domcontentloaded' });
  const sown = () => page.evaluate(() =>
    (window as unknown as { __walker?: () => { coast?: { sown: boolean } } }).__walker?.().coast?.sown);
  await expect(page.locator('.place')).toBeVisible({ timeout: 60000 });
  await expect.poll(sown).toBe(false);
  await examineFirst(page);
  await expect.poll(sown).toBe(true);
  await expect.poll(() => page.evaluate(k =>
    JSON.parse(localStorage.getItem(k)!).progress.rungs.discovery_red_rice_survival, key)).toBe(6);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect.poll(sown, { timeout: 60000 }).toBe(true);
});
