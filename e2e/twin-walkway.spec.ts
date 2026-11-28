import {test,expect} from '@playwright/test';
const base='?map=field_map_twins&seed=twin-art-review&door=open&title=skip&events=off&firsts=off&chatter=off&survey=on';
test('the approved rail bridge, mixed verges and covered walkway lamps render at night',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(/has no frame|Texture.*not found/i.test(m.text()))errors.push(m.text());});
 await page.goto(base+'&hour=23&at=poi_twin_causeway',{waitUntil:'domcontentloaded',timeout:90000});
 await expect.poll(()=>page.evaluate(()=>(window as any).__walker?.()?.roadLights?.visiblePosts),{timeout:45000}).toBeGreaterThan(0);
 const state=await page.evaluate(()=>(window as any).__walker());
 expect(state.roadLights.lit).toBeGreaterThan(0);expect(state.railBridge).toEqual([{width:448,height:240}]);
 expect(state.twinShrubs.textures).toContain('twins-shrubs');expect(state.twinShrubs.textures).toContain('overdraw');
 await page.keyboard.press('Escape');
 for(let i=0;i<3;i++){if(await page.locator('.dock').getAttribute('data-height')==='peek')break;await page.locator('.dock-handle').click();}
 for(let i=0;i<2;i++)await page.getByRole('button',{name:'Zoom out',exact:true}).click();
 await page.waitForTimeout(600);await page.screenshot({path:info.outputPath('rail-and-road-lamps-night.png')});
 await page.goto(base+'&hour=12&at=poi_twin_causeway',{waitUntil:'domcontentloaded',timeout:90000});
 await expect.poll(()=>page.evaluate(()=>(window as any).__walker?.()?.railBridge?.length),{timeout:45000}).toBe(1);
 await page.keyboard.press('Escape');
 for(let i=0;i<3;i++){if(await page.locator('.dock').getAttribute('data-height')==='peek')break;await page.locator('.dock-handle').click();}
 for(let i=0;i<2;i++)await page.getByRole('button',{name:'Zoom out',exact:true}).click();
 await page.waitForTimeout(600);await page.screenshot({path:info.outputPath('rail-and-road-day.png')});
 expect(errors).toEqual([]);
});

test('a moving otter leaves a bounded ripple trail on water',async({page},info)=>{
 await page.emulateMedia({reducedMotion:'no-preference'});
 // Start while the otter is on the previous water tile. One wetland step advances the
 // journey clock past its next waypoint even when the browser takes longer to boot.
 await page.goto(base+'&hour=16.2&at=34,51',{waitUntil:'domcontentloaded',timeout:90000});
 await expect.poll(()=>page.evaluate(()=>(window as any).__otterWake?.()?.pool),{timeout:45000}).toBe(8);
 await expect.poll(()=>page.evaluate(()=>(window as any).__wanderers?.().find((animal:any)=>animal.id==='river-otter')?.at),
   {timeout:10000}).toEqual({x:32,y:51});
 await page.keyboard.press('ArrowRight');
 await page.waitForFunction(()=>{
   const wake=(window as any).__otterWake?.();
   return wake?.emitted>3&&wake.visible>0;
 },undefined,{timeout:20000});
 await page.keyboard.press('Escape');
 await page.screenshot({path:info.outputPath('otter-water-trail.png')});
 expect(await page.evaluate(()=>(window as any).__otterWake().pool)).toBe(8);
});

test('reduced motion suppresses the optional otter wake',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto(base+'&hour=16.2&at=34,51',{waitUntil:'domcontentloaded',timeout:90000});
 await expect.poll(()=>page.evaluate(()=>Boolean((window as any).__walker)),{timeout:45000}).toBe(true);
 expect(await page.evaluate(()=>(window as any).__otterWake?.())).toBeNull();
});
