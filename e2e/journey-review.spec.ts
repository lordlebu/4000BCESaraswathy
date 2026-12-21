import { expectCoastLife } from './coast-life';
import { test, expect } from '@playwright/test';
import { expeditionScreenshot } from './expedition-screenshot';
import { JOURNEY_VERSION } from '../src/storageKeys';
import { journeyStorageKey } from './journey-fixture';

const trips = [
  ['dwarka','caravan_camp','Jarro','Lothal','lothal','lothal_camp',3],
  ['lothal','lothal_camp','Kunch','Narmada','narmada','high_camp',2],
  ['aravali','rail_head','Hesh','Narmada','narmada','high_camp',2],
  ['aravali','rail_head','Hesh','Harappa','twins','harappa_station',2],
  ['lothal','lothal_camp','Thrali','Aravali','aravali','rail_head',0],
  ['lothal','lothal_camp','Thrali','Harappa','twins','twin_landing',0]
] as const;
for (const [from,site,keeper,label,to,landing,segments] of trips) test.describe(from+' to '+to, () => {
  test.use(segments ? { viewport:{ width:1024, height:720 } } : { hasTouch:true, viewport:{ width:390,height:844 } });
  test('keeper and Travel agree through settlement', { tag:'@production-art' }, async ({ page }, info) => {
    test.setTimeout(360000);
    const seed = 'review-'+from;
    const coastal = process.env.PLAYWRIGHT_COAST === '1';
    const key = coastal ? 'salt-review-v' + JOURNEY_VERSION + ':journey:' + seed : journeyStorageKey(seed);
    const checkRegion = async (x: number, y: number, width: number) => {
      await expect.poll(() => page.evaluate(() =>
        (window as unknown as { __walker?: () => unknown }).__walker?.()), { timeout: 25000 })
        .toMatchObject({ x, y, coast: { width, height: 48, atlas: true, fog: 1, settled: true } });
      await expectCoastLife(page, width === 48);
    };
    const read = () => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}'), key);
    const button = (name:string) => page.getByRole('button',{ name,exact:true });
    const route = page.getByRole('button',{name:new RegExp('Travel .*'+label+'.*'+(segments?'Elephantbird cart':'Coastal dhow'))});
    const shot = (name:string) => expeditionScreenshot(page,info,from+'-'+to+'-'+name+'.png');
    const loaded = new Set<string>();
    page.on('response', r => { if (r.ok()) loaded.add(new URL(r.url()).pathname); });
    await page.goto((coastal ? '?coastReview=on&seed=' : '?seed=')+seed+'&map=field_map_'+from+'&at=poi_'+site+'&hour=6&door=open&title=skip&events=off&firsts=off');
    if (from === 'dwarka') await checkRegion(10, 28, 48);
    await button('Where to go').click({timeout:25000});
    await expect(route).toBeEnabled({timeout:25000});
    await route.click();
    const prep = page.getByRole('dialog',{name:'Prepare journey'});
    await expect(prep).toContainText(keeper);
    const offer = await prep.innerText();
    await button('Back').click();
    await page.locator('.place .who').filter({hasText:keeper}).click({timeout:25000});
    await expect(page.getByRole('dialog',{name:'Conversation'})).toBeVisible();
    await shot('conversation');
    await route.click();
    await expect(prep).toBeVisible();
    expect(await prep.innerText()).toBe(offer);
    expect((await read()).passage).toBeUndefined();
    await prep.locator('summary').click();
    await shot('party');
    if (segments) {
      await button('Load caravan').click();
      await button('Issue starter supplies').click();
      await expect(button('Depart')).toBeDisabled();
      for (const item of ['prepared food','prepared food','water skin','reed mat']) await button('Load '+item).click();
      await shot('provisions');
      await button('Depart').click();
    } else await button('Confirm departure').click();
    await expect(button('Begin journey')).toBeVisible({ timeout:25000 });
    const trip = (await read()).passage;
    expect(trip).toMatchObject({ phase:'departure', origin:'poi_'+site, landing:'poi_'+landing });
    await shot('departure');
    await button('Begin journey').click();
    if (segments) {
      await expect(page.getByTestId('cart-state')).toHaveText('Halted',{timeout:25000});
      expect([...loaded].some(url => /elephantbird-cart.*\.png$/.test(url))).toBe(true);
      for(let n=1;n<=segments;n++) {
        // A slow renderer can take longer to cover the whole segment. Require persisted
        // progress throughout the crossing, then keep the same segment and arrival checks.
        if (n > 1) {
          let checkpoint = -1;
          while (true) {
            const next = async () => (await read()).activeExpedition;
            await expect.poll(async () => {
              const draft = await next();
              return draft?.caravan.segment >= n - 1 || draft?.checkpoint > checkpoint;
            }, { timeout: 25000, message: 'Expected a saved road checkpoint or the next segment' }).toBe(true);
            const draft = await next();
            if (draft.caravan.segment >= n - 1) break;
            checkpoint = draft.checkpoint;
          }
        }
        await expect(page.getByTestId('expedition-progress')).toContainText('Segment '+n);
        expect((await read()).passage).toMatchObject({id:trip.id, phase:'active'});
        await shot('segment-'+n);
        await button('Continue journey').click();
      }
      await button('Enter '+({lothal:'Lothal',narmada:'The Narmada Plateau',twins:'Harappa and Mohenjodaro'} as Record<string,string>)[to]).click({timeout:90000});
    } else {
      await expect(button('Step down')).toBeVisible();
      await shot('dhow');
      await button('Step down').click();
    }
    await expect(page.getByRole('dialog',{name:'Arrival',exact:true})).toBeVisible({timeout:30000});
    await shot('arrival');
    await button('Continue').click();
    await expect(page.locator('.place h2')).toBeVisible({timeout:25000});
    const saved = await read();
    expect(saved.fieldMapId).toBe('field_map_'+to);
    expect(saved.passage).toBeUndefined();
    expect(saved.diaryEvents.filter((e:{choiceId:string}) => e.choiceId==='arrived')).toHaveLength(1);
    if (to === 'lothal') await checkRegion(27, 21, 64);
    await shot('region');
  });
});
