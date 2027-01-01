import { journeyFixture, journeyStorageKey } from './journey-fixture';
import { expect, test, type Page } from '@playwright/test';
const DAY_MS = 60 * 60 * 1000;

const seed = 'camps';
const path = `?map=field_map_twins&seed=${seed}&door=open&events=off&firsts=off`;
type Point = { x: number; y: number };
type Camp = {
  from: number; to: number; at: Point; id: string;
  caravan?: { route: Point[]; wagon: string };
  caravanStage: string | null;
  enkiduGuest: boolean;
  wagon?: { count: number; x: number };
  pieces: string[];
};
const campAt = (page: Page, day?: number) => page.evaluate((d) =>
  (window as unknown as { __camp?: (day?: number) => Camp | null }).__camp?.(d) ?? null, day);

async function installCampClock(page: Page) {
  await page.addInitScript(({ key, defaults, dayMs }) => {
    const marker = new URLSearchParams(location.search).get('caravanFixture');
    if (!marker || sessionStorage.getItem('caravanFixture') === marker) return;
    sessionStorage.setItem('caravanFixture', marker);
    localStorage.setItem(key, JSON.stringify({
      ...defaults, travelled: Number(marker.split('-')[0]) * dayMs
    }));
  }, { key: journeyStorageKey(seed), defaults: journeyFixture(), dayMs: DAY_MS });
}

test('a western caravan arrives, pitches the dome and restores its stage after reload', async ({ page }) => {
  await page.goto(path + '&hour=8');
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { __camp?: unknown }).__camp), { timeout: 20_000 }).toBe('function');
  let visit: Camp | null = null;
  for (let day = 1; day < 60 && !visit; day++) {
    const camp = await campAt(page, day);
    if (camp?.caravan && camp.from >= 1) visit = camp;
  }
  expect(visit?.caravan?.route[0]?.x).toBe(0);
  if (!visit?.caravan) throw new Error('The fixture seed must have a western visit');
  const { from, to, at, id } = visit;
  await installCampClock(page);
  const open = async (day: number, hour: number, spot = at) => {
    await page.goto(path + `&hour=${hour}&at=${spot.x},${spot.y}&caravanFixture=${day}-${hour}`);
  };
  const middle = visit.caravan.route[Math.round((visit.caravan.route.length - 1) / 2)]!;
  await open(from, 8, middle);
  await expect.poll(() => campAt(page), { timeout: 20_000 }).toMatchObject({ id, caravanStage: 'travelling', wagon: { count: 1 } });
  const arrival = page.getByRole('dialog', { name: 'A wagon from the west' });
  await expect(arrival).toBeVisible({ timeout: 20000 });
  await expect(arrival.locator('img.activity-scene')).toHaveAttribute('src', /woven-camp-elamite-arrival/);
  await arrival.getByRole('button', { name: 'Greet the caravan' }).click();
  const moving = await campAt(page);
  await page.reload();
  await expect.poll(() => campAt(page), { timeout: 20_000 }).toMatchObject({ id, caravanStage: 'travelling', wagon: { count: 1, x: moving?.wagon?.x } });
  await open(from + 1, 12);
  await expect.poll(() => campAt(page), { timeout: 20_000 }).toMatchObject({
    id, caravanStage: 'established', wagon: { count: 1 }, pieces: expect.arrayContaining(['camp-elamite-dome', 'caravan-canopy'])
  });
  const outward = visit.caravan.route[Math.round((visit.caravan.route.length - 1) * 2 / 3)]!;
  await open(to - 1, 17, outward);
  await expect.poll(() => campAt(page), { timeout: 20_000 }).toMatchObject({ id, caravanStage: 'departure', wagon: { count: 1 } });
  const departure = page.getByRole('dialog', { name: 'The wheels turn west' });
  await expect(departure).toBeVisible({ timeout: 20000 });
  await expect(departure.locator('img.activity-scene')).toHaveAttribute('src', /woven-camp-elamite-departure/);
  await departure.getByRole('button', { name: 'Wave farewell' }).click();
  await open(to - 1, 20);
  await expect.poll(() => campAt(page), { timeout: 20_000 }).toMatchObject({ id, caravanStage: 'aftermath' });
});

type Enkidu = { at: Point | null; visible: boolean; following: boolean };
const enkidu = (page: Page) => page.evaluate(() =>
  (window as unknown as { __walker?: () => { enkidu: Enkidu | null } }).__walker?.().enkidu ?? null);
const readJourney = (page: Page) => page.evaluate((seed) =>
  JSON.parse(localStorage.getItem(`south-of-tethys-v22:journey:${seed}`) ?? '{}'), seed);
const findVisit = (page: Page, withEnkidu: boolean) => page.evaluate((withEnkidu) => {
  const campAt = (window as unknown as { __camp: (day: number) => Camp | null }).__camp;
  for (let day = 5; day < 700; day++) {
    const camp = campAt(day);
    if (camp?.caravan && camp.enkiduGuest === withEnkidu && day === camp.from + 1) return camp;
  }
  return null;
}, withEnkidu);

async function expectPainting(page: Page, key: string) {
  const painting = page.getByRole('dialog').locator('img.activity-scene:visible');
  await expect(painting).toHaveAttribute('src', new RegExp(`${key}[-.]`));
  await expect.poll(() => painting.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(640);
}

test('Enkidu meets the player at an eligible caravan and can rejoin at Southern Landing', { tag: '@production-art' }, async ({ page }) => {
  await page.goto(path + '&hour=12&at=poi_twin_landing');
  const talk = page.getByRole('button', { name: 'Talk to Enkidu' });
  await expect.poll(() => enkidu(page), { timeout: 20_000 }).toMatchObject({ visible: false });
  await expect(talk).toHaveCount(0);
  const camp = await findVisit(page, true);
  if (!camp) throw new Error('The fixture seed must have a caravan carrying Enkidu');
  await installCampClock(page);
  const fixture = path + `&hour=12&caravanFixture=${camp.from + 1}-12`;
  await page.goto(fixture + `&at=${camp.at.x},${camp.at.y}`);
  await expect.poll(() => enkidu(page), { timeout: 20_000 }).toMatchObject({ visible: true, following: false });
  const guest = await enkidu(page);
  if (!guest?.at) throw new Error('Enkidu must stand beside the caravan');
  await page.goto(fixture + `&at=${guest.at.x},${guest.at.y}`);
  await expect(talk).toBeVisible({ timeout: 20_000 });
  await talk.click();
  await expectPainting(page, 'woven-enkidu-meeting');
  await page.getByRole('button', { name: 'Invite Enkidu to travel' }).click();
  await expectPainting(page, 'woven-enkidu-recruitment');
  await page.getByRole('button', { name: 'Go on' }).click();
  await expect.poll(async () => (await readJourney(page)).flags)
    .toEqual(expect.arrayContaining(['met:npc_enkidu', 'recruited:npc_enkidu', 'companion:npc_enkidu']));
  await page.reload();
  await expect.poll(() => enkidu(page), { timeout: 20_000 }).toMatchObject({ visible: true, following: true });

  await page.goto(fixture + '&at=poi_twin_landing');
  await expect(talk).toBeVisible({ timeout: 20_000 });
  await talk.click();
  await page.getByRole('button', { name: 'Part ways for now' }).click();
  await page.getByRole('button', { name: 'Go on' }).click();
  await expect.poll(async () => (await readJourney(page)).flags).not.toContain('companion:npc_enkidu');
  await expect.poll(() => enkidu(page)).toMatchObject({ visible: true, following: false });
  await talk.click();
  await expect(page.getByRole('button', { name: 'Invite Enkidu to travel' })).toBeVisible();
});

test('the first overnight offer can be declined, then records the host visit on acceptance', async ({ page }) => {
  await page.goto(path + '&hour=12');
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { __camp?: unknown }).__camp), { timeout: 20_000 }).toBe('function');
  const camp = await findVisit(page, false);
  if (!camp) throw new Error('The fixture seed must have an Elamite host visit');
  await installCampClock(page);
  const day = camp.from + 1;
  await page.goto(path + `&hour=22&at=${camp.at.x},${camp.at.y}&caravanFixture=${day}-22`);
  const rest = page.getByRole('button', { name: /Make camp for the night/ });
  await expect(rest).toBeEnabled({ timeout: 20_000 });
  await rest.click();
  await expect(page.getByRole('heading', { name: 'Beneath the western shelter' })).toBeVisible();
  await expectPainting(page, 'woven-camp-sleep-elamite');
  await page.getByRole('button', { name: 'Leave for now' }).click();
  expect((await readJourney(page)).travelled).toBe(day * DAY_MS);
  await expect(rest).toBeEnabled();
  await rest.click();
  await page.getByRole('button', { name: 'Stay the night' }).click();
  await page.getByRole('button', { name: 'Go on' }).click();
  await expect.poll(async () => (await readJourney(page)).flags).toContain(`hospitality:${camp.id}`);
  const journey = await readJourney(page);
  expect(journey.travelled).toBeGreaterThan(day * DAY_MS);
  expect(journey.diaryEvents).toEqual(expect.arrayContaining([expect.objectContaining({
    day, subjectId: camp.id, choiceId: 'stay', campResidents: expect.any(Array),
    art: { collection: 'events', key: 'woven-camp-sleep-elamite', take: 0 }
  })]));
  expect(journey.diaryEvents.find((entry: { subjectId?: string }) => entry.subjectId === camp.id).campResidents).toHaveLength(3);
});

test('the caravan master remembers the meal after a reload', async ({ page }) => {
  await page.goto(path + '&hour=12');
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { __camp?: unknown }).__camp), { timeout: 20_000 }).toBe('function');
  const camp = await findVisit(page, false);
  if (!camp) throw new Error('Expected a western caravan');
  await installCampClock(page);
  const hour = 17.25;
  const day = camp.from + 1;
  const fixture = path + `&hour=${hour}&caravanFixture=${day}-${hour}`;
  await page.goto(fixture + `&at=${camp.at.x},${camp.at.y}`);
  const masterTile = () => page.evaluate((campId) =>
    (window as unknown as { __travellers?: () => { camp: string | null; slot: string | null; tile: Point | null }[] })
      .__travellers?.().find((p) => p.camp === campId && p.slot === 'leader')?.tile ?? null, camp.id);
  await expect.poll(masterTile, { timeout: 20_000 }).not.toBeNull();
  const at = (await masterTile())!;
  const card = page.locator('.activity-card');
  const talk = async (name: string | RegExp = /Talk to .*caravan master/i) => {
    const button = page.getByRole('button', { name });
    await expect(button).toBeEnabled({ timeout: 20_000 });
    await button.click();
  };
  await page.goto(fixture + `&at=${at.x},${at.y}`);
  const welcome = page.getByRole('dialog', { name: 'The western caravan' });
  await talk();
  await expect(welcome).toBeVisible({ timeout: 20_000 });
  await welcome.locator('.activity-choice').first().click();
  await welcome.getByRole('button', { name: 'Go on', exact: true }).click();
  await talk();

  const memory = card.getByRole('button', { name: 'Remember the shared meal' });
  await expect(card.getByRole('button', { name: 'Eat with them' })).toBeVisible();
  await expect(memory).toHaveCount(0);
  const masterName = (await card.locator('h2').textContent())!.split(',')[0]!.trim();
  await card.getByRole('button', { name: 'Eat with them' }).click();
  await card.getByRole('button', { name: 'Go on', exact: true }).click();
  await expect.poll(async () => (await readJourney(page)).diaryEvents?.some(
    (entry: { choiceId: string }) => entry.choiceId === 'eat')).toBe(true);

  await page.reload();
  await talk(`Talk to ${masterName}`);
  await memory.click();
  await expect(card.locator('.event-topic-reply')).toContainText('the bowl we shared');
});

test('field bow drill uses unlimited arrows and stays on the same tile after reload', async ({page},info)=>{
  const seed='bow-walk';
  const {seedJourney,journeyStorageKey}=await import('./journey-fixture');
  await seedJourney(page,seed,{});
  await page.goto('?seed='+seed+'&door=open&title=skip&events=off&firsts=off&hour=12&at=21,10');
  await expect(page.locator(".journal h2")).toContainText("21, 10",{timeout:25000});
  await page.locator('.dock-handle').click();
  const fight=page.getByRole('button',{name:/Face charging target/});
  await fight.click({timeout:25000});
  const dialog=page.getByRole('region',{name:'Bow encounter'});
  await dialog.getByText('Prepare Shot').click();
  await expect(dialog).toContainText('Bow drawn');
  await page.keyboard.press('ArrowDown');
  await expect(dialog).toContainText('Arrows Unlimited');
  await expect(dialog).toContainText('Move or shoot');
  const stopped=async(y:number)=>page.waitForFunction(y=>{
    const w=(window as unknown as {__walker:()=>{y:number;moving:boolean}}).__walker();
    return w.y===y&&!w.moving;
  },y);
  await stopped(11);
  await dialog.getByRole('button',{name:'Move north'}).click();
  await stopped(10);
  await dialog.getByText('Prepare Shot').click();
  await info.attach('field-bow',{body:await page.screenshot(),contentType:'image/png'});
  await dialog.getByRole('button', { name: 'Release', exact: true }).click();
  // Flight advances on capped rendered ticks. Wait for the real outcome control,
  // then assert which outcome occurred. A hit or retreat must still fail.
  await dialog.getByText('Back to journey').waitFor({state:'visible'});
  await expect(dialog).toContainText('Target driven off');
  await dialog.getByText('Back to journey').click();
  await page.reload();
  await page.locator('.dock-handle').click();
  await expect(fight).toBeVisible({timeout:25000});
  expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).satchel.item_practice_arrow,journeyStorageKey(seed))).toBeUndefined();
  await expect(page.locator('.journal h2')).toContainText('21, 10');
  await fight.click();
  await dialog.getByRole('button', { name: 'Retreat', exact: true }).click();
  await expect(dialog).toHaveCount(0);
});
