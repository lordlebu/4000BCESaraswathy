import {repeatJourney} from './repeat-journey';
import { expectCoastLife } from './coast-life';
import { expect, test } from '@playwright/test';
import { examineFirst } from './context-event';
import { journeyFixture } from './journey-fixture';
import { JOURNEY_VERSION, journeyStorageKey } from '../src/storageKeys';

const isolated = process.env.PLAYWRIGHT_COAST === '1';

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
      { timeout: 60000 }).toEqual({ key: 'coast-review', fog: 1, atlas: true, settled: true, sown: false, width, height });
    await ready();
    await expectCoastLife(page, map === 'field_map_dwarka');
    const textures = () => page.evaluate(() => {
      const { coastMetrics } = (window as unknown as {
        __walker: () => { coastMetrics: { textures: { bytes: number }[] } }
      }).__walker();
      return coastMetrics.textures.map(t => t.bytes);
    });
    const original = await textures();
    expect(original).toEqual([width * height * 32 ** 2 * 4, width * height * 8 ** 2 * 4, 512 * 384 * 4]);
    const baked = () => page.evaluate(k => localStorage.getItem(k),
      'salt-review-v' + JOURNEY_VERSION + ':world:' + seed + ':' + map);
    const snapshot = await baked();
    expect(snapshot).toBeTruthy();
    await info.attach(map, { body: await page.screenshot(), contentType: 'image/png' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await ready();
    await expectCoastLife(page, map === 'field_map_dwarka');
    expect(await textures()).toEqual(original);
    expect(await baked()).toEqual(snapshot);
    expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe('ordinary journey sentinel');
  });
}

test('completing red rice plants the Eastern Field in play and on re-entry', async ({ page }) => {
  const seed = 'coast-restoration';
  const key = isolated ? 'salt-review-v' + JOURNEY_VERSION + ':journey:' + seed : journeyStorageKey(seed);
  const save = journeyFixture();
  save.progress.rungs = { discovery_dockyard_reef: 3, discovery_poisoned_ground: 4, discovery_red_rice_survival: 5 };
  await page.addInitScript(({ key, save }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
  }, { key, save });
  await page.goto('?door=open&title=skip&firsts=off&chatter=off&hour=12&seed=' + seed +
    (isolated ? '&coastReview=on' : '') + '&map=field_map_lothal&at=poi_silted_granary', { waitUntil: 'domcontentloaded' });
  const sown = () => page.evaluate(() => {
    const w = (window as unknown as {
      __walker?: () => { coast?: { sown: boolean }; coastMetrics?: { sluice: number } }
    }).__walker?.();
    return [w?.coast?.sown, w?.coastMetrics?.sluice];
  });
  await expect(page.locator('.place')).toBeVisible({ timeout: 60000 });
  await expect.poll(sown).toEqual([false, 21]);
  await examineFirst(page);
  await expect.poll(sown).toEqual([true, 22]);
  await expect.poll(() => page.evaluate(k =>
    JSON.parse(localStorage.getItem(k)!).progress.rungs.discovery_red_rice_survival, key)).toBe(6);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect.poll(sown, { timeout: 60000 }).toEqual([true, 22]);
});

// The approved seed has a three-span delta bridge and a two-span channel bridge.
for (const [region, west, y, east] of [['lothal', 35, 21, 39], ['dwarka', 36, 31, 39]] as const) {
  test('coastal review crosses the ' + region + ' bridge on foot', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (/has no frame|Texture.*not found/i.test(message.text())) errors.push(message.text());
    });
    await page.goto((isolated ? '?coastReview=on&' : '?') + 'seed=jambhudweepa-evening&door=open&title=skip&firsts=off&events=off' +
      '&chatter=off&hour=12&map=field_map_' + region + '&at=' + west + ',' + y,
      { waitUntil: 'domcontentloaded' });
    const walker = () => page.evaluate(() =>
      (window as unknown as { __walker?: () => unknown }).__walker?.());
    await expect.poll(walker, { timeout: 60000 }).toMatchObject({
      x: west, y, moving: false, coast: { atlas: true, fog: 1, settled: true }
    });
    for (let x = west + 1; x <= east; x++) {
      await page.keyboard.press('ArrowRight');
      await expect.poll(walker, { timeout: 15000 }).toMatchObject({
        x, y, moving: false, afloat: false,
        ...(x < east && { biome: 'river', wade: { kind: 'dry' } })
      });
      if (x === west + 1) await info.attach(region + '-bridge', {
        body: await page.screenshot(), contentType: 'image/png'
      });
    }
    expect(errors).toEqual([]);
  });
}

// Run the same controls against the normal release and the isolated storage build.
const production = process.env.PLAYWRIGHT_PRODUCTION_ART === '1';
const tag = production ? ' @production-art' : '';
if (isolated || production) test('plateau warning, retreat, arrow preparation and field credit survive reload'+tag,async({page})=>{
  const seed='second-trip';
  const key=isolated?'salt-review-v'+JOURNEY_VERSION+':journey:'+seed:journeyStorageKey(seed);
  const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),key);
  const button=(name:string)=>page.getByRole('button',{name,exact:true});
  const encounter=page.getByRole('region',{name:'Bow encounter'});
  const approach=page.getByRole('button',{name:/Frilled Shringasaurus holding ground/});
  const start=(isolated?'?coastReview=on&':'?')+'door=open&title=skip&events=off&firsts=off&chatter=off&hour=12&seed='+seed;
  await page.addInitScript(({key,data})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,data);
  },{key,data:JSON.stringify(journeyFixture({fieldMapId:'field_map_narmada',satchel:{material_windfall_wood:1,item_prepared_food:1}}))});
  await page.goto(start+'&map=field_map_narmada&at=6,4',{waitUntil:'domcontentloaded'});
  await approach.click();
  await expect(encounter).toContainText('No arrows remaining');
  await expect(button('Prepare Shot')).toBeDisabled();
  await button('Retreat').click();
  await page.getByRole('button',{name:/^Workshop/}).click();
  await page.getByRole('button',{name:/Make arrows/}).click();
  await page.getByRole('dialog',{name:'Workshop'}).getByRole('button',{name:'Close',exact:true}).click();
  await approach.click();
  await button('Prepare Shot').click();
  await expect(encounter).toContainText('Bow drawn');
  await expect(encounter).toContainText('Driven back',{timeout:25000});
  await button('Back to journey').click();
  await expect.poll(async()=>(await read()).flags).toContain('bow-injury');
  expect((await read()).satchel.item_practice_arrow).toBe(5);
  await button('Recover with medicine or food').click();
  await expect.poll(async()=>(await read()).satchel).toEqual({item_practice_arrow:5});
  expect((await read()).flags ?? []).not.toContain('bow-injury');
  await approach.click();
  await button('Prepare Shot').click();
  await button('Release').click();
  await expect(encounter).toContainText('Driven off');
  await button('Back to journey').click();
  await expect.poll(async()=>(await read()).collection['frilled-shringasaurus']).toMatchObject({kind:'creature'});
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(approach).toBeVisible({timeout:25000});
  expect((await read()).satchel).toEqual({item_practice_arrow:4});

});

if(isolated || production)test('gather, take the plateau road, drive off, camp, return and depart again @slow'+tag,async({page},info)=>{
  test.setTimeout(360000);
  await repeatJourney(page,info,true);
});
