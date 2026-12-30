import { ARCHERY_POI } from '../content/archeryGround';
import { artCount } from './art';
import { bindingCandidates, dedicated, ref, shared, textOnly, type VisualBinding } from './visualBinding';

// These broad views depict the same kind of ground and structures as their assigned stops.
const kindViews: Readonly<Record<string, string>> = {
  poi_caravan_camp: 'travel_node',
  poi_kept_stones: 'archaeological_site',
  poi_lothal_camp: 'settlement',
  poi_reed_junction: 'eco_site',
  poi_reedwright_bank: 'eco_site',
  poi_twin_cove: 'eco_site',
  poi_vedda_ford: 'wilderness'
};

const paintedPlaces = new Set([
  'poi_station_aravali_rail_head', 'poi_station_narmada_plateau', 'poi_station_meru_foothills',
  'poi_brick_quarter', 'poi_desert_ground', 'poi_drain_court', 'poi_dune_windbreak',
  'poi_earthen_workshop', 'poi_harappa_court', 'poi_harappa_station', 'poi_nesting_cove',
  'poi_nesting_ruins', 'poi_northwest_cave_camp', 'poi_planted_ruins', 'poi_reed_junction',
  'poi_reedwright_bank', 'poi_twin_causeway', 'poi_twin_cove', 'poi_twin_landing'
]);
const originalPlaces = new Set([
  'poi_brick_quarter', 'poi_desert_ground', 'poi_drain_court', 'poi_dune_windbreak',
  'poi_earthen_workshop', 'poi_harappa_court', 'poi_harappa_station', 'poi_nesting_cove',
  'poi_nesting_ruins', 'poi_planted_ruins', 'poi_reed_junction', 'poi_reedwright_bank',
  'poi_twin_causeway', 'poi_twin_cove', 'poi_twin_landing'
]);
const prosePlaces = new Set([
  'poi_alms_step', 'poi_basalt_quarry', 'poi_black_pavement', 'poi_bone_midden',
  'poi_cloud_stair', 'poi_drowned_dockyard', 'poi_drowned_seawall', 'poi_eastern_field',
  'poi_fang_bed', 'poi_far_landing', 'poi_first_pier', 'poi_gate_court',
  'poi_glass_scar', 'poi_grit_mill', 'poi_herders_terraces', 'poi_high_camp',
  'poi_kavik_tower', 'poi_lodestone_face', 'poi_long_archive', 'poi_marsh_shrine',
  'poi_meru_woodland', 'poi_meru_halt', 'poi_meru_alpine', 'poi_meru_ridge',
  'poi_meru_high_cave', 'poi_meru_threshold', 'poi_meru_lake', 'poi_meru_terrace',
  'poi_meru_base_camp', 'poi_meru_east_clearing', 'poi_meru_east_habitat',
  'poi_meru_north_lookout', 'poi_meru_west_clearing', 'poi_meru_west_habitat',
  'poi_narmada_university', 'poi_nomad_ground', 'poi_quiet_atelier', 'poi_rail_head',
  'poi_salt_orchard', 'poi_scale_shore', 'poi_second_gate', 'poi_second_line',
  'poi_silted_granary', 'poi_sunk_cutting', 'poi_tide_market', 'poi_walking_spring',
  'poi_watch_stair', ARCHERY_POI
]);

const descriptionOnly = textOnly('The place panel presents the written description and local leads.');

export function placeBinding(poiId: string): VisualBinding | undefined {
  const kind = kindViews[poiId];
  const contextual = kind ? [ref('places', `kind-${kind}`)] : [];
  if (paintedPlaces.has(poiId)) {
    const editions = originalPlaces.has(poiId) ? [ref('places', poiId)] : [];
    return dedicated(ref('places', `${poiId}-painted`), ...editions, ...contextual);
  }
  if (contextual[0]) return shared(contextual[0]);
  return prosePlaces.has(poiId) ? descriptionOnly : undefined;
}

export function placeCandidates(poiId: string) {
  return bindingCandidates(placeBinding(poiId));
}

/** The approved view of this place, when one is assigned. */
export function placeArt(poiId: string): string | null {
  return placeCandidates(poiId)[0]?.url ?? null;
}

/** How many exist. Used by a test, to keep the loader honest about an empty folder. */
export function placeArtCount(): number {
  return artCount('places');
}
