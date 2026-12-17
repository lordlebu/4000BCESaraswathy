import { expect, test, type Locator, type Page } from '@playwright/test';
import { journeyStorageKey, worldStorageKey } from '../src/storageKeys';
import { step } from './walk';
import { journeyFixture, seedJourney } from './journey-fixture';

const hour = 150_000;
const railHead = 'station_aravali_rail_head';
const plateau = 'station_narmada_plateau';
const foothills = 'station_meru_foothills';
const platformWidth = 288;
const platformHeight = 271;
const doorPixels: Record<string, { x: number; y: number }> = {
  [railHead]: { x: 204, y: 84 }, [plateau]: { x: 212, y: 84 }, [foothills]: { x: 252, y: 84 }
};
const completion = {
  id: 'meru-soma-three-pressings', eventId: 'meru-soma-three-pressings', origin: 'woven' as const,
  title: 'The Three Pressings', prose: 'We kept Ila’s vigil.', choiceId: 'kept-vigil', choiceLabel: 'Kept the vigil',
  outcome: 'We completed the Three Pressings.', day: 7, fieldMapId: 'field_map_aravali', art: null
};
const aravali = (seed: string) =>
  `?map=field_map_aravali&at=poi_rail_head&seed=${seed}&door=open&title=skip&firsts=off&events=off`;

test.use({ video: process.env.RAIL_RECORD ? 'on' : 'off' });

async function walkToDoor(platform: Locator, id: string, touch = false) {
  const marker = platform.getByRole('button', { name: 'Coach door' });
  if (await marker.count()) {
    const box = await marker.boundingBox();
    expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(48);
    if (touch) await marker.tap(); else await marker.click();
    await expect(platform).toHaveAttribute('data-boarding', 'true', { timeout: 12_000 });
    return;
  }
  const door = doorPixels[id]!;
  const canvas = platform.locator('canvas');
  const bounds = await canvas.boundingBox();
  expect(bounds).not.toBeNull();
  const position = { x: bounds!.width * door.x / platformWidth, y: bounds!.height * door.y / platformHeight };
  if (touch) await canvas.tap({ position });
  else await canvas.click({ position });
  // Wait for the full routed walk. Recording a software-rendered walk can take over five seconds.
  await expect(platform).toHaveAttribute('data-boarding', 'true', { timeout: 12_000 });
}

async function walkCoach(coach: Locator, targetX: number, targetY: number, touch = false) {
  const canvas = coach.locator('canvas');
  const marker = targetX === 30 || targetX === 3 ? 'Gangway' : targetX === 16 && targetY === 11 ? 'Coach door' : '';
  for (let step = 0; step < 8; step++) {
    await expect(coach).toHaveAttribute('data-settled', 'true', { timeout: 25_000 });
    const door = coach.getByRole('button', { name: marker, exact: true });
    if (marker && await door.isVisible()) {
      await door.click();
      await expect(coach).toHaveAttribute('data-at', `${targetX},${targetY}`, { timeout: 12_000 });
      return;
    }
    const bounds = await canvas.boundingBox();
    const left = Number(await coach.getAttribute('data-view-left'));
    expect(bounds).not.toBeNull();
    const zoom = Number(await coach.getAttribute('data-zoom'));
    const top = Number(await coach.getAttribute('data-view-top'));
    const farEdge = Math.floor((left + bounds!.width / zoom - 8) / 8);
    const nearEdge = Math.ceil((left + 8) / 8);
    const x = Math.max(nearEdge, Math.min(farEdge, targetX));
    // The boarding steps are a spur off the aisle, so approach along the aisle while cropped.
    const y = marker === 'Coach door' && x !== targetX ? 7 : targetY;
    const position = { x: (x * 8 + 4 - left) * zoom, y: (y * 8 + 4 - top) * zoom };
    if (touch) await canvas.tap({ position });
    else await canvas.click({ position });
    await expect(coach).toHaveAttribute('data-at', `${x},${y}`, { timeout: 12_000 });
    if (x === targetX) return;
  }
  throw new Error(`The coach camera did not bring ${targetX},${targetY} into reach.`);
}

async function animationControls(page: Page) {
  await page.getByText('Railway animation preview', { exact: true }).click();
  return { phase: page.locator('[data-rail-phase]'), jump: page.getByLabel('Jump to') };
}

async function coachLightPixels(coach: Locator) {
  return coach.locator('canvas').evaluate((node: HTMLCanvasElement) => {
    const context = node.getContext('2d')!;
    return [context.getImageData(0, 16, node.width, 18), context.getImageData(0, 34, node.width, node.height - 34)]
      .map(({ data }) => {
        let hash = 1;
        for (const channel of data) hash = Math.imul(hash, 31) + channel | 0;
        return hash;
      });
  });
}

async function expectCoachPainted(coach: Locator) {
  const canvas = coach.locator('canvas');
  await expect(canvas).toBeVisible();
  await expect.poll(() => canvas.evaluate((node: HTMLCanvasElement) => {
    const { width, height, parentElement } = node;
    if (!width || !height || width !== parentElement!.clientWidth || height !== parentElement!.clientHeight) return false;
    const { data } = node.getContext('2d')!.getImageData(0, 0, width, height);
    let opaque = 0;
    for (let alpha = 3; alpha < data.length; alpha += 4) if (data[alpha]) opaque++;
    return opaque > width * height / 2;
  })).toBe(true);
}

async function measureRailFrames(page: Page, label: string) {
  if (!process.env.RAIL_PERF) return;
  const value = await page.evaluate(() => new Promise<{ median: number; p95: number }>(resolve => {
    const samples: number[] = [];
    let last = 0;
    function frame(now: number) {
      if (last) samples.push(now - last);
      last = now;
      if (samples.length < 100) return requestAnimationFrame(frame);
      samples.sort((a, b) => a - b);
      resolve({ median: samples[50]!, p95: samples[94]! });
    }
    requestAnimationFrame(frame);
  }));
  console.log(`Railway frame intervals (${label})`, value);
}

test('a new journey can enter the passenger station without replacing the local line', async ({ page }, info) => {
  const stationAction = page.getByRole('button', { name: 'Enter passenger station' });
  await page.goto(aravali('rail-public'));
  await expect(page.locator('.place h2')).toHaveText('The Rail-Head', { timeout: 25_000 });
  await expect(page.getByRole('button', { name: 'Ride the line' })).toBeVisible();
  await stationAction.click();
  await page.getByRole('button', {name:'Walk to platform',exact:true}).click({timeout:25000});
  const station = page.getByRole('dialog', { name: 'The Rail-Head' });
  const scene = station.getByRole('application', { name: 'The Rail-Head platform and approach' });
  await expect(scene).toHaveAttribute('data-at', '17,29', { timeout: 25_000 });
  const mapBounds = await scene.boundingBox();
  const controls = await station.getByRole('region', { name: 'Station', exact: true }).boundingBox();
  expect(controls!.y).toBeGreaterThanOrEqual(mapBounds!.y + mapBounds!.height);
  await scene.focus();
  await page.keyboard.down('ArrowUp');
  try {
    await expect(scene).not.toHaveAttribute('data-at', '17,29');
  } finally {
    await page.keyboard.up('ArrowUp');
  }
  await walkToDoor(scene, railHead);
  await station.getByRole('button', { name: 'Departures', exact: true }).click();
  const menu = page.getByRole('dialog', { name: 'Station information' });
  await expect(menu.getByRole('region', { name: 'Departures' })).toContainText('at 06:00');
  await menu.getByRole('button', { name: 'Close', exact: true }).click();
  await station.getByRole('button', { name: 'View train exterior' }).click();
  await expect(station.getByRole('img', { name: 'Charcoal-fired locomotive coupled to two teak passenger coaches' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('rail-head-station.png') });
  await station.getByRole('button', { name: 'Leave station' }).click();
  await page.reload();
  await expect(stationAction).toBeVisible({ timeout: 25_000 });
});

test('the deployed game ignores the development carriage URL', { tag: '@production-art' }, async ({ page }) => {
  await seedJourney(page, 'rail-production', { diaryEvents: [completion] });
  await page.goto(`${aravali('rail-production')}&rail=review&station=${plateau}`);
  await page.getByRole('button', { name: 'Enter passenger station' }).click({ timeout: 25_000 });
  await page.getByRole('button', {name:'Walk to platform',exact:true}).click({timeout:25000});
  const station = page.getByRole('dialog', { name: 'The Rail-Head' });
  const scene = station.getByRole('application', { name: 'The Rail-Head platform and approach' });
  await expect(scene).toHaveAttribute('data-at', '17,29', { timeout: 25_000 });
  await expect(scene).toHaveAttribute('data-zoom', '3');
  await expect(station.getByRole('link', { name: 'Open boarding review' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Carriage review' })).toHaveCount(0);
});

if (!process.env.PLAYWRIGHT_PRODUCTION_ART) {
  test('walks both parked coaches on desktop', async ({ page }, info) => {
    const seed = 'coach-desktop';
    await seedJourney(page, seed, { diaryEvents: [completion] });
    await page.goto(`/?rail=review&station=${railHead}&seed=${seed}`);
    await page.getByRole('button', { name: 'Copy journey for review' }).click();
    const platform = page.getByRole('application', { name: 'The Rail-Head platform and approach' });
    await expect(platform).toHaveAttribute('data-boarding', 'false', { timeout: 25_000 });
    await walkToDoor(platform, railHead);
    await page.getByRole('button', { name: 'Board for Meru Foothills Station' }).click();
    const a = page.getByRole('application', { name: 'Coach A interior' });
    await expect(a).toHaveAttribute('data-at', '16,11', { timeout: 25_000 });
    const { phase, jump } = await animationControls(page);
    await jump.selectOption({ label: 'Daylight' });
    const [windowBefore, cabinBefore] = await coachLightPixels(a);
    await measureRailFrames(page, 'desktop parked');
    await page.getByRole('button', { name: 'Play preview' }).click();
    await expect.poll(async () => (await coachLightPixels(a))[0]).not.toBe(windowBefore);
    await expect.poll(async () => (await coachLightPixels(a))[1]).toBe(cabinBefore);
    await measureRailFrames(page, 'desktop moving');
    await a.focus();
    await page.keyboard.down('ArrowUp');
    try {
      await expect(a).not.toHaveAttribute('data-at', '16,11');
    } finally {
      await page.keyboard.up('ArrowUp');
    }
    await walkCoach(a, 30, 7);
    const beforeCross = Number(await phase.getAttribute('data-route'));
    await page.screenshot({ path: info.outputPath('coach-a-desktop.png') });
    await page.getByRole('button', { name: 'Enter Coach B' }).click();
    const b = page.getByRole('application', { name: 'Coach B interior' });
    await expect.poll(async () => Number(await phase.getAttribute('data-route'))).toBeGreaterThan(beforeCross);
    await walkCoach(b, 29, 8);
    await expect(b).toHaveAttribute('data-zoom', '2');
    await jump.selectOption({ label: 'Night' });
    await page.screenshot({ path: info.outputPath('coach-b-desktop.png') });

    await page.getByRole('button', { name: 'Platform view' }).click();
    await jump.selectOption({ label: 'Departure' });
    const exterior = page.getByRole('img', { name: 'Animated train exterior' });
    const sample = () => exterior.evaluate((node: HTMLCanvasElement) => node.toDataURL());
    await expect.poll(sample).not.toBe(await exterior.evaluate((node: HTMLCanvasElement) => {
      const blank = document.createElement('canvas');
      blank.width = node.width;
      blank.height = node.height;
      return blank.toDataURL();
    }));
    const parked = await sample();
    await page.getByRole('button', { name: 'Play preview' }).click();
    await expect(phase).toHaveAttribute('data-rail-phase', 'Departing');
    await expect.poll(sample).not.toBe(parked);
    await page.screenshot({ path: info.outputPath('rail-head-departure.png') });
    await jump.selectOption({ label: 'Dawn' });
    await expect(phase).toHaveAttribute('data-rail-phase', 'Approaching');
    await page.screenshot({ path: info.outputPath('meru-approach.png') });
    await jump.selectOption({ label: 'Arrival' });
    await expect(phase).toHaveText('Arrived · Day 2 · 06:00');
    await page.screenshot({ path: info.outputPath('meru-arrival.png') });
  });

  test.describe('isolated boarding review', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

    test('boards at all three stations and resumes Plateau boarding on reload', async ({ page }, info) => {
      const seed = 'rail-review-party';
      const ordinary = journeyStorageKey(seed);
      const review = journeyStorageKey(seed, 'rail-review');
      await seedJourney(page, 'rail-review-pre-soma', { flags: ['soma:vigil-started'] });
      await seedJourney(page, seed, { diaryEvents: [completion], travelled: 13 * hour, characterId: 'mithra',
        activeExpedition: { kind: 'regional', id: 'meru-soma', phase: 'preparing', revision: 4,
          cargo: { item_prepared_food: 2 }, issued: true },
        expeditionParty: { duties: { varuna: 'leadership', mithra: 'scouting' }, recruits: [
          { id: 'field_map_twins:archery-trainee-1', duty: 'supplies' }, { id: 'field_map_twins:archery-trainee-2', duty: 'archery' }
        ] }, satchel: { item_water_skin: 1 } });
      const saved = (key: string) => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), key);
      await page.goto(`/?rail=review&station=${foothills}&seed=rail-review-pre-soma`);
      await page.getByRole('button', { name: 'Copy journey for review' }).tap();
      await expect(page.getByRole('application')).toHaveAttribute('data-settled', 'true', { timeout: 25_000 });
      await page.goto(`/?rail=review&station=${plateau}&seed=${seed}`);
      const before = await saved(ordinary);
      await page.getByRole('button', { name: 'Copy journey for review' }).tap();
      await expect(page.getByText(/Departs tomorrow at 18:00 · Wait 23h/)).toBeVisible();
      await expect(page.getByText('Arrives the day after tomorrow at 06:00')).toBeVisible();
      await expect(page.getByText(/Departs today at 20:00 · Wait 1h/)).toBeVisible();
      const boardMeru = page.getByRole('button', { name: 'Board for Meru Foothills Station' });
      await expect(boardMeru).toBeDisabled();
      const scene = page.getByRole('application', { name: 'Plateau Station platform and approach' });
      await expect(scene).toHaveAttribute('data-members',
        'mithra,varuna,field_map_twins:archery-trainee-1,field_map_twins:archery-trainee-2', { timeout: 25_000 });
      await walkToDoor(scene, plateau, true);
      await page.screenshot({ path: info.outputPath('plateau-station-portrait.png') });
      await boardMeru.tap();
      await expect(page.getByRole('heading', { name: 'Carriage review' })).toBeVisible();
      const a = page.getByRole('application', { name: 'Coach A interior' });
      await expect(a).toHaveAttribute('data-at', '16,11', { timeout: 25_000 });
      const boarded = await saved(review);
      expect(boarded).toMatchObject({ travelled: 36 * hour, satchel: before.satchel, characterId: before.characterId,
        railJourney: { checkpoint: 0, origin: { id: plateau }, lastStop: { id: plateau } } });
      expect(boarded.railJourney.manifest).toHaveLength(4);
      await page.reload();
      await expect(page.getByText('Boarded at Plateau Station · 18:00')).toBeVisible({ timeout: 25_000 });
      await expect(a).toHaveAttribute('data-at', '16,11', { timeout: 25_000 });
      expect(await saved(review)).toEqual(boarded);
      await expect(a).toHaveAttribute('data-zoom', '2');
      expect((await a.locator('canvas').boundingBox())!.width).toBeLessThan(528);
      const { phase, jump } = await animationControls(page);
      await jump.selectOption({ label: 'Night' });
      await expect(phase).toHaveText('Travelling · Day 1 · 23:00');
      await measureRailFrames(page, 'portrait parked');
      await page.getByRole('button', { name: 'Play preview' }).tap();
      await measureRailFrames(page, 'portrait moving');
      const initialView = await a.getAttribute('data-view-left');
      await walkCoach(a, 30, 7, true);
      expect(Number(await a.getAttribute('data-view-left'))).toBeGreaterThan(Number(initialView));
      await page.getByRole('button', { name: 'Enter Coach B' }).tap();
      const b = page.getByRole('application', { name: 'Coach B interior' });
      await expect(b).toHaveAttribute('data-members', 'mithra,varuna,field_map_twins:archery-trainee-1,field_map_twins:archery-trainee-2',
        { timeout: 25_000 });
      await walkCoach(b, 29, 8, true);
      await page.screenshot({ path: info.outputPath('coach-b-portrait.png') });
      const inB = await saved(review);
      expect(inB.railInterior).toMatchObject({ coachId: 'meru-coach-b', at: { x: 29, y: 8 } });
      expect(inB.railJourney).toEqual(boarded.railJourney);
      expect(inB.travelled).toBe(boarded.travelled);
      const beforeReload = Number(await phase.getAttribute('data-route'));
      await page.reload();
      await expect(b).toHaveAttribute('data-at', '29,8', { timeout: 25_000 });
      await expect(b).toHaveAttribute('data-zoom', '2');
      await animationControls(page);
      await expect(page.getByRole('button', { name: 'Pause preview' })).toHaveCount(0);
      expect(Number(await phase.getAttribute('data-route'))).toBeGreaterThanOrEqual(beforeReload);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(page.getByText('Reduced motion is on. Choose a still preview above.')).toBeVisible();
      const still = await coachLightPixels(b);
      await jump.selectOption({ label: 'Arrival' });
      await expect(phase).toHaveText('Arrived · Day 2 · 06:00');
      await expect.poll(() => coachLightPixels(b)).not.toEqual(still);
      await expect(page.getByRole('button', { name: /Play preview|Replay preview/ })).toHaveCount(0);
      await walkCoach(b, 3, 8, true);
      await page.getByRole('button', { name: 'Enter Coach A' }).tap();
      await walkCoach(a, 16, 11, true);
      await page.getByRole('button', { name: 'Return to boarding platform' }).tap();
      await expect(scene).toHaveAttribute('data-boarding', 'true', { timeout: 25_000 });
      const returned = await saved(review);
      expect(returned.railJourney).toBeUndefined();
      expect(returned.railInterior).toBeUndefined();
      expect(returned.travelled).toBe(boarded.travelled);
      expect(returned.diaryEvents).toEqual(boarded.diaryEvents);
      expect(returned.satchel).toEqual(boarded.satchel);
      expect(returned.expeditionParty).toEqual(boarded.expeditionParty);
      expect(returned.activeExpedition).toEqual(before.activeExpedition);
      const pick = page.getByLabel('Review station');
      for (const [id, origin, destination] of [
        [foothills, 'Meru Foothills Station', 'The Rail-Head'],
        [railHead, 'The Rail-Head', 'Meru Foothills Station']
      ]) {
        await pick.selectOption(id);
        const platform = page.getByRole('application', { name: `${origin} platform and approach` });
        await expect(platform).toHaveAttribute('data-boarding', 'false', { timeout: 25_000 });
        if (id === foothills) await page.screenshot({ path: info.outputPath('meru-foothills-station.png') });
        await walkToDoor(platform, id, true);
        await page.getByRole('button', { name: `Board for ${destination}` }).tap();
        await expect(page.getByText(`Boarded at ${origin} · 06:00`)).toBeVisible();
        if (id === foothills) {
          await page.emulateMedia({ reducedMotion: 'no-preference' });
          const reverse = await animationControls(page);
          await expect(reverse.phase).toHaveAttribute('data-rail-direction', '-1');
          await page.getByRole('button', { name: 'Platform view' }).tap();
          await page.getByRole('button', { name: 'Play preview' }).tap();
          await expect(reverse.phase).toHaveAttribute('data-rail-phase', 'Departing');
          await expect.poll(async () => Number(await reverse.phase.getAttribute('data-route'))).toBeLessThan(2);
          await page.screenshot({ path: info.outputPath('meru-return-departure.png') });
          await reverse.jump.selectOption({ label: 'Night' });
          expect(Number(await reverse.phase.getAttribute('data-route'))).toBeLessThan(1);
          await page.getByRole('button', { name: 'Coach view' }).tap();
        }
        await page.getByRole('button', { name: 'Return to boarding platform' }).tap();
      }
      expect(await saved(ordinary)).toEqual(before);
      const bakes = await page.evaluate(({ ordinaryKey, reviewKey }) =>
        [localStorage.getItem(ordinaryKey), localStorage.getItem(reviewKey)],
      { ordinaryKey: worldStorageKey(seed, 'field_map_meru_foothills'),
        reviewKey: worldStorageKey(seed, 'field_map_meru_foothills', 'rail-review') });
      expect(bakes[0]).toBeNull();
      expect(bakes[1]).not.toBeNull();
    });
  });
}

for (const touch of [false, true]) {
  test.describe(touch ? 'portrait rail passenger' : 'desktop rail passenger', () => {
    test.use(touch ? { hasTouch: true, viewport: { width: 390, height: 844 } } : {});
    test('rides the public service and lands at a verified regional station', { tag: '@production-art' }, async ({ page }, info) => {
      const seed = touch ? 'rail-passenger-touch' : 'rail-passenger-desktop';
      const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)!), journeyStorageKey(seed));
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      const platformDoor = button('Platform');
      const journeyMenu = page.getByRole('dialog', { name: 'Journey' });
      const nearby = async (full: string, short?: string) => {
        if (short && await button(short).isVisible()) return button(short).click();
        await button('Journey').click();
        await journeyMenu.getByRole('button', { name: full, exact: true }).click();
      };
      const expectDoorAnchor = async (owner: Locator, marker: string, x: number, y: number) => {
        const anchor = owner.locator(`[data-door-label="${marker}"]`);
        await expect(anchor.getByRole('button')).toBeVisible();
        await expect.poll(() => anchor.evaluate((node: HTMLElement, point) => {
          const { viewLeft, viewTop, zoom } = node.closest<HTMLElement>('[data-cutaway]')!.dataset;
          return Math.max(Math.abs(node.offsetLeft - (point.x - Number(viewLeft)) * Number(zoom)),
            Math.abs(node.offsetTop - (point.y - Number(viewTop)) * Number(zoom)));
        }, { x, y })).toBeLessThanOrEqual(1);
      };
      await seedJourney(page, seed, { characterId: 'guyuk', diaryEvents: [], satchel: { item_water_skin: 1 },
        ...(touch && {
          expeditionParty: { duties: { varuna: 'leadership', mithra: 'scouting' },
            recruits: [{ id: 'field_map_twins:archery-trainee-1', duty: 'supplies' }] },
          activeExpedition: { kind: 'regional', id: 'meru-soma', phase: 'preparing', revision: 4,
            issued: true, cargo: { item_prepared_food: 2 } }
        })
      });
      await page.goto(aravali(seed) + (touch ? '&hour=3' : '&hour=15'));
      const capture = async (view: string) => info.attach(`${view}-${touch ? 'portrait' : 'desktop'}`, {
        body: await page.screenshot(), contentType: 'image/png'
      });
      await button('Enter passenger station').click({ timeout: 25_000 });
      await expect(page.locator('.journey-inquiry .person-portrait')).toHaveAttribute('src', /station-aravali-rail-head-painted/);
      await capture('station-master');
      await page.getByRole('button', {name:'Walk to platform',exact:true}).click({timeout:25000});
      const platform = page.getByRole('application', { name: 'The Rail-Head platform and approach' });
      await expect(platform).toHaveAttribute('data-settled', 'true', { timeout: 25_000 });
      await button('Departures').click();
      const stationMenu = page.getByRole('dialog', { name: 'Station information' });
      const departures = stationMenu.getByRole('region', { name: 'Departures' });
      await expect(departures).toContainText(touch ? 'Departs today at First light' : 'Departs tomorrow at First light');
      await departures.getByText('Itinerary', { exact: true }).click();
      const departureDay = touch ? 'today' : 'tomorrow';
      const plateauDay = touch ? 'tomorrow' : 'the day after tomorrow';
      await expect(departures.getByRole('list', { name: 'Itinerary' }).getByRole('listitem')).toHaveText([
        `Depart The Rail-Head · ${departureDay} 06:00`, `Arrive Plateau Station · ${plateauDay} 06:00`,
        `Depart Plateau Station · ${plateauDay} 08:00`, `Arrive Meru Foothills Station · ${touch ? 'the day after tomorrow' : 'in 3 days'} 06:00`
      ]);
      await stationMenu.getByRole('button', { name: 'Close', exact: true }).click();
      const board = button('Wait and board next train to Meru Foothills Station');
      await expect(board).toBeDisabled();
      await walkToDoor(platform, railHead, touch);
      const manualStarted = Date.now();
      await board.click({ timeout: 15_000 });
      await expect(page.getByRole('dialog',{name:'Setting out'}).locator('img.opening-plate')).toHaveAttribute('src', /poi_station_aravali_rail_head-painted/, {timeout:25000});
      await capture('rail-departure');
      await page.getByRole('button', {name:'Begin journey',exact:true}).click({timeout:25000});
      const coach = page.getByRole('application', { name: 'Coach A interior' });
      await expect(coach).toHaveAttribute('data-at', '16,11', { timeout: 25_000 });
      await expect(coach).toHaveAttribute('data-cutaway', 'meru-coach-a');
      await expectCoachPainted(coach);
      await expect(coach).toHaveAttribute('data-zoom', '3');
      const initialView = Number(await coach.getAttribute('data-view-left'));
      const sceneBounds = await coach.locator('canvas').boundingBox();
      await expectDoorAnchor(coach, 'platform', 128, 109);
      if (touch) await expect(coach.getByRole('button', { name: 'Gangway' })).toHaveCount(0);
      else await expectDoorAnchor(coach, 'gangway', 244, 60);
      expect(touch ? sceneBounds!.width < 264 * 3 : sceneBounds!.width > 264 * 3).toBe(true);
      if (touch) {
        await button('Journey').click();
        await journeyMenu.getByText('Walking controls', { exact: true }).click();
        await expect(journeyMenu.locator('.rail-keyboard-hint')).toBeHidden();
        await journeyMenu.getByText('Coach assignments', { exact: true }).click();
        await expect(journeyMenu.getByText(/Varuna · Coach A · Leadership/)).toBeVisible();
        await journeyMenu.getByRole('button', { name: 'Close', exact: true }).click();
      }
      const boarded = await saved();
      const seatedIds = (coachId: string) => boarded.railJourney.manifest
        .filter((p: { id: string; coachId: string }) => p.id.startsWith('rail-rider/') && p.coachId === coachId)
        .map((p: { id: string }) => p.id).join('|');
      expect(seatedIds('meru-coach-a')).toBeTruthy();
      expect(seatedIds('meru-coach-b')).toBeTruthy();
      await expect(coach).toHaveAttribute('data-passengers', seatedIds('meru-coach-a'));
      expect(boarded.railJourney.manifest.filter((p: { id: string }) => !p.id.startsWith('rail-rider/')).map((p: { id: string }) => p.id)).toEqual(
        touch ? ['varuna', 'mithra', 'field_map_twins:archery-trainee-1'] : ['guyuk']);
      if (!touch) {
        await expect(coach).toHaveAttribute('data-walking-passenger', /\d+/, { timeout: 25_000 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await expect(coach).not.toHaveAttribute('data-walking-passenger', /\d+/);
        await page.emulateMedia({ reducedMotion: 'no-preference' });
      }
      if (!touch) await page.screenshot({ path: info.outputPath('public-carriage.png') });
      await measureRailFrames(page, touch ? 'public portrait moving' : 'public desktop moving');
      await walkCoach(coach, 10, 9, touch);
      await button('Sit').click();
      await capture('coach-a-seated');
      const seatedViewport = await coach.locator('canvas').boundingBox();
      await nearby('Rest here');
      await expect(page.getByText('You rest on the bench as the journey continues.')).toBeVisible();
      expect((await coach.locator('canvas').boundingBox())!.height).toBe(seatedViewport!.height);
      await button('Stand').click();
      await walkCoach(coach, 30, 7, touch);
      if (touch) expect(Number(await coach.getAttribute('data-view-left'))).toBeGreaterThan(initialView);
      await expectDoorAnchor(coach, 'gangway', 244, 60);
      await button('Coach B').click();
      const b = page.getByRole('application', { name: 'Coach B interior' });
      await expect(b).toHaveAttribute('data-cutaway', 'meru-coach-b');
      if (touch) await page.screenshot({ path: info.outputPath('public-carriage.png') });
      await page.reload();
      await expect(b).toHaveAttribute('data-settled', 'true', { timeout: 25_000 });
      await expectCoachPainted(b);
      await expect(b).toHaveAttribute('data-passengers', seatedIds('meru-coach-b'));
      await walkCoach(b, 9, 8, touch);
      await button('Sit').click();
      if (touch) {
        const dock = page.getByRole('region', { name: 'Coach B', exact: true });
        expect(await dock.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
        expect(await dock.getByRole('button').evaluateAll(buttons =>
          new Set(buttons.map(item => (item as HTMLElement).offsetTop)).size)).toBe(1);
        for (const button of await dock.getByRole('button').all()) {
          await expect(button).toBeInViewport({ ratio: 1 });
          expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        }
      }
      await capture('coach-b-seated');
      await nearby('Check personal provisions');
      await expect(page.getByText('Water skin × 1')).toBeVisible();
      await nearby('Look through window');
      await nearby('Speak to fellow traveller', 'Talk');
      await button('Ask about their destination').click();
      const conversation = page.getByRole('dialog', { name: 'Fellow traveller' });
      await expect(conversation.getByText(/Your fellow traveller is bound for/)).toBeVisible();
      await conversation.getByRole('button', { name: 'Back', exact: true }).click();
      expect((await saved()).satchel).toEqual(boarded.satchel);
      expect((await saved()).travelled).toBe(boarded.travelled);
      await walkCoach(b, 3, 8, touch);
      await expect(button('Stand')).toHaveCount(0);
      await nearby('Speak to fellow traveller', 'Talk');
      await button('Ask about their destination').click();
      await expect(conversation.getByText(/Your fellow traveller is bound for/)).toBeVisible();
      await capture('passenger-conversation');
      await conversation.getByRole('button', { name: 'Back', exact: true }).click();
      await button('Coach A').click();
      await expect(coach).toHaveAttribute('data-settled', 'true');
      const coachCell = await coach.getAttribute('data-at');
      await expect(page.getByText(/Your fellow traveller is bound for/)).toHaveCount(0);
      await expect(button('Stand')).toHaveCount(0);
      if (!touch) {
        await page.evaluate(async () => {
          const now = performance.now.bind(performance);
          performance.now = () => now() + 2 * 60 * 60 * 1000;
          await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        });
        const coachPixels = (window: boolean) => coach.locator('canvas').evaluate((canvas: HTMLCanvasElement, window) => {
          const { viewLeft, viewTop, zoom } = canvas.closest<HTMLElement>('[data-cutaway]')!.dataset;
          const x = window ? Math.round((89 - Number(viewLeft)) * Number(zoom)) : 12;
          const y = Math.round(((window ? 10 : 146) - Number(viewTop)) * Number(zoom));
          return Array.from(canvas.getContext('2d')!.getImageData(x, y, window ? 18 : 80, 4).data);
        }, window);
        const [track, view] = await Promise.all([coachPixels(false), coachPixels(true)]);
        await expect.poll(() => coachPixels(false)).not.toEqual(track);
        await expect.poll(() => coachPixels(true)).not.toEqual(view);
        expect((await saved()).travelled).toBe(boarded.travelled);
        expect((await saved()).railJourney.checkpoint).toBe(boarded.railJourney.checkpoint);
      }
      await button('View exterior').click();
      await expect(page.getByRole('application')).toHaveCount(0);
      const exterior = page.locator('.rail-exterior-animation');
      await expect.poll(() => exterior.getAttribute('height')).toBe('190');
      if (!touch) {
        const railPixels = () => exterior.evaluate((canvas: HTMLCanvasElement) => {
          return Array.from(canvas.getContext('2d')!.getImageData(12, 181, 80, 4).data);
        });
        const track = await railPixels();
        await expect.poll(railPixels).not.toEqual(track);
      }
      await capture('moving-exterior');
      expect((await saved()).travelled).toBe(boarded.travelled);
      if (touch) await page.setViewportSize({ width: 320, height: 390 });
      await button('Coach view').click();
      await expect(coach).toHaveAttribute('data-at', coachCell!);
      await expectCoachPainted(coach);
      if (touch) {
        await page.setViewportSize({ width: 390, height: 844 });
        await expectCoachPainted(coach);
      }
      if (touch) {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await button('Journey').click();
      }
      await button(touch ? 'Sleep until next station' : 'Wait').click();
      const skipScene = button('Skip travel scene');
      if (touch) await expect(skipScene).toHaveCount(0);
      else {
        await expect(skipScene).toBeVisible();
        await expect(page.locator('[data-cutaway="meru-coach-a"] canvas')).toBeVisible();
        await expect(platformDoor).toHaveCount(0);
        await expect(page.getByText(/stepped off at Narmada/)).toHaveCount(0);
        expect((await saved()).travelled).toBe(boarded.travelled + 24 * hour);
        await skipScene.click();
      }
      await expect(page.getByRole('status').filter({ hasText: 'stepped off at Narmada' })).toBeVisible();
      await walkCoach(coach, 16, 11, touch);
      await platformDoor.click();
      await page.reload();
      await expect(button('Reboard train')).toBeEnabled({ timeout: 25_000 });
      await capture('plateau-platform');
      await expect(page.getByRole('dialog',{name:/Setting out|Arrival/})).toHaveCount(0);
      expect((await saved()).travelled).toBe(boarded.travelled + 24 * hour);
      if (!touch) {
        await button('Reboard train').click();
        await button('Depart').click();
        await expect(page.getByRole('status').filter({ hasText: 'boarded at Narmada' })).toBeVisible();
        expect((await saved()).travelled).toBe(boarded.travelled + 26 * hour);
        expect((await saved()).railJourney.manifest.filter((p: { role: string }) => p.role === 'vendor'))
          .toMatchObject([{ coachId: 'meru-coach-b', place: 11 }]);
        await page.reload();
        await button('Journey').click({ timeout: 25_000 });
        await button('Sleep until next station').click({ timeout: 25_000 });
        await expect(skipScene).toBeVisible();
        await page.reload();
        await expect(platformDoor).toBeEnabled({ timeout: 25_000 });
        expect((await saved()).travelled).toBe(boarded.travelled + 48 * hour);
        await platformDoor.click();
      }
      await page.getByRole('button', { name: /^Leave for / }).click();
      await expect(page.getByRole('dialog',{name:'Arrival',exact:true}).locator('img.opening-plate'))
        .toHaveAttribute('src', touch ? /poi_station_narmada_plateau-painted/ : /poi_station_meru_foothills-painted/, {timeout:25000});
      await capture('rail-arrival');
      await page.getByRole('button', {name:'Continue',exact:true}).click({timeout:25000});
      await expect(button('Enter passenger station')).toBeVisible({ timeout: 25_000 });
      await page.reload();
      await expect(button('Enter passenger station')).toBeVisible({ timeout: 25_000 });
      const manualMs = Date.now() - manualStarted;
      const landed = await saved();
      expect(landed.railJourney).toBeUndefined();
      expect(landed.diaryEvents).toEqual([...boarded.diaryEvents, expect.objectContaining({
        choiceId: 'arrived', fieldMapId: landed.fieldMapId
      })]);
      expect(landed.flags).toEqual(boarded.flags);
      expect(landed.characterId).toBe('guyuk');
      expect(landed.expeditionParty).toEqual(boarded.expeditionParty);
      expect(landed.activeExpedition).toEqual(boarded.activeExpedition);
      expect(landed.satchel).toEqual(boarded.satchel);
      expect(landed.travelled).toBe(boarded.travelled + (touch ? 24 : 48) * hour);
      expect(landed.railArrival).toBe(touch ? plateau : foothills);
      if (!touch) {
        await page.locator('.place').getByRole('button', {name:'Leave', exact:true}).click();
        // Approach the verified Meru entrance on foot after leaving its landing tile.
        await step(page, 'ArrowUp');
        await expect(button('Enter passenger station')).toHaveCount(0);
        await page.reload();
        await page.waitForFunction(() => {
          const at = (window as Window & { __walker?: () => { x: number; y: number } }).__walker?.();
          return at?.x === 24 && at.y === 29;
        });
        await step(page, 'ArrowDown');
      }
      // Return from the terminal or start a new run at the intermediate station.
      await button('Enter passenger station').click();
      await page.getByRole('button', {name:'Walk to platform',exact:true}).click({timeout:25000});
      const returning = page.getByRole('dialog').getByRole('application');
      await expect(returning).toHaveAttribute('data-settled', 'true', { timeout: 25_000 });
      await walkToDoor(returning, landed.railArrival, touch);
      await button('Wait and board next train to The Rail-Head').click();
      await page.getByRole('button', {name:'Begin journey',exact:true}).click({timeout:25000});
      await expect(coach).toHaveAttribute('data-settled', 'true', { timeout: 25_000 });
      const reverse = await saved();
      expect(reverse.railJourney.direction).toBe('returning');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const expressStarted = Date.now();
      await button('Journey').click();
      await page.getByText('Express travel', { exact: true }).click();
      await button(`Skip remaining journey to The Rail-Head (${touch ? 'about a day' : 'two days'})`).click();
      await page.getByRole('button', {name:'Continue',exact:true}).click({timeout:25000});
      await expect(button('Enter passenger station')).toBeVisible({ timeout: 25_000 });
      console.log(`::notice title=Railway timing::${touch ? 'Portrait' : 'Desktop'} manual ${manualMs} ms including scripted exploration and reloads; express ${Date.now() - expressStarted} ms including regional load`);
      expect((await saved()).railArrival).toBe(railHead);
      expect((await saved()).travelled).toBe(reverse.travelled + (touch ? 24 : 48) * hour);
    });
  });
}


test('recovers a damaged public run only at its verified origin', async ({ page }) => {
  const seed = 'rail-public-recovery';
  const origin = { id: railHead, map: 'field_map_aravali', poi: 'poi_rail_head' };
  const travelled = 12 * hour;
  await seedJourney(page, seed, { fieldMapId: origin.map, diaryEvents: [completion], characterId: 'mithra',
    travelled, satchel: { item_water_skin: 1 }, railJourney: {
      serviceId: 'rail_service_aravali_meru', serviceVersion: 1, runId: 'old-run', departure: 0,
      direction: 'outbound', checkpoint: 1, origin, lastStop: { ...origin, id: plateau }, manifest: []
    }
  });
  await page.goto(aravali(seed));
  await page.getByRole('button', { name: 'Recover to station' }).click();
  await expect(page.getByRole('button', { name: 'Enter passenger station' })).toBeVisible({ timeout: 25_000 });
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), journeyStorageKey(seed));
  expect(saved).toMatchObject({ travelled, railArrival: railHead, fieldMapId: origin.map, characterId: 'mithra',
    satchel: { item_water_skin: 1 } });
  expect(saved.railJourney).toBeUndefined();
});

test('keeps the Soma expedition at a verified railway landing across reload and return', async ({ page }) => {
  const seed = 'rail-soma-handoff';
  const aravaliMap = 'field_map_aravali';
  const meruMap = 'field_map_meru_foothills';
  const origin = { id: railHead, map: aravaliMap, poi: 'poi_rail_head' };
  const party = { duties: { varuna: 'leadership', mithra: 'scouting' } as const, recruits: [] };
  const cargo = { item_prepared_food: 2, item_water_skin: 1 };
  const satchel = { material_soma_stalk: 1, item_reed_mat: 1 };
  const flags = ['soma:invitation-accepted', 'soma:specimen-permitted', 'soma:specimen-collected'];
  const progress = { ...journeyFixture().progress, rungs: {
    discovery_meru_western_stalks: 0, discovery_meru_eastern_stalks: 0
  } };
  await seedJourney(page, seed, { characterId: 'guyuk', fieldMapId: aravaliMap, expeditionParty: party,
    satchel, flags, progress, somaFog: { [meruMap]: ['24,28'] },
    activeExpedition: { kind: 'regional', id: 'meru-soma', phase: 'arrived', revision: 5, issued: true, cargo,
      foot: { controller: 'varuna', at: { x: 24, y: 28 },
        companions: [{ id: 'mithra', at: { x: 24, y: 27 }, order: 'hold' }] } },
    railClockOrigin: 0,
    railJourney: { serviceId: 'rail_service_aravali_meru', serviceVersion: 3, runId: seed, direction: 'outbound',
      checkpoint: 0, departure: 0, origin, lastStop: origin, expeditionId: 'meru-soma',
      manifest: ['varuna', 'mithra'].map((id, place) => ({ id, place, role: 'party', coachId: 'meru-coach-a',
        boardAt: railHead, destination: foothills })) }
  });
  const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)!), journeyStorageKey(seed));
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const station = button('Enter passenger station');
  // Capture the landing transaction before the regional scene can recreate the foot checkpoint.
  await page.addInitScript(({ key, foothills }) => {
    const save = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (save?.railArrival === foothills && !sessionStorage.getItem('meru-landing-save')) {
      sessionStorage.setItem('meru-landing-save', JSON.stringify(save));
    }
  }, { key: journeyStorageKey(seed), foothills });
  await page.goto(`?seed=${seed}&door=open&title=skip&events=off&firsts=off`);
  await expect(page.locator('.rail-platform')).toHaveAttribute('data-members', 'varuna,mithra');
  await button('Journey').click();
  await page.getByText('Express travel', { exact: true }).click();
  await button('Skip remaining journey to Meru Foothills Station (two days)').click();
  await expect.poll(() => page.evaluate(() => JSON.parse(sessionStorage.getItem('meru-landing-save') ?? 'null')))
    .toMatchObject({
      fieldMapId: meruMap, railArrival: foothills, travelled: 48 * hour, expeditionParty: party,
      activeExpedition: { phase: 'arrived', cargo, foot: { at: { x: 24, y: 30 } } }, satchel, progress, flags
    });
  await page.reload();
  await expect(station).toBeVisible({ timeout: 25_000 });
  await expect(page.locator('.stage')).toHaveAttribute('data-traveller', 'varuna');
  await expect(button('Party orders')).toBeVisible({ timeout: 25_000 });
  await page.locator('.place').getByRole('button', {name:'Leave', exact:true}).click();
  await step(page, 'ArrowUp');
  await expect(station).toHaveCount(0);
  await step(page, 'ArrowDown');
  // Show the station while Phaser is still waiting for its ground plate.
  let releaseGround!: () => void;
  const groundReady = new Promise<void>(resolve => { releaseGround = resolve; });
  const walkToCoach = button('Coach door');
  // The foreground and animated surroundings load concurrently with the ground plate.
  const isGround = (url: URL) => /\/foothills(?:-[\w-]{8})?\.webp$/.test(url.pathname) && !url.searchParams.has('import');
  await page.route(isGround, async route => { await groundReady; await route.continue(); }, { times: 1 });
  try {
    await Promise.all([page.waitForRequest(request => isGround(new URL(request.url()))), station.click().then(() => button('Walk to platform').click())]);
    await expect(walkToCoach).toBeDisabled();
  } finally {
    releaseGround();
  }
  await walkToCoach.click();
  await button('Wait and board next train to The Rail-Head').click();
  await page.getByRole('button', {name:'Begin journey',exact:true}).click({timeout:25000});
  const reverse = await saved();
  expect(reverse.railJourney).toMatchObject({ direction: 'returning', checkpoint: 0, expeditionId: 'meru-soma' });
  await page.reload();
  await expect(page.locator('.rail-platform')).toHaveAttribute('data-members', 'varuna,mithra');
  await button('Journey').click();
  await page.getByText('Express travel', { exact: true }).click();
  await button('Skip remaining journey to The Rail-Head (two days)').click();
  await page.getByRole('button', {name:'Continue',exact:true}).click({timeout:25000});
  await expect(station).toBeVisible({ timeout: 25_000 });
  expect(await saved()).toMatchObject({ fieldMapId: aravaliMap, railArrival: railHead, travelled: reverse.travelled + 48 * hour,
    expeditionParty: party, activeExpedition: { phase: 'arrived', cargo }, satchel, progress, flags });
});
