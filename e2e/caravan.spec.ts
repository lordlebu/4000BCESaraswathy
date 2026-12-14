import { test, expect, type Page } from '@playwright/test';
import { journeyStorageKey } from './journey-fixture';

const seed = 'road-company';
const saved = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key)!), journeyStorageKey(seed));
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function depart(page: Page, reverse = false) {
  const start = reverse ? 'field_map_dwarka&at=poi_caravan_camp' : 'field_map_lothal&at=poi_lothal_camp';
  await page.goto('?seed=' + seed + '&map=' + start + '&hour=12&door=open&title=skip&events=off&firsts=off');
  await button(page,'Prepare caravan').click();
  await button(page,'Issue starter supplies').click();
  for (const label of ['prepared food','prepared food','water skin','reed mat','spare arrows']) {
    await button(page,'Load ' + label).click();
  }
  await button(page,'Depart').click();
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
    await depart(page);
    const camp = page.getByTestId('camp-status');
    await button(page,'Halt at campsite').click();
    await expect(camp).toContainText('Halted at campsite',{timeout:45000});
    await page.screenshot({path:info.outputPath('clearing.png')});
    await button(page,'Explore clearing').click();
    await button(page,'Look for wildlife').click();
    await button(page,'Meet a traveller').click();
    await page.getByRole('button',{name:/Fill Varuna/}).click();
    await button(page,'Target practice').click();
    await button(page,'Prepare Shot').click();
    await button(page,'Release').click();
    await expect.poll(async()=> (await saved(page)).activeExpedition.caravan.quivers.varuna).toBe(0);
    await button(page,'Exit Archery Ground').click();
    await button(page,'Make camp').click();
    await expect(camp).toContainText('Camp established',{timeout:30000});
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
      await expect(page.getByTestId('expedition-progress')).toContainText('Segment ' + n,{timeout:90000});
      await page.screenshot({path:info.outputPath('road-'+n+'.png')});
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
    await button(page,'Arrive').click({timeout:90000});
    await expect.poll(async()=> (await saved(page)).fieldMapId,{timeout:30000}).toBe('field_map_dwarka');
    const end = await saved(page);
    expect(end.activeExpedition.phase).toBe('returned');
    expect(end.satchel.item_practice_arrow).toBe(14);
    expect(end.activeExpedition.cargo).toEqual({});
    expect(errors).toEqual([]);
  });
});

test.describe('Caravan in portrait', () => {
  test.use({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  test('North Dwarka departure, camp reload and withdrawal @slow', async ({page}) => {
    await depart(page,true);
    await button(page,'Halt at campsite').tap();
    const status = page.getByTestId('camp-status');
    await expect(status).toContainText('Halted at campsite',{timeout:45000});
    await button(page,'Make camp').tap();
    await expect(status).toContainText('Camp established',{timeout:30000});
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
    await button(page,'Return').tap();
    await expect.poll(async()=> (await saved(page)).activeExpedition.phase,{timeout:60000}).toBe('returned');
    const home = await saved(page);
    expect(home.fieldMapId).toBe('field_map_dwarka');
    expect(home.satchel.item_practice_arrow).toBe(10);
    expect(home.travelled).toBeGreaterThan(before.travelled);
  });
});
