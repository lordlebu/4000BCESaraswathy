import { expect, test } from '@playwright/test';
import { openRecords } from './records';

test('Goals keeps nearby conversations without repeating the next step in the notes', async ({ page }) => {
  // Bekh walks near the starting tile at 08:00 and rests at Kavik’s Tower after dusk.
  await page.goto('?seed=settling-road&map=field_map_lothal&hour=8');
  await expect(page.locator('.map-surface canvas')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.journal h2')).toBeVisible({ timeout: 20_000 });

  // Opening the notes must not duplicate the guidance rail's next step in the prose.
  await page.locator('.dock-handle').click();
  await expect(page.locator('.journal .status-goal')).toHaveCount(0);
  await expect(page.locator('.guide-line')).toContainText('Bekh is nearby');

  await openRecords(page);
  await page.getByRole('tab', { name: /Goals/ }).click();
  const goals = page.getByRole('dialog', { name: 'Goals' });
  await expect(goals.getByText('Nearby clues and opportunities', { exact: true })).toBeVisible();
  await expect(goals.locator('.goal-line').first()).toContainText('Bekh');
  await expect(goals).not.toContainText('Ask for ground');
});
