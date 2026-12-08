import { expect, test } from '@playwright/test';
import { journeyFixture, journeyStorageKey, seedJourney } from './journey-fixture';
import type { Journey } from '../src/save';

const DAY_MS = 3_600_000;
const SOMA_PERMISSION = 'soma:specimen-permitted';
const SOMA_COLLECTED = 'soma:specimen-collected';
const SOMA_SPECIMEN = 'material_soma_stalk';
const SOMA_FIELDWORK_RETURNED = 'soma:fieldwork-returned';
const SOMA_VIGIL_ENTRY = 'meru-soma-three-pressings';
const flags = [SOMA_PERMISSION, SOMA_COLLECTED, SOMA_FIELDWORK_RETURNED];
const rungs = { discovery_meru_western_stalks: 0, discovery_meru_eastern_stalks: 0 };
const returned = { fieldMapId: 'field_map_aravali', characterId: 'guyuk', flags,
  progress: { ...journeyFixture().progress, rungs }, travelled: 10 * DAY_MS,
  satchel: { [SOMA_SPECIMEN]: 1, item_water_skin: 1 } };
const query = (seed: string, poi = 'poi_quiet_atelier') =>
  `/?seed=${seed}&map=field_map_aravali&at=${poi}&hour=10&door=open&title=skip&firsts=off&events=off`;

test('Ila’s vigil advances one day’s pressings and settles once across reloads', async ({ page }, info) => {
  const seed = 'soma-vigil-desktop';
  await seedJourney(page, seed, returned);
  const save = () => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}') as Journey, journeyStorageKey(seed));
  const place = page.locator('.place h2');
  const ila = page.getByRole('button', { name: /Ila.*apothecary/i });
  const greet = page.getByRole('button', { name: 'Share the field notes' });
  const arrange = page.getByRole('button', { name: 'Arrange the vigil with Ila' });
  const vigil = page.getByRole('dialog', { name: 'The Three Pressings' });
  await page.goto(query(seed, 'poi_rail_head').replace('hour=10', 'hour=20'));
  await expect(place).toHaveText('The Rail-Head', { timeout: 25_000 });
  await ila.click();
  await expect(greet).toHaveCount(0);
  await expect(arrange).toHaveCount(0);
  await page.goto(query(seed));
  await expect(place).toHaveText('The Quiet Atelier', { timeout: 25_000 });
  await arrange.click();
  const schedule = vigil.getByText(/Next dawn is at 6:00 a\.m\./);
  await expect(schedule).toContainText(/about \d+ in-game .*of waiting/);
  await expect(schedule).toContainText('12 in-game hours');
  await vigil.getByRole('button', { name: 'Come back later' }).click();
  expect(await save()).toMatchObject({ travelled: returned.travelled, satchel: returned.satchel });
  await arrange.click();
  await vigil.getByRole('button', { name: 'Begin at dawn' }).click();
  await expect(vigil.getByRole('status')).toHaveText('Dawn');
  const dawn = (await save()).travelled;
  expect(await save()).toMatchObject({ travelled: dawn, somaVigil: { stage: 'dawn', dawn },
    satchel: { item_water_skin: 1 }, characterId: 'guyuk' });
  expect(dawn - returned.travelled).toBeGreaterThan(0);
  expect((await save()).satchel[SOMA_SPECIMEN]).toBeUndefined();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('r');
  await page.reload();
  await expect(vigil.getByRole('status')).toHaveText('Dawn', { timeout: 25_000 });
  expect((await save()).travelled).toBe(dawn);
  await vigil.getByRole('button', { name: 'Keep watch until noon' }).click();
  await expect(vigil.getByRole('status')).toHaveText('Noon');
  expect((await save()).travelled).toBe(dawn + DAY_MS / 4);
  await page.screenshot({ path: info.outputPath('noon-vigil.png') });
  await page.reload();
  await expect(vigil.getByRole('status')).toHaveText('Noon', { timeout: 25_000 });
  await vigil.getByRole('button', { name: 'Keep watch until dusk' }).click();
  await expect(vigil.getByRole('status')).toHaveText('Dusk');
  await vigil.getByRole('button', { name: 'Return to the Atelier' }).click();
  await page.reload();
  await expect(place).toHaveText('The Quiet Atelier', { timeout: 25_000 });
  const done = await save();
  expect(done.travelled).toBe(dawn + DAY_MS / 2);
  expect(done.diaryEvents?.filter(entry => entry.eventId === SOMA_VIGIL_ENTRY)).toHaveLength(1);
  expect(done.flags).toContain(SOMA_COLLECTED);
  expect(done.satchel[SOMA_SPECIMEN]).toBeUndefined();
  await expect(arrange).toHaveCount(0);
});

test('Ila can recover a malformed pressing without charging time or another specimen', async ({ page }) => {
  const seed = 'soma-vigil-recovery';
  await seedJourney(page, seed, { ...returned, satchel: { item_water_skin: 1 },
    railArrival: 'station_aravali_rail_head', railClockOrigin: 0,
    somaVigil: { stage: 'noon', dawn: -1 } });
  const save = () => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}') as Journey, journeyStorageKey(seed));
  const vigil = page.getByRole('dialog', { name: 'The Three Pressings' });
  await page.goto(query(seed, 'poi_rail_head'));
  await expect(vigil.getByRole('status')).toHaveText('Vigil recovery', { timeout: 25_000 });
  await expect(page.locator('.place h2')).toHaveText('The Quiet Atelier');
  const station = page.getByRole('button', { name: 'Enter passenger station' });
  await expect(station).toHaveCount(0);
  expect((await save()).travelled).toBe(returned.travelled);
  await vigil.getByRole('button', { name: 'Resume the vigil' }).click();
  await expect(vigil.getByRole('status')).toHaveText('Noon');
  await page.reload();
  await expect(vigil.getByRole('status')).toHaveText('Noon', { timeout: 25_000 });
  await vigil.getByRole('button', { name: 'Keep watch until dusk' }).click();
  await expect(vigil.getByRole('status')).toHaveText('Dusk');
  const done = await save();
  expect(done).toMatchObject({ travelled: returned.travelled, satchel: { item_water_skin: 1 }, characterId: 'guyuk' });
  expect(done.flags).toContain(SOMA_COLLECTED);
  expect(done.satchel[SOMA_SPECIMEN]).toBeUndefined();
  expect(done.diaryEvents?.filter(entry => entry.eventId === SOMA_VIGIL_ENTRY)).toHaveLength(1);
  await page.reload();
  await expect(page.locator('.place h2')).toHaveText('The Rail-Head', { timeout: 25_000 });
  await expect(station).toBeEnabled();
  await expect(vigil).toHaveCount(0);
  expect((await save()).diaryEvents?.filter(entry => entry.eventId === SOMA_VIGIL_ENTRY)).toHaveLength(1);
});

test.describe('portrait vigil handoff', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('resumes the saved vigil at the Atelier and keeps the final action reachable', async ({ page }, info) => {
    const seed = 'soma-vigil-touch';
    const dawn = 10 * DAY_MS;
    await seedJourney(page, seed, { ...returned, satchel: {}, travelled: dawn + DAY_MS / 4,
      somaVigil: { stage: 'noon', dawn } });
    await page.goto(query(seed, 'poi_rail_head'));
    const vigil = page.getByRole('dialog', { name: 'The Three Pressings' });
    await expect(vigil.getByRole('status')).toHaveText('Noon', { timeout: 25_000 });
    await expect(page.locator('.place h2')).toHaveText('The Quiet Atelier');
    await page.screenshot({ path: info.outputPath('portrait-vigil.png') });
    await vigil.getByRole('button', { name: 'Keep watch until dusk' }).tap();
    await expect(vigil.getByRole('status')).toHaveText('Dusk');
  });
});
