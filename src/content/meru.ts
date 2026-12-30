export const MERU_MAP = 'field_map_meru_foothills';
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
export const meruVisit = (poi: string) => `meru:visited:${poi}`;

export const EAST_TRAIL_CLUE =
  'East of the hearth the path skirts a wooded clearing. Look uphill for a place where the trees keep the ground cool.';

export const SCAR_CLUE =
  'The northern trail leads to a view of the broken slope. The old workings tell us where people dug. They cannot tell us what broke the mountain.';

export const ASCENT_MAP = 'field_map_meru_ascent';
export const meruField = (map: string) => map === MERU_MAP || map === ASCENT_MAP;
