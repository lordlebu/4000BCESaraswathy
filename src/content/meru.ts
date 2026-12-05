export const MERU_MAP = 'field_map_meru_foothills';
export const MERU_BASE_CAMP = 'poi_meru_base_camp';

export function isMeruReview(search: string): boolean {
  return new URLSearchParams(search).get('meru') === 'review';
}

export function meruReviewSeed(seed: string): string {
  return seed.startsWith('meru-review:') ? seed : `meru-review:${seed}`;
}
