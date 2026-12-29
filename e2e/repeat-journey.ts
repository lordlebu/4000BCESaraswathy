import {expect,type Page,type TestInfo} from '@playwright/test';
import {journeyFixture,journeyStorageKey} from './journey-fixture';
import {JOURNEY_VERSION} from '../src/storageKeys';
import {expeditionScreenshot} from './expedition-screenshot';

// Keep the original first-segment reversal. The integrated run goes one
// segment farther to reach the only plateau stop on the signed road.
export async function repeatJourney(page:Page,info:TestInfo,plateau:boolean){
  const isolated=plateau && process.env.PLAYWRIGHT_COAST==='1';
  const seed='second-trip';
  const key=isolated?'salt-review-v'+JOURNEY_VERSION+':journey:'+seed:journeyStorageKey(seed);
  const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),key);
  const b=(name:string)=>page.getByRole("button",{name,exact:true});
  const data=journeyFixture({fieldMapId:'field_map_lothal',satchel:{material_delta_rice:2}});
  await page.addInitScript(({key,data})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(data));
  },{key,data});
  await page.goto((isolated?'?coastReview=on&':'?')+'seed='+seed+'&at=poi_lothal_camp&hour=6&events=off&firsts=off&door=open&title=skip');
  if(plateau){
    await b('Cut and gather').click();
    await page.locator('.activity-choice.primary').click();
    await page.locator('.activity-choice',{hasText:'Put it in the satchel'}).click();
    await expect.poll(async()=>Object.keys((await read()).satchel).length).toBeGreaterThan(1);
  }
  await b('Travel from here').click();
  await page.getByRole('combobox',{name:'Destination'}).selectOption('field_map_narmada');
  await b('Load caravan').click();
  await b('Issue starter supplies').click();
  if(plateau)await b('Load spare arrows').click();
  await b('Load provisions').click();
  await b('Depart').click();
  await b('Begin journey').click();
  if(plateau){
    await b('Continue journey').click();
    await expect(page.getByTestId('expedition-progress')).toContainText('Segment 2',{timeout:90000});
  }
  await b('Halt at campsite').click();
  const camp=page.getByTestId('camp-status');
  await expect(camp).toContainText('Halted at campsite',{timeout:90000});
  if(plateau){
    const stop=await read();
    await b('Explore clearing').click();
    await b('Observe Frilled Shringasaurus from a distance').click();
    await expect.poll(async () => (await read()).collection['frilled-shringasaurus']).toMatchObject({kind:'creature'});
    expect((await read()).activeExpedition).toEqual(stop.activeExpedition);
    await page.getByRole('button',{name:/Fill Varuna/}).click();
    const approach=page.getByRole('button',{name:/Frilled Shringasaurus holding ground/});
    await approach.click();
    await b('Aim and shoot').click();
    await expect(page.locator('.bow-challenge')).toContainText('Driven off');
    await b('Back to journey').click();
    await b('Explore clearing').click();
    await approach.click();
    await expect(page.locator('.bow-challenge')).toContainText('No arrows remaining');
    await expeditionScreenshot(page,info,'empty-quiver.png');
    await b('Retreat').click();
    await expect(page.getByTestId('cart-state')).toHaveText('Halted');
    const after=await read();
    expect(after.activeExpedition).toMatchObject({checkpoint:stop.activeExpedition.checkpoint,
      route:stop.activeExpedition.route,caravan:{segment:1,quivers:{varuna:0}}});
    expect(after.collection['frilled-shringasaurus']).toMatchObject({kind:'creature'});
  }
  await b('Make camp').click();
  await expect(camp).toContainText('Camp established',{timeout:30000});
  await b('Communal meal').click();
  await expect(camp).toContainText('Communal meal completed',{timeout:25000});
  await b('Camp').click();
  await b('Pack camp').click();
  await expect(camp).toContainText('Ready to depart',{timeout:30000});
  const before=await read();
  expect(before.activeExpedition.cargo.item_prepared_food).toBeUndefined();
  await b('Turn back').click();
  await b('Stay here').click();
  await page.reload();
  await b('Resume expedition').click();
  await expect(camp).toContainText('Ready to depart',{timeout:30000});
  expect((await read()).activeExpedition.caravan).toEqual(before.activeExpedition.caravan);
  await b('Turn back').click();
  await b('Confirm return').click();
  if(plateau){
    await expect(page.getByTestId('expedition-progress')).toContainText('Segment 1',{timeout:90000});
    await b('Continue journey').click();
  }
  await b('Continue').click({timeout:90000});
  await page.getByRole('button',{name:/^Workshop/}).click();
  const cook=page.getByRole('button',{name:/Prepare food/});
  await cook.click();
  await cook.click();
  await page.getByRole('dialog',{name:'Workshop'}).getByRole('button',{name:'Close',exact:true}).click();
  await b('Travel from here').click();
  await expect(page.locator('.journey-inquiry')).toContainText('Kunch');
  await page.getByRole('combobox',{name:'Destination'}).selectOption('field_map_dwarka');
  await b('Load caravan').click();
  await expect(b('Load provisions')).toBeVisible({timeout:30000});
  await expect(b('Issue starter supplies')).toHaveCount(0);
  await b('Load provisions').click();
  await expect.poll(async()=>(await read()).activeExpedition.cargo).toEqual({
    item_prepared_food:2,item_water_skin:1,item_reed_mat:1
  });
  if(await b('Wait for Kunch').isVisible()){
    await b('Wait for Kunch').click();
    await page.getByRole('dialog',{name:/Waiting at/}).getByRole('button',{name:'Wait for Kunch'}).click();
    await b('Speak with Kunch').click();
    await page.getByRole('dialog',{name:'Conversation'}).getByRole('button',{name:/Travel .*Dwarka/}).click();
    await b('Load caravan').click();
  }
  await expeditionScreenshot(page,info,'replenished.png');
  await b('Depart').click();
  await b('Begin journey').click();
  await expect(page.getByTestId('cart-state')).toHaveText('Halted',{timeout:30000});
  const next=await read();
  expect(next.activeExpedition.destination).toBe('poi_caravan_camp');
  expect(next.satchel.material_delta_rice).toBeUndefined();
  expect(next.satchel.item_practice_arrow).toBe(plateau?9:10);
}
