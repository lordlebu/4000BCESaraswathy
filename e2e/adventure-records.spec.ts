import { expect, test } from '@playwright/test';
import { base, trip } from './meru-fixture';
import { journeyFixture, seedJourney } from './journey-fixture';
import { openRecords } from './records';

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
test('Goals resumes fieldwork, links earned observations and opens the existing field sheet', async ({ page }, info) => {
  const seed = 'adventure-records';
  const progress = journeyFixture().progress;
  progress.rungs.discovery_meru_western_stalks = 0;
  await seedJourney(page, seed, { ...base, progress, activeExpedition: trip });
  await page.goto('/?seed=' + seed + '&hour=10&door=open&title=skip&firsts=off&events=off');
  await expect(page.locator('.place h2')).toContainText('Base Camp', { timeout: 25_000 });
  await openRecords(page);
  await page.getByRole('tab', { name: /Goals/ }).tap();
  const goals = page.locator('.goals-panel');
  await expect(goals).toContainText('Eastern shade');
  await page.screenshot({ path: info.outputPath('field.png') });
  await goals.getByText('Related diary').tap();
  await expect(page.locator('[data-discovery="discovery_meru_western_stalks"]')).toBeVisible();
  await expect(page.locator('[data-discovery="discovery_meru_eastern_stalks"]')).toHaveCount(0);
  await page.getByText('Back to Goals').tap();
  await expect(goals.getByText('Related diary')).toBeFocused();
  await page.setViewportSize({ width: 844, height: 390 });
  await goals.getByText('Soma fieldwork', { exact: true }).tap();
  await expect(page.getByRole('dialog', { name: 'Soma fieldwork' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Acknowledge permission' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('permission.png') });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Soma fieldwork' })).toHaveCount(0);
});

test('a saved commission takes precedence over the previous foot return at The Rail-Head', async ({ page }) => {
  const seed = 'commission-after-foot-return';
  await seedJourney(page, seed, {
    ...base, fieldMapId: 'field_map_meru_ascent', flags: ['soma:fieldwork-returned'],
    activeExpedition: { ...trip, phase: 'returned', anchor: 'origin', cargo: {}, issued: false },
    commission: { at: { x: 17, y: 65 }, log: [] }
  });
  await page.goto('/?seed=' + seed + '&door=open&title=skip&firsts=off&events=off');
  await expect(page.locator('.place h2')).toContainText('Woodland Passage', { timeout: 25_000 });
  await page.getByRole('button', { name: 'University commission', exact: true }).tap();
  await expect(page.getByText('The stream fork', { exact: true })).toBeVisible();
});
