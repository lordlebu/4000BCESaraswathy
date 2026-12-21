import { expect, it } from 'vitest';
import { prepareSoma, issueSomaSupplies, transferSomaSupplies, somaReady } from '../src/content/somaTransactions';

it.each([2,3,4])('loads named food after the first trip for %i travellers', n => {
  let trip = prepareSoma({ ...prepareSoma()!, phase:'returned', issued:true })!;
  let satchel = { item_travel_cake:n-1, item_dried_fish:1, item_water_skin:1 };
  expect(issueSomaSupplies(trip, satchel, n)).toBeNull();
  const load = transferSomaSupplies(trip, satchel, 'item_prepared_food', n);
  expect(load).not.toBeNull();
  expect(load!.satchel).toEqual({item_water_skin:1});
  expect(somaReady(transferSomaSupplies(load!.trip, load!.satchel, 'item_water_skin',1)!.trip,n)).toBe(true);
});

import { available, FOOD, prepare, moveStock } from '../src/content/provisions';
import { finishCampActivity } from '../src/content/expeditionCamp';

it('prepares once and conserves mixed stacks on failure, transfer and eating',()=>{
  const start={material_delta_rice:1,item_mahua_liquor:1,item_tamarind_paste:1,material_soma_stalk:1};
  expect(available(start,FOOD)).toBe(0);
  const cooked=prepare(start,'Prepare food');
  expect(prepare(cooked,'Prepare food')).toBe(cooked);
  const stock={...cooked,item_spiced_rice:2};
  expect(moveStock(stock,{},FOOD,4)).toBeNull();
  expect(moveStock(stock,{item_spiced_rice:Number.MAX_SAFE_INTEGER},FOOD,2)).toBeNull();
  const moved=moveStock(stock,{},FOOD,3)!;
  expect(moveStock(moved.to,moved.from,FOOD,3)!.to).toEqual(stock);
  const meal=finishCampActivity({cargo:moved.to,camp:{siteId:'camp',stage:'established',activity:'meal'}},'meal',2)!;
  expect(meal.cargo).toEqual({item_spiced_rice:1});
  expect(finishCampActivity(meal,'meal',2)).toBeUndefined();
});

it('reserves Guyuk’s current delivery and spends only surplus or another ingredient',()=>{
  const flags=['rumour','absent','ruins'].map(id=>'story:storyline_guyuk:'+id);
  const rice={material_delta_rice:3};
  expect(prepare(rice,'Prepare food',flags)).toBe(rice);
  expect(prepare({...rice,material_river_fish:1},'Prepare food',flags)).toEqual({...rice,[FOOD]:1});
  const dates={material_date_fruit:3};
  flags.push('story:storyline_guyuk:forest');
  expect(prepare(dates,'Prepare food',flags)).toBe(dates);
  expect(prepare({material_date_fruit:4},'Prepare food',flags)).toEqual({...dates,[FOOD]:1});
});
