// Field coordinates address tile indices. Caravan and archery coordinates
// already address a continuous ground point, so only the field adds half a cell.
export const groundY = (d: number, z = 0) => Math.round(d - z);
export const fieldFoot = (row: number, size: number) => groundY((row + .5) * size);
export const uprightFoot = { x: .5, y: 1 } as const;

// Native 32px lane offsets stay inside the addressed tile. The coastal
// marker's front edge is at .72, so place feet in the open forecourt.
const forecourts: Record<string, number> = {
  poi_lothal_camp: 13, poi_caravan_camp: 12, poi_gate_court: 12, poi_second_gate: 11,
  poi_tide_market: 11, poi_silted_granary: 10, poi_marsh_shrine: 10, poi_kavik_tower: 10,
  poi_meru_base_camp: 7, poi_high_camp: 7, poi_northwest_cave_camp: 6
};
export const approachFoot = (row:number, size:number, place?:string) =>
  fieldFoot(row + (place ? forecourts[place] ?? 0 : 0)/32,size);
export const seatedAt = (place?:string) =>
  place==='poi_watch_stair' || place==='poi_bone_midden' || place==='poi_high_camp' ||
  place==='poi_northwest_cave_camp' || place==='poi_meru_base_camp';
