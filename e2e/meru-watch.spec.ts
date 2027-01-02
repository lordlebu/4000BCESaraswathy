import { expect, test } from '@playwright/test';
import { openScenario, watchCheckpoint } from './lab';
import { journeyStorageKey } from './journey-fixture';

test.use({viewport:{width:390,height:844},hasTouch:true});
test('friendly watch keeps injury, permission and position through ceasefire and three rounds', { tag: '@battle-smoke' }, async ({page})=>{
  const seed='friendly-watch';
  const { commission, flags } = watchCheckpoint();
  const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),journeyStorageKey(seed));
  const button=(name:string)=>page.getByRole('button',{name,exact:true});
  await openScenario(page, 'watch', 10, true);
  const roster = await page.evaluate(() => {
    type Actor = { key: string; height: number; frame: number };
    return (window as unknown as { __walker: () => { gandharvas: Actor[] } }).__walker().gandharvas;
  });
  expect(roster.map(p => p.key)).toEqual(['meru:sentinel', 'meru:gardener', 'meru:keeper',
    'meru:captain', 'meru:east', 'meru:west']);
  expect(roster.every(p => p.height === 80 && p.frame >= 0 && p.frame < 16)).toBe(true);
  const invite=button('Challenge the watch');
  await invite.tap();
  await expect(page.locator('.meru-painting')).toHaveAttribute('src', /meru-duel/);
  await expect(page.locator('.meru-painting')).toHaveJSProperty('naturalWidth', 704);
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
    if (i === 1) await button('ArrowDown').tap();
    await button('Release').tap();
  }
  await expect(button('Continue walking')).toBeVisible({timeout:10000});
  await expect(page.locator('.meru-painting')).toHaveAttribute('src', /meru-greeting/);
  await expect(page.locator('.meru-painting')).toHaveJSProperty('naturalWidth', 704);
  await button('Continue walking').tap();
  await page.reload();
  await expect(page.locator('.journal h2')).toBeVisible({timeout:25000});
  await expect(invite).toHaveCount(0);
  const saved=await read();
  expect(saved).toMatchObject({commission,flags:expect.arrayContaining(flags),characterId:'varuna'});
  expect(saved.diaryEvents.filter((e:{eventId:string})=>e.eventId==='meru-friendly-watch')).toHaveLength(1);
  expect(saved.satchel).toEqual({});
});
