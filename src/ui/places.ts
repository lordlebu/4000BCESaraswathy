import { artCandidates, artCount } from './art';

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

export function placeCandidates(poiId: string) {
  const kind = kindViews[poiId];
  return artCandidates('places', [poiId, kind ? `kind-${kind}` : null]);
}

/** The approved view of this place, when one is assigned. */
export function placeArt(poiId: string): string | null {
  return placeCandidates(poiId)[0]?.url ?? null;
}

/** How many exist. Used by a test, to keep the loader honest about an empty folder. */
export function placeArtCount(): number {
  return artCount('places');
}
