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
