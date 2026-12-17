import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { journeyStorageKey, seedJourney } from './journey-fixture';
import { step } from './walk';

const recording = process.env.PINAKA_RECORD_VIDEO === '1';
test.use({ video: recording ? { mode: 'on', size: { width: 1280, height: 720 } } : 'off' });

const seed = 'pinaka-playtest';
const url = `?map=field_map_twins&seed=${seed}&hour=10&door=open&title=skip&events=off&firsts=off&at=`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const target = (page: Page) => page.getByRole('combobox', { name: 'Practice target' });
const canvas = (page: Page) => page.locator('.map-surface canvas');
const status = (page: Page) => page.getByTestId('varuna-status');
type View = {
  player: { x: number; d: number; facing: string };
  playerPose: { texture: string; frame: number | string; phase: string };
  targets: Record<string, [number, number]>;
  controlledId: string;
  actors: Record<string, [number, number]>;
  ground: Record<string, { x: number; d: number }>;
  stations: Record<string, [number, number]>;
};
const view = async (page: Page): Promise<View> => JSON.parse((await canvas(page).getAttribute('data-archery-view'))!);
const enter = async (page: Page) => {
  await button(page, 'Enter Archery Ground').click({ timeout: 45_000 });
  await expect(button(page, 'Prepare Shot')).toBeEnabled({ timeout: 15_000 });
  await expect(canvas(page)).toHaveAttribute('data-archery-view', /.+/);
};
const shot = async (page: Page, direction: string, remaining: number, info?: TestInfo) => {
  const verticalRow = direction === 'south' ? 0 : direction === 'north' ? 4 : null;
  const phases = verticalRow === null ? null : await canvas(page).evaluateHandle(element => {
    const frames = new Map<string, number>();
    const observer = new MutationObserver(() => {
      const view = JSON.parse(element.getAttribute('data-archery-view') ?? '{}') as View;
      if (view.playerPose?.texture === 'range-archery-poses') {
        frames.set(view.playerPose.phase, Number(view.playerPose.frame));
      }
    });
    observer.observe(element, { attributes: true, attributeFilter: ['data-archery-view'] });
    return { observer, frames };
  });
  await target(page).selectOption(direction);
  await button(page, 'Prepare Shot').click();
  if (recording && info) {
    await expect(button(page, 'Release')).toBeEnabled({ timeout: 15_000 });
    await evidence(page, info, `draw-${direction}.png`);
    await page.waitForTimeout(700); // Give the review recording a beat at full draw.
  }
  await button(page, 'Release').click({ timeout: 15_000 });
  await expect(page.getByTestId('varuna-ammo')).toHaveText(`${remaining} arrows`);
  await expect(page.locator('.archery-outcome')).toContainText(/Varuna (hit|missed)/, { timeout: 12_000 });
  await expect(button(page, 'Prepare Shot')).toBeEnabled({ timeout: 8_000 });
  if (phases && verticalRow !== null) {
    const frames = await phases.evaluate(({ observer, frames }) => {
      observer.disconnect();
      return Object.fromEntries(frames);
    });
    await phases.dispose();
    expect(frames).toEqual({
      nock: verticalRow, aim: verticalRow + 1, draw: verticalRow + 1, release: verticalRow + 1, recover: verticalRow
    });
  }
};
const walk = async (page: Page, keys: string[], axis: 'x' | 'd', distance: number) => {
  const start = (await view(page)).player[axis];
  for (const key of keys) await page.keyboard.down(key);
  try {
    await expect.poll(async () => ((await view(page)).player[axis] - start) * Math.sign(distance), { timeout: 8_000 })
      .toBeGreaterThanOrEqual(Math.abs(distance));
  } finally {
    for (const key of keys) await page.keyboard.up(key);
  }
  await expect(status(page)).toHaveText('Ready');
};
const evidence = async (page: Page, info: TestInfo, name: string) => {
  const path = info.outputPath(name);
  await page.screenshot({ path });
  await info.attach(name, { path, contentType: 'image/png' });
};

test('desktop courtyard supports cardinal and diagonal shots and returns to the saved entrance', async ({ page }, info) => {
  const failures: string[] = [];
  page.on('pageerror', error => failures.push(error.message));
  await seedJourney(page, seed, {
    flags: ['archery-fixture-preserved'], fieldMapId: 'field_map_twins', characterId: 'mithra',
    npcAppearances: {
      'field_map_twins:archery-trainee-1': 'harappan-m-01/traveller-adult-m',
      'field_map_twins:archery-trainee-2': 'harappan-m-03/traveller-adult-m'
    }
  });
  await page.goto(url + '19,18');
  await expect(page.getByRole('heading', { name: 'Settlement at 19, 18' })).toBeVisible({ timeout: 45_000 });
  await expect(button(page, 'Enter Archery Ground')).toHaveCount(0);
  await step(page, 'ArrowUp');
  await expect(page.getByRole('heading', { name: 'Archery Ground', exact: true, level: 1 })).toHaveCount(0);
  await enter(page);

  const beforeCrouch = (await view(page)).player;
  await button(page, 'Prepare Shot').click();
  await page.keyboard.press('KeyC');
  await expect(button(page, 'Crouch / stand')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, 'Prepare Shot')).toBeEnabled();
  await expect(page.getByTestId('varuna-ammo')).toHaveText('5 arrows');
  const crouched = await view(page);
  expect(crouched.player).toMatchObject({ x: beforeCrouch.x, d: beforeCrouch.d });
  expect(crouched.playerPose.texture).toBe('range-archery-poses');
  await button(page, 'Crouch / stand').click();

  await shot(page, 'north', 4, info);
  expect((await view(page)).player.facing).toBe('up');
  await shot(page, 'south', 3, info);
  expect((await view(page)).player.facing).toBe('down');
  await shot(page, 'west', 2);
  expect((await view(page)).player.facing).toBe('left');
  await shot(page, 'east', 1, info);
  expect((await view(page)).player.facing).toBe('right');

  const start = (await view(page)).player;
  await walk(page, ['ArrowLeft', 'ArrowUp'], 'x', -28);
  expect((await view(page)).player.d).toBeLessThan(start.d - 8);
  await target(page).selectOption('north');
  await button(page, 'Prepare Shot').click();
  await expect(button(page, 'Release')).toBeEnabled({ timeout: 15_000 });
  await button(page, 'Release').click();
  await expect(page.getByTestId('varuna-ammo')).toHaveText('0 arrows');

  await target(page).selectOption('east');
  await button(page, 'Select Mithra').click();
  await button(page, 'Practise').click();
  await expect(page.getByRole('region', { name: 'Mithra' })).toContainText('4 arrows', { timeout: 14_000 });
  await button(page, 'Ceasefire').click();
  await expect(page.getByTestId('mithra-status')).toHaveText('Ceasefire acknowledged');

  await button(page, 'Control Mithra').click();
  await expect.poll(async () => (await view(page)).controlledId).toBe('mithra');
  await expect(page.getByTestId('mithra-ammo')).toHaveText('4 arrows');
  await button(page, 'Select Varuna').click();
  await button(page, 'Control Varuna').click();
  await expect.poll(async () => (await view(page)).controlledId).toBe('varuna');
  await expect(page.getByTestId('varuna-ammo')).toHaveText('0 arrows');

  await button(page, 'Select instructor').click();
  await button(page, 'Talk to instructor').click();
  await page.getByRole('combobox', { name: 'Training drill' }).selectOption({ label: 'Group volley' });
  const training = page.getByRole('region', { name: 'Training conversation' });
  await training.getByRole('button', { name: 'Go on', exact: true }).click();
  await expect(training).toContainText('assign a target', { timeout: 12_000 });
  await button(page, 'Close training').click();

  const traineeAmmo = page.getByTestId('archery-trainee-2-ammo');
  const readAmmo = async () => Number((await traineeAmmo.innerText()).split(' ')[0]);
  await expect.poll(readAmmo, { timeout: 18_000 }).toBeLessThan(5);
  await button(page, 'Select group').click();
  await button(page, 'Assign target').click();
  await expect(page.getByRole('region', { name: 'Mithra' })).toContainText('East target');
  const beforeVolley = await readAmmo();
  await button(page, 'Ready bow').click();
  await expect(page.getByTestId('mithra-status')).toHaveText('Ready to release', { timeout: 14_000 });
  await expect(traineeAmmo).toHaveText(`${beforeVolley} arrows`);
  await evidence(page, info, 'courtyard-desktop.png');
  if (recording) {
    const { actors } = await view(page);
    await info.attach('palette-positions', { body: JSON.stringify(actors), contentType: 'application/json' });
  }
  await button(page, 'Fire').click();
  // Mithra still has a stocked quiver even if the trainee was resupplying when the order arrived.
  await expect(page.getByTestId('mithra-ammo')).toHaveText('3 arrows', { timeout: 14_000 });

  await page.getByRole('combobox', { name: 'Position order' }).selectOption('move');
  const [x, y] = (await view(page)).stations.west!;
  await canvas(page).click({ position: { x, y } });
  await expect.poll(async () => (await view(page)).ground['archery-trainee-2']!.x, { timeout: 15_000 }).toBeLessThan(215);
  await page.getByRole('combobox', { name: 'Position order' }).selectOption('withdraw');
  await expect.poll(async () => (await view(page)).ground['archery-trainee-2']!.d, { timeout: 15_000 }).toBeGreaterThan(355);

  await button(page, 'Ready bow').click();
  await button(page, 'Select group').click();
  await expect(button(page, 'Select group')).toHaveAttribute('aria-pressed', 'false');
  await button(page, 'Global ceasefire').click();
  await expect(page.getByTestId('archery-trainee-2-status')).toHaveText('Ceasefire acknowledged');

  await button(page, 'Exit Archery Ground').click();
  await expect(page.locator('.stage')).toHaveAttribute('data-traveller', 'mithra');
  await expect(canvas(page)).not.toHaveAttribute('data-archery-view', /.+/);
  await enter(page);
  await expect(page.getByTestId('varuna-ammo')).toHaveText('5 arrows');
  await page.reload();
  await expect(button(page, 'Enter Archery Ground')).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('.stage')).toHaveAttribute('data-traveller', 'mithra');
  const saved = await page.evaluate(() => Object.keys(localStorage).flatMap(key =>
    key.endsWith(':journey:pinaka-playtest') ? [JSON.parse(localStorage.getItem(key)!).flags] : []
  ));
  expect(saved.flat()).toContain('archery-fixture-preserved');
  expect(failures).toEqual([]);
});

const regionalGrounds = [
  ['dwarka', 'poi_caravan_camp', 'The Caravan Ground', 'North Dwarka', 'ridge'],
  ['narmada', 'poi_high_camp', 'The High Camp', 'Narmada', 'glade'],
  ['aravali', 'poi_nomad_ground', 'Nomad Ground', 'Aravali', 'rise']
] as const;

test('Harappa expedition forms, rehearses, restores duties and dismisses a trainee', async ({ page }, info) => {
  const partySeed = 'expedition-party-playtest';
  const flags = ['met:npc_enkidu', 'recruited:npc_enkidu', 'companion:npc_enkidu'];
  const failures: string[] = [];
  page.on('pageerror', error => failures.push(error.message));
  await seedJourney(page, partySeed, { fieldMapId: 'field_map_twins', characterId: 'mithra', flags });
  await page.goto(url.replace(seed, partySeed) + '19,17');
  await enter(page);

  const traineeId = 'archery-trainee-1';
  const traineeRow = page.locator('.archery-companion').filter({ has: page.getByTestId(`${traineeId}-status`) });
  const trainee = (await traineeRow.getByRole('button').innerText()).trim();
  const roster = page.getByRole('region', { name: 'Expedition party' });
  const member = roster.getByRole('listitem', { name: trainee, exact: true });
  const talk = roster.getByRole('button', { name: `Talk with ${trainee}`, exact: true });
  const openParty = () => button(page, 'Expedition party').click();
  const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)!), journeyStorageKey(partySeed));

  await openParty();
  await button(page, 'Form expedition party').click();
  await expect(roster.getByRole('listitem')).toHaveCount(2);
  await talk.click();
  await button(page, 'Invite to expedition').click();
  await expect(roster.getByRole('listitem')).toHaveCount(3);
  const portrait = await member.locator('img').getAttribute('src');
  await expect.poll(() => member.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await talk.click();
  await page.getByRole('dialog', { name: trainee, exact: true }).getByRole('combobox', { name: 'Assign duty' }).selectOption('supplies');
  await button(page, 'Back to roster').click();
  await expect(member).toContainText('Supply handling');

  const starting = (await view(page)).ground[traineeId]!;
  const recipient = roster.getByRole('combobox', { name: 'Order recipient' });
  const orders = roster.getByRole('combobox', { name: 'Expedition position order' });
  await expect(recipient).toHaveValue('');
  await expect(orders).toBeDisabled();
  await recipient.selectOption('all');
  await orders.selectOption('follow');
  await expect.poll(async () => {
    const { x, d } = (await view(page)).ground[traineeId]!;
    return Math.hypot(x - starting.x, d - starting.d);
  }).toBeGreaterThan(20);
  await orders.selectOption('hold');
  await expect(page.getByTestId(`${traineeId}-status`)).toHaveText(/^(Ready|Out of arrows)$/);
  await evidence(page, info, 'harappa-expedition-party.png');

  expect(await saved()).toMatchObject({
    characterId: 'mithra', flags: expect.arrayContaining(flags),
    expeditionParty: {
      duties: { varuna: 'leadership', mithra: 'scouting' },
      recruits: [{ id: `field_map_twins:${traineeId}`, duty: 'supplies' }]
    }
  });
  await page.reload();
  await expect(page.locator('.stage')).toHaveAttribute('data-traveller', 'mithra', { timeout: 45_000 });
  await enter(page);
  await openParty();
  await expect(member).toContainText('Supply handling');
  await expect(member.locator('img')).toHaveAttribute('src', portrait!);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(recipient).toBeInViewport();
  await expect(orders).toBeInViewport();
  await recipient.selectOption(traineeId);
  await expect(orders).toBeEnabled();
  await talk.click();
  await button(page, 'Part ways for now').click();
  await expect(member).toHaveCount(0);
  await expect(recipient).toHaveValue('');
  await expect(orders).toBeDisabled();
  await expect(roster.getByRole('group', { name: 'Available to invite' }).getByRole('button')).toHaveCount(2);
  await expect.poll(async () => (await saved()).expeditionParty.recruits).toEqual([]);

  await recipient.selectOption('mithra');
  await button(page, 'Select Mithra').click();
  await button(page, 'Control Mithra').click();
  await expect.poll(async () => (await view(page)).controlledId).toBe('mithra');
  await expect(recipient).toHaveValue('');
  await expect(orders).toBeDisabled();
  await button(page, 'Select Varuna').click();
  await button(page, 'Control Varuna').click();
  await expect.poll(async () => (await view(page)).controlledId).toBe('varuna');
  await expect(recipient).toHaveValue('');
  await expect(orders).toBeDisabled();
  await recipient.selectOption('all');
  await expect(orders).toBeEnabled();
  await evidence(page, info, 'harappa-expedition-portrait.png');
  expect(await saved()).toMatchObject({ characterId: 'mithra', flags: expect.arrayContaining(flags) });
  expect(failures).toEqual([]);
});

for (const [region, poi, place, title, defaultTarget] of regionalGrounds) {
  test(`regional ground ${title} opens at its canon entrance and restores the journey`, async ({ page }, info) => {
    const failures: string[] = [];
    page.on('pageerror', error => failures.push(error.message));
    const map = `field_map_${region}`;
    const localUrl = url.replace('field_map_twins', map);
    await seedJourney(page, seed, { fieldMapId: map, characterId: 'mithra' });
    await page.goto(localUrl + poi);
    await expect(page.getByRole('heading', { name: place, exact: true })).toBeVisible({ timeout: 45_000 });
    await enter(page);
    await expect(page.getByRole('heading', { name: `${title} Archery Ground` })).toBeVisible();
    await expect(target(page)).toHaveValue(defaultTarget);
    await button(page, 'Prepare Shot').click();
    await expect(button(page, 'Release')).toBeEnabled({ timeout: 15_000 });
    await page.keyboard.press('KeyF');
    await expect(page.getByTestId('varuna-ammo')).toHaveText('4 arrows');
    await evidence(page, info, `${region}-archery-ground.png`);
    await button(page, 'Exit Archery Ground').click();
    await expect(page.locator('.stage')).toHaveAttribute('data-traveller', 'mithra');
    await expect(button(page, 'Enter Archery Ground')).toBeVisible();
    await enter(page);
    await expect(page.getByTestId('varuna-ammo')).toHaveText('5 arrows');
    await page.goto(localUrl + '0,0');
    await expect(button(page, 'Enter Archery Ground')).toBeVisible({ timeout: 45_000 });
    await expect(page.locator('.stage')).toHaveAttribute('data-traveller', 'mithra');
    expect(failures).toEqual([]);
  });
}

test.describe('touch Lothal range', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 393, height: 852 } });

  test('selects a target and Mithra on the ground and orders her while moving', async ({ page }, info) => {
    await page.goto(url.replace('field_map_twins', 'field_map_lothal') + 'poi_lothal_camp');
    await enter(page);
    await expect(page.getByRole('heading', { name: 'Lothal Archery Ground' })).toBeVisible();
    await expect(target(page).locator('option[value=north]')).toHaveText('North reed target');
    const tapAt = async ([x, y]: [number, number]) => {
      const box = (await canvas(page).boundingBox())!;
      await page.touchscreen.tap(box.x + x, box.y + y);
    };
    await tapAt((await view(page)).targets.north!);
    await expect(target(page)).toHaveValue('north');
    await tapAt((await view(page)).actors.mithra!);
    await expect(button(page, 'Select Mithra')).toHaveAttribute('aria-pressed', 'true');
    const exit = await button(page, 'Exit Archery Ground').boundingBox();
    const ceasefire = await button(page, 'Ceasefire').boundingBox();
    const roster = page.getByRole('group', { name: 'Range actors' });
    const rows = await roster.locator('.archery-companion').evaluateAll(actors => actors.map(actor => actor.getBoundingClientRect().top));
    expect(new Set(rows).size).toBe(1);
    for (const box of [exit, ceasefire]) {
      expect(box).not.toBeNull();
      expect(box!.x + box!.width).toBeLessThanOrEqual(393);
    }
    await button(page, 'Ready bow').tap();
    await expect(page.getByTestId('mithra-status')).toHaveText('Ready to release', { timeout: 12_000 });
    const move = (await button(page, 'Move east').boundingBox())!;
    const fire = (await button(page, 'Fire').boundingBox())!;
    const movement = { x: move.x + move.width / 2, y: move.y + move.height / 2, id: 0 };
    const command = { x: fire.x + fire.width / 2, y: fire.y + fire.height / 2, id: 1 };
    const client = await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [movement] });
    try {
      await expect(status(page)).toHaveText('Moving');
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [movement, command] });
      await expect(page.getByRole('region', { name: 'Mithra' })).toContainText('4 arrows', { timeout: 12_000 });
      await expect(status(page)).toHaveText('Moving');
      await evidence(page, info, 'courtyard-mobile.png');
    } finally {
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await client.detach();
    }
    await expect(status(page)).toHaveText('Ready');
    await button(page, 'Practise').tap();
    await button(page, 'Select Mithra').tap();
    await expect(button(page, 'Select Mithra')).toHaveAttribute('aria-pressed', 'false');
    await expect(button(page, 'Global ceasefire')).toBeVisible();
    await expect(button(page, 'Fire')).toHaveCount(0);
    await target(page).selectOption('east');
    const mithra = page.getByRole('region', { name: 'Mithra' });
    await expect(mithra).toContainText('North reed target');
    await button(page, 'Global ceasefire').tap();
    await expect(page.getByTestId('mithra-status')).toHaveText('Ceasefire acknowledged');
    await expect(button(page, 'Global ceasefire')).toBeVisible();
    await expect(mithra).not.toContainText('North reed target');
    await button(page, 'Exit Archery Ground').tap();
    await expect(canvas(page)).not.toHaveAttribute('data-archery-view', /.+/);
    await expect(button(page, 'Enter Archery Ground')).toBeVisible();
    await page.goto(url.replace('field_map_twins', 'field_map_lothal') + '0,0');
    await expect(button(page, 'Enter Archery Ground')).toBeVisible({ timeout: 15_000 });
  });
});

test('night ends active practice without spending a nocked arrow or changing the satchel', async ({ page }) => {
  await page.addInitScript(() => {
    const frame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => frame(time =>
      callback(time + Number(document.documentElement.dataset.elapsed ?? 0)));
  });
  await seedJourney(page, seed, { fieldMapId: 'field_map_dwarka', characterId: 'mithra' });
  await page.goto(url.replace('field_map_twins','field_map_dwarka').replace('hour=10','hour=19') + 'poi_caravan_camp');
  await enter(page);
  const satchel = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).satchel, journeyStorageKey(seed));
  const before = await satchel();
  await button(page, 'Prepare Shot').click();
  await expect(button(page, 'Release')).toBeEnabled({timeout:15000});
  await expect(page.getByTestId('varuna-ammo')).toHaveText('5 arrows');
  // Advance the same frame timestamp Phaser reads, including while WorldScene sleeps.
  await page.evaluate(() => { document.documentElement.dataset.elapsed = '330000'; });
  await expect(button(page, 'Exit Archery Ground')).toHaveCount(0);
  await expect(button(page, 'Wait for first light')).toBeVisible({timeout:15000});
  expect(await satchel()).toEqual(before);
});
