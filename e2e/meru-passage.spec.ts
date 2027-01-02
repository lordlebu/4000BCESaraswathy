import { expect, test } from '@playwright/test';
import { base } from './meru-fixture';
import { seedJourney, journeyStorageKey } from './journey-fixture';
import { step } from './walk';

test('accept in camp, walk both ways and file one withdrawal', async ({page}, info) => {
  const seed = 'woodland-walk';
  await seedJourney(page, seed, { ...base, characterId: 'varuna', flags: ['soma:fieldwork-returned'],
    railArrival: 'station_meru_foothills', railWalkAt: { x: 24, y: 28 } });
  const read = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)!), journeyStorageKey(seed));
  const button = (name:string) => page.getByRole('button',{name,exact:true});
  await page.goto('/?seed='+seed+'&hour=10&door=open&title=skip&firsts=off&events=off');
  await expect(page.locator('.place h2')).toContainText('Base Camp',{timeout:25000});
  await button('Accept University commission').click();
  await expect(button('Accept and stay at Base Camp')).toBeVisible();
  await expect(page.locator('.meru-painting')).toHaveAttribute('src', /meru-entrance/);
  await expect(page.locator('.meru-painting')).toHaveJSProperty('naturalWidth', 704);
  await button('Accept and stay at Base Camp').click();
  expect(await read()).toMatchObject({fieldMapId:base.fieldMapId,railWalkAt:{x:24,y:28},commission:{foothills:'accepted'}});
  await page.reload();
  await expect(page.locator('.place h2')).toContainText('Base Camp',{timeout:25000});
  await expect(button('Enter upper woodland')).toHaveCount(0);
  await button('Leave').click();
  await step(page,'ArrowUp');
  await step(page,'ArrowUp');
  if (process.env.BATTLE_CAPTURE === '1') await page.screenshot({path:info.outputPath('passage.png')});
  await expect(button('Enter upper woodland')).toBeVisible();
  await button('Enter upper woodland').click();
  await expect(page.locator('.place h2')).toContainText('Woodland Passage',{timeout:25000});
  await expect.poll(() => page.evaluate(() =>
    (window as Window & { __walker?: () => { meruFrames?: string[] } }).__walker?.().meruFrames
  )).toEqual(expect.arrayContaining(['lotus', 'bracts', 'pine-top', 'canvas-base']));
  await button('Woodland passage').click();
  await button('Withdraw through the woodland passage').click();
  await expect.poll(async()=>(await read()).commission?.foothills).toBe('descended');
  await page.reload();
  await expect(page.locator('.journal h2')).toBeVisible({timeout:25000});
  await expect(button('File the field book')).toHaveCount(0);
  await step(page,'ArrowDown');
  await step(page,'ArrowDown');
  await expect(button('File the field book')).toBeVisible();
  await button('File the field book').click();
  await expect(page.locator('.meru-painting')).toHaveAttribute('src', /meru-report/);
  await expect(page.locator('.meru-painting')).toHaveJSProperty('naturalWidth', 704);
  const reports = async () => (await read()).diaryEvents.filter((e:{eventId:string}) => e.eventId==='meru-second-commission');
  expect(await reports()).toMatchObject([{choiceId:'withdrawal'}]);
  await page.reload();
  await expect(page.locator('.place h2')).toContainText('Base Camp',{timeout:25000});
  await expect(button('File the field book')).toHaveCount(0);
  expect(await reports()).toHaveLength(1);
});
