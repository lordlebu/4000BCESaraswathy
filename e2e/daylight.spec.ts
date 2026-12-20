import { expect, test, type Page } from '@playwright/test';
import { journeyStorageKey, seedJourney } from './journey-fixture';
import { expeditionScreenshot } from './expedition-screenshot';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const read = (page: Page, seed: string) =>
  page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}'), journeyStorageKey(seed));
const location = (seed: string, map: string, poi: string, hour: number) =>
  `?seed=${seed}&map=field_map_${map}&at=poi_${poi}&hour=${hour}&door=open&title=skip&events=off&firsts=off`;

test('prepare, cancel a wait and meet the returning keeper once @production-art', async ({ page }, info) => {
  const seed = 'kilns-wait';
  await page.goto(location(seed, 'lothal', 'lothal_camp', 12));
  await button(page, 'Travel from here').click();
  await button(page, 'Load caravan').click();
  await button(page, 'Issue starter supplies').click();
  await button(page, 'Load prepared food').click();
  await expect(button(page, 'Depart')).toBeDisabled();
  const waiting = page.getByRole('dialog', { name: /Waiting at/ });
  await button(page, 'Wait for Kunch').click();
  await waiting.getByText('Continue preparing').click();
  const before = await read(page, seed);
  expect(before.lastWait).toBeUndefined();
  await button(page, 'Wait for Kunch').click();
  await expect(waiting).toBeVisible();
  await page.reload();
  await button(page, 'Travel from here').click();
  await button(page, 'Load caravan').click();
  await expect(page.getByRole('dialog',{name:'Prepare journey'})).toBeHidden({timeout:30000});
  const restoredPreparation = page.getByRole('region',{name:'Expedition preparation'});
  await expect(restoredPreparation).toBeVisible();
  await expect(restoredPreparation.getByRole('button',{name:'Issue starter supplies'})).toHaveCount(0);
  await expect(restoredPreparation.getByRole('button',{name:'Depart',exact:true})).toBeDisabled();
  const resumed = await read(page, seed);
  expect(resumed.lastWait).toBeUndefined();
  expect(resumed.activeExpedition).toEqual(before.activeExpedition);
  expect(resumed.expeditionParty).toEqual(before.expeditionParty);
  expect(resumed.satchel).toEqual(before.satchel);
  expect(resumed.travelled).toBe(before.travelled);
  await button(page, 'Wait for Kunch').click();
  await expeditionScreenshot(page, info, 'kilns-wait.png');
  await waiting.getByRole('button', { name: 'Wait for Kunch' }).click();
  await expect(button(page, 'Speak with Kunch')).toBeVisible();
  await expeditionScreenshot(page, info, 'kilns-return.png');
  const after = await read(page, seed);
  expect(after.lastWait).toBeTruthy();
  expect(after.travelled).toBeGreaterThan(before.travelled);
  expect(after.activeExpedition.cargo).toEqual(before.activeExpedition.cargo);
  expect(after.passage).toBeUndefined();
  await button(page, 'Speak with Kunch').click();
  const talk = page.getByRole('dialog', { name: 'Conversation' });
  await talk.getByRole('button', {name: /Travel .*Ox cart/}).click({timeout:25000});
  await button(page, 'Load caravan').click();
  await expect(page.getByRole('region',{name:'Expedition preparation'})).toBeVisible();
  await expect(button(page, 'Issue starter supplies')).toHaveCount(0);
  await page.reload();
  await expect(button(page, 'Travel from here')).toBeVisible({ timeout: 30000 });
  expect(await read(page, seed)).toMatchObject({ lastWait: after.lastWait, travelled: after.travelled });
});

test('mobile range closes at night and opens at first light @production-art', async ({ page }, info) => {
  await page.setViewportSize({width:390, height:844});
  const seed = 'night-gate';
  await page.goto(location(seed, 'dwarka', 'caravan_camp', 23));
  await button(page, 'Wait for first light').click();
  const wait = page.getByRole('dialog', { name: /Waiting at/ });
  await expect(wait.getByRole('img', {name:'Night'})).toBeVisible();
  await expeditionScreenshot(page, info, 'range-closed.png');
  await wait.getByRole('button', { name: 'Wait for first light' }).click();
  await expect(button(page, 'Enter Archery Ground')).toBeVisible();
  await expect(page.locator('.sky-dial').first()).toHaveAttribute('data-period', 'First light');
  await expeditionScreenshot(page, info, 'first-light.png');
  await button(page, 'Enter Archery Ground').click();
  await expect(button(page, 'Exit Archery Ground')).toBeVisible({ timeout: 30000 });
});

for (const bird of [false, true]) test((bird ? 'Elephantbird' : 'Gorur Gari') +
  ' reaches a halt at night @production-art', async ({page}, info) => {
  const seed = bird ? 'night-bird' : 'night-gari';
  await seedJourney(page, seed, {fieldMapId:'field_map_dwarka'});
  await page.goto(location(seed, 'dwarka', 'caravan_camp', 21.5));
  if (bird) {
    await button(page, 'Where to go').click();
    await page.getByRole('button',{name:/Travel .*Elephantbird cart/}).click();
  } else await button(page, 'Travel from here').click();
  await button(page, 'Load caravan').click();
  await button(page, 'Issue starter supplies').click();
  for (const item of ['prepared food','prepared food','water skin','reed mat']) await button(page, 'Load ' + item).click();
  await button(page, 'Depart').click();
  await button(page, 'Begin journey').click();
  await expect(page.getByTestId('cart-state')).toHaveText('Halted',{timeout:30000});
  await expect(page.locator('.expedition-controls .sky-dial')).toHaveAttribute('data-period', 'Night');
  await expeditionScreenshot(page, info, seed + '.png');
  await button(page, 'Halt at campsite').click();
  await expect(page.getByTestId('camp-status')).toContainText('Halted at campsite',{timeout:90000});
  await button(page, 'Make camp').click();
  await expect(page.getByTestId('camp-status')).toContainText('Camp established',{timeout:30000});
  await expeditionScreenshot(page, info, seed + '-camp.png');
  // Consecutive captures show the flame changing with the same camp framing.
  for (let frame = 1; frame <= 3; frame++) {
    await page.evaluate(() => new Promise<void>(resolve => setTimeout(resolve, 170)));
    await expeditionScreenshot(page, info, seed + '-camp-frame-' + frame + '.png');
  }
  const before = await read(page, seed);
  await expect(button(page, 'Wait for first light')).toBeVisible({timeout:15000});
  await button(page, 'Wait for first light').click();
  await button(page, 'Wait until dawn').click();
  await expect(page.locator('.expedition-controls .sky-dial')).toHaveAttribute('data-period', 'First light');
  const after = await read(page, seed);
  expect(after.travelled).toBeGreaterThan(before.travelled);
  expect(after.activeExpedition).toMatchObject({cargo:before.activeExpedition.cargo, checkpoint:before.activeExpedition.checkpoint});
  await expeditionScreenshot(page, info, seed + '-dawn.png');
});
