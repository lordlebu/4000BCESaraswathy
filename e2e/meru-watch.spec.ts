import { expect, test } from '@playwright/test';
import { base } from './meru-fixture';
import { journeyFixture, seedJourney, journeyStorageKey } from './journey-fixture';

test.use({viewport:{width:390,height:844},hasTouch:true});
test('friendly watch keeps injury, permission and position through ceasefire and three rounds', async ({page},info)=>{
  const seed='friendly-watch';
  const progress=journeyFixture().progress;
  progress.rungs.discovery_meru_passage=0;
  const log=['dry','rest','lee','compare','pledge'];
  const commission={log,at:{x:20,y:11}};
  const flags=['soma:fieldwork-returned','bow-injury'];
  await seedJourney(page,seed,{...base,characterId:'varuna',flags,commission,progress,fieldMapId:'field_map_meru_ascent'});
  const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),journeyStorageKey(seed));
  const button=(name:string)=>page.getByRole('button',{name,exact:true});
  await page.goto('/?seed='+seed+'&hour=10&door=open&title=skip&firsts=off&events=off');
  const invite=button('Challenge the watch');
  await expect(invite).toBeVisible({timeout:25000});
  await invite.tap();
  await button('Decline').tap();
  await invite.tap();
  await button('Accept friendly duel').tap();
  await expect(button('Prepare shot')).toBeVisible({timeout:10000});
  await button('Prepare shot').tap();
  await button('Ceasefire').tap();
  await expect(invite).toBeVisible();
  await invite.tap();
  await button('Accept friendly duel').tap();
  for(let i=1;i<=3;i++){
    await expect(page.locator('.bow-challenge')).toContainText('Round '+i);
    await button('Prepare shot').tap();
    await expect(button('Release')).toBeEnabled({timeout:10000});
    if(i===1)await page.screenshot({path:info.outputPath('watch.png')});
    await button('ArrowDown').tap();
    await button('Release').tap();
  }
  await expect(button('Continue walking')).toBeVisible({timeout:10000});
  await page.screenshot({path:info.outputPath('greeting.png')});
  await button('Continue walking').tap();
  await page.reload();
  await expect(page.locator('.journal h2')).toBeVisible({timeout:25000});
  await expect(invite).toHaveCount(0);
  const saved=await read();
  expect(saved).toMatchObject({commission,flags:expect.arrayContaining(flags),characterId:'varuna'});
  expect(saved.diaryEvents.filter((e:{eventId:string})=>e.eventId==='meru-friendly-watch')).toHaveLength(1);
  expect(saved.satchel).toEqual({});
});
