import { examineFirst } from './context-event';
import { journeyStorageKey, seedJourney } from './journey-fixture';
import { expect, test } from '@playwright/test';

const base = '?map=field_map_twins&seed=twin-review&door=open&firsts=off&chatter=off&events=off';

test('a walking stranger answers T at dusk on the eastern causeway approach', async ({ page }) => {
  await page.goto(base + '&hour=18&at=46,33');
  const row = page.locator('.tile-action button', { hasText: 'Walk with the carrier' });
  await expect(row).toBeEnabled({ timeout: 30000 });
  await page.keyboard.press('KeyT');
  await expect(page.locator('.activity-card h2')).toHaveText('Company on the road');
});

test('tapping a causeway carrier hails them, approaches over the bridge, and remembers the meeting', async ({ page }) => {
  await page.goto(base + '&hour=12&at=32,27');
  await page.waitForFunction(() => Boolean((window as any).__travellers));
  await expect.poll(() => page.evaluate(() => (window as any).__travellers().find((t: any) => t.id === 'company_carrier')?.visible)).toBe(true);
  const point = await page.evaluate(() => {
    const t = (window as any).__travellers().find((t: any) => t.id === 'company_carrier');
    const w = (window as any).__walker();
    return { x: w.screen.x + (t.tile.x - w.x) * w.cell, y: w.screen.y + (t.tile.y - w.y) * w.cell - 12 };
  });
  await page.mouse.click(point.x, point.y);
  const card = page.locator('.activity-card');
  await expect(card.locator('h2')).toHaveText('Company on the road', { timeout: 15000 });
  await card.getByRole('button', { name: 'Walk together a while' }).click();
  await card.getByRole('button', { name: 'Go on', exact: true }).click();
  await page.keyboard.press('KeyT');
  await expect(card.locator('h2')).toContainText('On the road with');
  await card.getByRole('button').last().click();
  await card.getByRole('button', { name: 'Go on', exact: true }).click();
  await page.reload();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('south-of-tethys-v20:journey:twin-review') ?? '{}').met ?? [])).toContain('field_map_twins:company_carrier');
});

test('the carrier recognises the reed bank observation and remembers the same face', async ({ page }) => {
  await seedJourney(page, 'twin-review', { seenEvents: ['happening_valley_seam'] });
  const road = base + '&hour=18&at=46,33';
  const card = page.locator('.activity-card');
  const reedTopic = card.getByRole('button', { name: 'Ask about the Reedwright’s Bank' });
  const shareReeds = card.getByRole('button', { name: 'Tell them what you saw at the bank' });
  await page.goto(road);
  const row = page.locator('.tile-action button', { hasText: /^Walk with / });
  await expect(row).toBeEnabled({ timeout: 30_000 });
  await page.keyboard.press('KeyT');
  await expect(card.locator('h2')).toHaveText('Company on the road');
  const portrait = await card.locator('img.stranger-face').getAttribute('src');
  await reedTopic.click();
  await expect(card.locator('.event-topic-reply')).toContainText('They say Irekha');
  await card.getByRole('button', { name: 'Walk together a while' }).click();
  await card.getByRole('button', { name: 'Go on', exact: true }).click();

  await page.goto(base + '&hour=12&at=poi_reedwright_bank');
  await expect(page.getByRole('heading', { name: "The Reedwright's Bank" })).toBeVisible({ timeout: 30_000 });
  await examineFirst(page);
  await page.getByRole('button', { name: 'Leave', exact: true }).click();

  await page.goto(road);
  await expect(row).toBeEnabled({ timeout: 30_000 });
  await page.keyboard.press('KeyT');
  await expect(card.locator('h2')).toContainText('On the road with');
  await expect(card.locator('img.stranger-face')).toHaveAttribute('src', portrait!);
  const profile = page.locator('.profile-card');
  const openProfile = card.getByRole('button', { name: /see their portrait/ });
  await openProfile.click();
  const description = profile.getByText(/They want to/);
  await expect(description).toBeVisible();
  await expect(description).toContainText(/clay jars|market gate/);
  const biography = await description.textContent();
  await profile.getByRole('button', { name: 'Close' }).click();
  await shareReeds.click();
  await expect(card.locator('.event-topic-reply')).toContainText('for yourself');
  await card.getByRole('button', { name: 'Ask how the reeds are cut' }).click();
  await expect(card.locator('.event-topic-reply')).toContainText('from the dry side');
  await card.getByRole('button', { name: 'Ask how they would read the bank' }).click();
  await expect(card.locator('.event-topic-reply')).toContainText('still have roots');
  await card.getByRole('button', { name: 'Back to topics' }).click();
  await expect(shareReeds).toBeVisible();

  await page.reload();
  await expect(row).toBeEnabled({ timeout: 30_000 });
  await page.keyboard.press('KeyT');
  await reedTopic.click();
  await expect(card.locator('.event-topic-reply')).toContainText('what you told me');
  await expect(card.locator('img.stranger-face')).toHaveAttribute('src', portrait!);
  await openProfile.click();
  await expect(description).toHaveText(biography!);
});

test('the carrier describes the finished likeness without changing the quest', async ({ page }) => {
  const unveiling = 'story:storyline_twin_kang_bust:unveiling';
  await seedJourney(page, 'twin-review', { flags: [unveiling], seenEvents: ['happening_valley_seam'] });
  await page.goto(base + '&hour=18&at=46,33');
  const row = page.locator('.tile-action button', { hasText: 'Walk with the carrier' });
  await expect(row).toBeEnabled({ timeout: 30_000 });
  await row.click();
  const card = page.locator('.activity-card');
  await card.getByRole('button', { name: 'Ask what people have heard' }).click();
  await expect(card.locator('.event-topic-reply')).toContainText('the finished likeness');
  await card.getByRole('button', { name: 'Ask what happened next' }).click();
  await expect(card.locator('.event-topic-reply')).toContainText('roots lift the floor');
  await card.getByRole('button', { name: 'Walk together a while' }).click();
  await card.getByRole('button', { name: 'Go on', exact: true }).click();
  const journey = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), journeyStorageKey('twin-review'));
  await expect.poll(async () => (await journey()).met).toContain('field_map_twins:company_carrier');
  expect((await journey()).flags).toEqual([unveiling]);
});

test.describe('touch conversations', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test('a visible stranger answers the touch action at dusk', async ({ page }) => {
    await page.goto(base + '&hour=18&at=46,33');
    const row = page.locator('.tile-action button', { hasText: 'Walk with the carrier' });
    await expect(row).toBeEnabled({ timeout: 30000 });
    await row.tap();
    await expect(page.locator('.activity-card h2')).toHaveText('Company on the road');
  });
});
