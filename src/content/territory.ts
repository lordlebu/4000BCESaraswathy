import { coastReview } from '../coastReview';
import { tileHash } from '../world/rng';
import type { Tile } from '../world/types';

// Canon fauna_frilled_shringasaurus holds ground alone, even against caravans.
// The encounter sprite is awaiting the consolidated art selection.
export const territorialArt = coastReview;
export const frilled = {id:'frilled-shringasaurus',name:'Frilled Shringasaurus'};
export function territory(map:string, biome:string){
  return (map==='field_map_narmada'||map==='field_map_aravali') &&
    ['plains','hills','mountains'].includes(biome);
}
export function frillSign(map:string,seed:string,tile:Tile){
  return territory(map,tile.biome) && !tile.road && !tile.track && !tile.bridge && !tile.ford &&
    !tile.plank && tileHash(seed,tile.x,tile.y,frilled.id)%11===0;
}
