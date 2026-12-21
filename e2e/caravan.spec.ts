import { expeditionScreenshot } from './expedition-screenshot';
import { test, expect, type Page } from '@playwright/test';
import { seedJourney, journeyStorageKey } from './journey-fixture';

const seed = 'road-company';
const saved = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key)!), journeyStorageKey(seed));
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function depart(page: Page, reverse = false, hour = 6) {
  const start = reverse ? 'field_map_dwarka&at=poi_caravan_camp' : 'field_map_lothal&at=poi_lothal_camp';
  await page.goto('?seed=' + seed + '&map=' + start + '&hour=' + hour + '&door=open&title=skip&events=off&firsts=off');
  await button(page,'Travel from here').click();
  await button(page, 'Load caravan').click();
  await button(page,'Issue starter supplies').click();
  for (const label of ['prepared food','prepared food','water skin','reed mat','spare arrows']) {
    await button(page,'Load ' + label).click();
  }
  await button(page,'Depart').click();
  await button(page, 'Begin journey').click();
  await expect(page.getByTestId('cart-state')).toHaveText('Halted',{timeout:15000});
}

  test.use({ viewport:{width:850,height:640}, video: process.env.PINAKA_RECORD_VIDEO ? 'on' : 'off' });
test.describe('Private caravan', () => {
  test('Lothal to North Dwarka with a roadside overnight stay @slow', async ({page},info) => {
    // Three full roads plus the live camp and a practice visit.
    test.setTimeout(480000);
    const errors: string[] = [];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if (/has no frame|texture .*not found/i.test(m.text())) errors.push(m.text());});
    const atlasLoads: string[] = [];
    page.on('response', response => {
      if (response.request().resourceType() === 'script') return;
      const path = new URL(response.url()).pathname;
      if (response.ok() && /\/caravan-flora(?:-[\w-]+)?\.(?:json|png)$/.test(path)) atlasLoads.push(path);
    });
    await depart(page);
    const camp = page.getByTestId('camp-status');
    await button(page,'Halt at campsite').click();
    await expect(camp).toContainText('Halted at campsite',{timeout:45000});
    await expeditionScreenshot(page, info, 'clearing.png');
    await button(page,'Explore clearing').click();
    await button(page,'Look for wildlife').click();
    await button(page,'Meet a traveller').click();
    await page.getByRole('button',{name:/Fill Varuna/}).click();
    await button(page,'Target practice').click();
    await button(page,'Prepare Shot').click();
    await button(page,'Release').click();
    await expect.poll(async()=> (await saved(page)).activeExpedition.caravan.quivers.varuna).toBe(0);
    await expect(page.locator('.stage')).not.toHaveAttribute('data-archery','true');
    await expeditionScreenshot(page,info,'road-challenge.png');
    await button(page,'Back to journey').click();
    await button(page,'Make camp').click();
    await expect(camp).toContainText('Camp established',{timeout:30000});
    await expeditionScreenshot(page, info, 'day-camp.png');
    await button(page,'Communal meal').click();
    await expect(camp).toContainText('Communal meal completed',{timeout:25000});
    await button(page,'Camp').click();
    await button(page,'Rest until dawn').click();
    await expect(camp).toContainText('Camp established',{timeout:30000});
    await button(page,'Camp').click();
    await button(page,'Pack camp').click();
    await expect(camp).toContainText('Ready to depart',{timeout:30000});
    for (const n of [2,3]) {
      await button(page,'Continue journey').click();
      await expect(page.getByTestId('cart-state')).toHaveText('Travelling');
      await expeditionScreenshot(page, info, 'moving-' + (n-1) + '.png');
      await expect(page.getByTestId('expedition-progress')).toContainText('Segment ' + n,{timeout:90000});
      await expeditionScreenshot(page, info, 'road-'+n+'.png');
      if (n === 2) {
        await button(page,'Halt at campsite').click();
        await expect(camp).toContainText('Halted at campsite',{timeout:45000});
        await button(page,'Explore clearing').click();
        await button(page,'Collect five practice arrows').click();
        await expect(button(page,'Collect five practice arrows')).toBeDisabled();
        await page.keyboard.press('Escape');
      }
    }
    await button(page,'Continue journey').click();
    await expect(page.getByTestId('cart-state')).toHaveText('Travelling');
    await expeditionScreenshot(page, info, 'moving-3.png');
    await button(page,'Enter North Dwarka').click({timeout:90000});
    await expect.poll(async()=> (await saved(page)).fieldMapId,{timeout:30000}).toBe('field_map_dwarka');
    const end = await saved(page);
    expect(end.activeExpedition.phase).toBe('returned');
    expect(end.satchel.item_practice_arrow).toBe(14);
    expect(end.activeExpedition.cargo).toEqual({});
    // Loading the approved atlas once must suffice across both scene restarts.
    for (const ext of ['.json', '.png']) expect(atlasLoads.filter(path => path.endsWith(ext))).toHaveLength(1);
    expect(errors).toEqual([]);
  });
});

test.describe('Caravan in portrait', () => {
  test.use({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  test('North Dwarka departure, camp reload and withdrawal @slow', async ({page}, info) => {
    await depart(page,true,19);
    await button(page,'Halt at campsite').tap();
    const status = page.getByTestId('camp-status');
    await expect(status).toContainText('Halted at campsite',{timeout:45000});
    await button(page,'Make camp').tap();
    await expect(status).toContainText('Camp established',{timeout:30000});
    await expeditionScreenshot(page, info, 'night-camp.png');
    const before = await saved(page);
    await page.reload();
    await button(page,'Resume expedition').tap();
    await expect(status).toContainText('Camp established',{timeout:30000});
    const resumed = await saved(page);
    expect(resumed.travelled).toBe(before.travelled);
    expect(resumed.activeExpedition.caravan).toEqual(before.activeExpedition.caravan);
    await button(page,'Camp').tap();
    await button(page,'Pack camp').tap();
    await expect(status).toContainText('Ready to depart',{timeout:30000});
    await button(page,'Turn back').tap();
    await button(page,'Confirm return').tap();
    await expect.poll(async()=> (await saved(page)).activeExpedition.phase,{timeout:60000}).toBe('returned');
    const home = await saved(page);
    expect(home.fieldMapId).toBe('field_map_dwarka');
    expect(home.satchel.item_practice_arrow).toBe(10);
    expect(home.travelled).toBeGreaterThan(before.travelled);
  });
});

test('Four travellers reach Lothal without ammunition and can depart again @slow', async ({ page }, info) => {
  test.setTimeout(480000);
  const expeditionParty = {
    duties: { varuna: 'leadership', mithra: 'scouting' },
    recruits: [{ id: 'field_map_twins:archery-trainee-1', duty: 'archery' },
      { id: 'field_map_twins:archery-trainee-2', duty: 'supplies' }]
  } as const;
  await seedJourney(page, seed, { fieldMapId: 'field_map_dwarka', expeditionParty });
  // The 13.5-hour crossing reaches Kunch at the camp at dawn.
  await page.goto('?seed=' + seed + '&map=field_map_dwarka&at=poi_caravan_camp&hour=17&door=open&title=skip&events=off&firsts=off');
  await button(page, 'Travel from here').click();
  await button(page, 'Load caravan').click();
  await button(page, 'Issue starter supplies').click();
  const original = await saved(page);
  async function loadCart() {
    for (const label of [...Array(4).fill('prepared food'), 'water skin', 'reed mat'])
      await button(page, 'Load ' + label).click();
    await button(page, 'Depart').click();
    await button(page, 'Begin journey').click();
    await expect(page.getByTestId('cart-state')).toHaveText('Halted', { timeout: 15000 });
    expect((await saved(page)).activeExpedition.cargo).toEqual({
      item_prepared_food: 4, item_water_skin: 1, item_reed_mat: 1
    });
  }
  await loadCart();
  await button(page, 'Party and orders').click();
  const members = page.getByRole('list', { name: 'Travelling party' }).getByRole('listitem');
  await expect(members).toHaveCount(4);
  const controller = page.getByLabel('Travel controller');
  for (const id of ['varuna', 'mithra']) {
    await controller.selectOption(id);
    await expect(members.filter({ hasText: new RegExp(id, 'i') })).toContainText('In control');
  }
  await page.getByLabel('Travel order recipient').selectOption('all');
  for (const order of ['hold', 'withdraw', 'regroup', 'follow']) {
    await page.getByLabel('Travel order', { exact: true }).selectOption(order);
    await expect(members.filter({ hasText: order === 'regroup' ? 'Waiting' : order })).toHaveCount(3);
  }
  await controller.selectOption('');
  await page.keyboard.press('Escape');
  for (const n of [2, 3]) {
    await button(page, 'Continue journey').click();
    await expect(page.getByTestId('expedition-progress')).toContainText('Segment ' + n, { timeout: 90000 });
    await expeditionScreenshot(page, info, 'party-' + n + '.png');
  }
  await button(page, 'Continue journey').click();
  const arrive = button(page, 'Enter Lothal');
  await expect(arrive).toBeVisible({timeout: 90000});
  const edge = await saved(page);
  expect(edge.activeExpedition.phase).toBe('arrived');
  async function resumeAtEdge() {
    await page.reload();
    await button(page, 'Resume expedition').click();
    await expect(arrive).toBeVisible({timeout: 15000});
    const resumed = await saved(page);
    for (const key of ['expeditionParty','activeExpedition','satchel','travelled','diaryEvents','fieldMapId'])
      expect(resumed[key]).toEqual(edge[key]);
  }
  // Hold only the next scene frame so the reload always lands inside the
  // transaction. No storage writes or simulated arrival acknowledgements.
  await page.addInitScript(() => {
    const frame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => frame(time => {
      if (!document.documentElement.hasAttribute('data-suspend-frame')) callback(time);
    });
  });
  await resumeAtEdge();
  const target = await arrive.evaluate(element => {
    document.documentElement.setAttribute('data-suspend-frame','');
    (element as HTMLButtonElement).click();
    return new URL(location.href).searchParams.get('map');
  });
  expect(target).toBe('field_map_lothal');
  await resumeAtEdge();
  await arrive.click();
  await expect.poll(async () => (await saved(page)).fieldMapId).toBe('field_map_lothal');
  const landed = await saved(page);
  expect(landed.expeditionParty).toEqual(expeditionParty);
  expect(landed.travelled).toBe(edge.travelled);
  expect(landed.satchel).toEqual(original.satchel);
  expect(landed.activeExpedition).toMatchObject({ phase:'returned', cargo:{} });
  expect(landed.diaryEvents).toEqual([...edge.diaryEvents, expect.objectContaining({
    choiceId:'arrived', fieldMapId:'field_map_lothal', poiId:'poi_lothal_camp'
  })]);
  await page.reload();
  await expect(page.locator('.place h2')).toHaveText('The Camp in the Kilns', { timeout: 20000 });
  await expect(page.getByRole('dialog', {name:'Arrival', exact:true})).toContainText('Camp in the Kilns');
  await button(page,'Continue').click();
  await button(page,'Travel from here').waitFor();
  await expect(page.locator('.place h2')).toHaveText('The Camp in the Kilns');
  const restored = await saved(page);
  for (const key of ['expeditionParty','activeExpedition','satchel','travelled','diaryEvents','fieldMapId'])
    expect(restored[key]).toEqual(landed[key]);
  await button(page,'Travel from here').click();
  await expect(button(page,'Load caravan')).toBeVisible();
  if (await button(page,'Wait for Kunch').isVisible()) {
    await button(page,'Wait for Kunch').click();
    await page.getByRole('dialog',{name:/Waiting at/}).getByRole('button',{name:'Wait for Kunch'}).click();
    await button(page,'Speak with Kunch').click();
    await page.getByRole('dialog',{name:'Conversation'}).getByRole('button',{name:/Travel .*Ox cart/}).click({timeout:25000});
    await page.getByLabel('Private Gorur Gari').check();
    expect((await saved(page)).passage).toBeUndefined();
    expect((await saved(page)).satchel).toEqual(restored.satchel);
  }
  await button(page, 'Load caravan').click();
  await expect(button(page,'Issue starter supplies')).toHaveCount(0);
  await loadCart();
  const next = (await saved(page)).activeExpedition;
  expect(next.origin).toBe('poi_lothal_camp');
  expect(next.caravan.seed).not.toBe(edge.activeExpedition.caravan.seed);
  expect(next.caravan).toMatchObject({ segment:0, visited:[], quivers:{} });
});

test('Kunch can send a fed company out again after packing and turning back @slow',async({page},info)=>{
  // Two signed legs, camp routines, a reload and the next departure.
  test.setTimeout(360000);
  const seed='second-trip';
  const read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!),journeyStorageKey(seed));
  const b=(name:string)=>button(page,name);
  await seedJourney(page,seed,{fieldMapId:'field_map_lothal',satchel:{material_delta_rice:2}});
  await page.goto('?seed='+seed+'&at=poi_lothal_camp&hour=6&events=off&firsts=off&door=open&title=skip');
  await b('Travel from here').click();
  await page.getByRole('combobox',{name:'Destination'}).selectOption('field_map_narmada');
  await b('Load caravan').click();
  await b('Issue starter supplies').click();
  await b('Load provisions').click();
  await b('Depart').click();
  await b('Begin journey').click();
  await b('Halt at campsite').click();
  const camp=page.getByTestId('camp-status');
  await expect(camp).toContainText('Halted at campsite',{timeout:90000});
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
  expect(next.satchel.item_practice_arrow).toBe(10);
});
