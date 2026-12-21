import { nextBeat, storylines } from './storylines';
import { add, count, remove, type Satchel } from './satchel';

export const FOOD = 'item_prepared_food';
export const ARROWS = 'item_practice_arrow';
const meals = [FOOD, 'item_flood_bread','item_dried_fish','item_date_block','item_spiced_rice',
  'item_travel_cake','item_salt_fish_stew','item_jackfruit_curry','item_choddo_shak','item_hill_curd'];
const raw = ['delta_rice','taro_root','river_fish','date_fruit','mango_fruit','jackfruit_flesh',
  'bitter_greens','goat_milk','zebu_milk','sivatherium_milk','wild_honey'].map(x => 'material_'+x);
const remedies = ['item_neem_salve','item_myrrh_poultice','item_ashwagandha_tonic','item_shilajit_tonic'];
export const tasks = {
  'Prepare food': { inputs: raw, output: FOOD, yield: 1 },
  'Make arrows': { inputs: ['material_windfall_wood','material_bamboo_cane','material_reed_fibre'], output: ARROWS, yield: 5 },
  'Prepare medicine': { inputs: ['material_neem_bark','material_brahmi_leaf'], output: 'item_neem_salve', yield: 1 }
};
export type Task = keyof typeof tasks;
export function category(id: string) {
  if (meals.includes(id) || raw.includes(id)) return 'Food';
  if (remedies.includes(id)) return 'Medicine';
  if (id === ARROWS) return 'Arrows';
  return id.startsWith('material_') && id !== 'material_soma_stalk' ? 'Materials' : 'Relics';
}
const eligible = (id: string) => id === FOOD ? meals : [id];
export function available(s: Satchel, id: string) {
  return eligible(id).reduce((n,k) => Math.min(Number.MAX_SAFE_INTEGER,n + count(s,k)),0);
}
// Move the original stacks in stable order. Omitting a destination consumes them.
export function take(from: Satchel, ids: readonly string[], amount: number, to: Satchel = {}) {
  if (!Number.isSafeInteger(amount) || amount <= 0) return null;
  for (const id of ids) {
    const n = Math.min(count(from,id), amount);
    if (!n) continue;
    if (!Number.isSafeInteger(count(to,id)+n)) return null;
    from = remove(from,id,n);
    to = add(to,id,n);
    amount -= n;
    if (!amount) return {from,to};
  }
  return null;
}
export function moveStock(from: Satchel, to: Satchel, id: string, n: number) {
  return take(from,eligible(id),n,to);
}
export function recover(s: Satchel) {
  return take(s, [...remedies,...meals],1)?.from;
}
// Preserve each outstanding delivery before choosing an ingredient automatically.
export function ingredient(s: Satchel, action: Task, flags: readonly string[] = []) {
  const asks = storylines.flatMap(arc => nextBeat(arc, flags)?.asks ?? []);
  return tasks[action].inputs.find(id => count(s,id) >
    asks.reduce((n,a) => a.id === id ? n+a.count : n,0));
}
export function prepare(s: Satchel, action: Task, flags: readonly string[] = []) {
  const cost = tasks[action];
  const input = ingredient(s,action,flags);
  const paid = input && take(s,[input],1);
  return paid && Number.isSafeInteger(count(s,cost.output)+cost.yield)
    ? add(paid.from,cost.output,cost.yield) : s;
}
