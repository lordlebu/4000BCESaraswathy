import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { seedJourney } from './journey-fixture';
import { step } from './walk';

test.use({ video: 'on' });

const seed = 'pinaka-playtest';
const site = 'poi_harappa_archery_ground';
const url = `?map=field_map_twins&seed=${seed}&door=open&title=skip&events=off&firsts=off&at=`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const enter = async (page: Page) => {
  await button(page, 'Enter Archery Ground').click({ timeout: 45_000 });
  await expect(button(page, 'Prepare Shot')).toBeEnabled({ timeout: 15_000 });
};
const shot = async (page: Page, target: string) => {
  await button(page, target).click();
  await button(page, 'Prepare Shot').click();
  await expect(button(page, 'Release')).toBeEnabled({ timeout: 15_000 });
  await button(page, 'Release').click();
  await expect(page.locator('.archery-result')).toContainText(/Varuna (hit|missed)/, { timeout: 12_000 });
  await expect(button(page, 'Prepare Shot')).toBeEnabled({ timeout: 8_000 });
};
const evidence = async (page: Page, info: TestInfo, name: string) => {
  await info.attach(name, { body: await page.screenshot(), contentType: 'image/png' });
};

test('the desktop range opens voluntarily, shoots both ways, and returns to the saved entrance', async ({ page }, info) => {
  const failures: string[] = [];
  page.on('pageerror', error => failures.push(error.message));
  await seedJourney(page, seed, { flags: ['archery-fixture-preserved'], fieldMapId: 'field_map_twins' });
  await page.goto(url + '19,18');
  await expect(page.getByRole('heading', { name: 'Settlement at 19, 18' })).toBeVisible({ timeout: 45_000 });
  await expect(button(page, 'Enter Archery Ground')).toHaveCount(0);
  await step(page, 'ArrowUp');
  await expect(button(page, 'Enter Archery Ground')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'Archery Ground', exact: true, level: 1 })).toHaveCount(0);
  await enter(page);

  await button(page, 'Prepare Shot').click();
  await page.keyboard.press('KeyC');
  await expect(button(page, 'Prepare Shot')).toBeEnabled();
  await expect(button(page, 'Release')).toBeDisabled();
  await expect(page.getByTestId('varuna-ammo')).toHaveText('5 arrows');
  await evidence(page, info, 'Desktop crouching and selection');
  await button(page, 'Crouch / stand').click();

  await shot(page, 'East target');
  await expect(page.getByTestId('varuna-ammo')).toHaveText('4 arrows');
  await shot(page, 'West target');
  await expect(page.getByTestId('varuna-ammo')).toHaveText('3 arrows');
  await button(page, 'Move to nearer lane').click();
  await button(page, 'Replenish arrows').click();
  await expect(page.getByTestId('varuna-ammo')).toHaveText('5 arrows');
  await expect(page.locator('.archery-result')).toContainText('refilled');

  const canvas = page.locator('.map-surface canvas');
  const scroll = await canvas.getAttribute('data-archery-scroll');
  await page.keyboard.down('ArrowRight');
  await expect.poll(() => canvas.getAttribute('data-archery-scroll'), { timeout: 8_000 }).not.toBe(scroll);
  await page.keyboard.up('ArrowRight');
  await evidence(page, info, 'Desktop range after camera movement');

  await button(page, 'Exit Archery Ground').click();
  await expect(canvas).not.toHaveAttribute('data-archery-scroll', /.+/);
  await enter(page);
  await expect(page.getByTestId('varuna-ammo')).toHaveText('5 arrows');
  await page.reload();
  await expect(button(page, 'Enter Archery Ground')).toBeVisible({ timeout: 45_000 });
  const saved = await page.evaluate(() => Object.keys(localStorage).flatMap(key =>
    key.endsWith(':journey:pinaka-playtest') ? [JSON.parse(localStorage.getItem(key)!).flags] : []
  ));
  expect(saved.flat()).toContain('archery-fixture-preserved');
  await enter(page);
  await expect(page.getByRole('region', { name: 'Archery Ground controls' })).toHaveCount(1);
  expect(failures).toEqual([]);
});

test.describe('touch range', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 393, height: 852 } });

  test('keeps a held movement touch while a second finger orders Mithra', async ({ page }, info) => {
    await page.goto(url + site);
    await enter(page);
    await button(page, 'Select Mithra').tap();
    await button(page, 'Ready bow').tap();
    await expect(page.getByTestId('mithra-status')).toHaveText('Ready to release', { timeout: 12_000 });
    const move = (await button(page, 'Move right').boundingBox())!;
    const fire = (await button(page, 'Fire').boundingBox())!;
    const movement = { x: move.x + move.width / 2, y: move.y + move.height / 2, id: 0 };
    const command = { x: fire.x + fire.width / 2, y: fire.y + fire.height / 2, id: 1 };
    const client = await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [movement] });
    try {
      await expect(page.getByTestId('varuna-status')).toHaveText('Moving');
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [movement, command] });
      await expect(page.getByRole('region', { name: 'Mithra' })).toContainText('4 arrows', { timeout: 12_000 });
      await expect(page.getByTestId('varuna-status')).toHaveText('Moving');
      await evidence(page, info, 'Touch companion command during held movement');
    } finally {
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await client.detach();
    }
    await expect(page.getByTestId('varuna-status')).toHaveText('Ready');
    await button(page, 'Practise').tap();
    await expect(page.getByRole('region', { name: 'Mithra' })).toContainText('3 arrows', { timeout: 14_000 });
    await button(page, 'Ceasefire').tap();
    await expect(page.getByTestId('mithra-status')).toHaveText('Ceasefire acknowledged');
    await expect(button(page, 'Exit Archery Ground')).toBeVisible();
  });
});
