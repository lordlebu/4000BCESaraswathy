export const MERU_MAP = 'field_map_meru_foothills';
export const MERU_PASSAGE = 'meru-woodland-mouth';
export const MERU_GATE = { x: 24, y: 26 } as const;
export const MERU_BASE_AT = { x: 24, y: 28 } as const;
export const MERU_BASE_CAMP = 'poi_meru_base_camp';

export const WEST_TRAIL_CLUE =
  'West of the hearth, look for a clearing beside the bend. Follow the pale stone uphill, or try the eastern path first.';

export function isMeruReview(search: string): boolean {
  return new URLSearchParams(search).get('meru') === 'review';
}

export function meruReviewSeed(seed: string): string {
  return seed.startsWith('meru-review:') ? seed : `meru-review:${seed}`;
}

// A visit is evidence of arrival only. Field records and permission have
// their own checks in somaFieldwork, including for journeys predating these flags.
export const surveyVisit = (id: string) => id.startsWith('poi_meru_') ? meruVisit(id) : 'survey:visited:' + id;
export const meruVisit = (poi: string) => `meru:visited:${poi}`;

export const EAST_TRAIL_CLUE =
  'East of the hearth the path skirts a wooded clearing. Look uphill for a place where the trees keep the ground cool.';

export const SCAR_CLUE =
  'The northern trail leads to a view of the broken slope. The old workings tell us where people dug. They cannot tell us what broke the mountain.';

export const ASCENT_MAP = 'field_map_meru_ascent';
export const meruField = (map: string) => map === MERU_MAP || map === ASCENT_MAP;

// A place kind describes the site, not the visitor’s rights there.
export function custodialGround(map: string | null | undefined, site?: string | null) {
  return map === ASCENT_MAP || (map === MERU_MAP &&
    (site === 'poi_meru_west_habitat' || site === 'poi_meru_east_habitat'));
}

export function overnightAllowed(map: string, site?: string | null) {
  if (map !== ASCENT_MAP) return !custodialGround(map, site);
  return site === 'poi_meru_halt' || site === 'poi_meru_alpine' || site === 'poi_meru_high_cave';
}
