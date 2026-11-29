import { artCandidates, artCount } from './art';
import type { Material } from '../content/making';

export interface SceneSubject {
  activity: 'gathering' | 'crafting' | 'resting';
  materialId?: string;
  worksStone?: boolean;
}

export function gatheringSceneSubject(material: Material): SceneSubject {
  return { activity: 'gathering', materialId: material.id, worksStone: material.classes.includes('stone') };
}

/** The assigned activity painting. Seeded takes depict the same activity. */
export function sceneFor(
  gesture: string,
  variant?: string | null,
  pick = 0,
  moment?: NightMoment | null,
  ground?: string | null,
  placeId?: string | null,
  subject?: SceneSubject
): string | null {
  return sceneCandidates(gesture, variant, pick, moment, ground, placeId, subject)[0]?.url ?? null;
}

export function sceneCandidates(
  gesture: string,
  variant?: string | null,
  pick = 0,
  moment?: NightMoment | null,
  ground?: string | null,
  placeId?: string | null,
  subject?: SceneSubject
) {
  if (gesture === 'work' && subject?.activity === 'gathering' && subject.materialId === 'material_sandstone') {
    // The field painting shows hands freeing a reddish stone from dry soil. The base work
    // painting shows cobble knapping, and the high-ground scene was painted for basalt.
    return [
      ...artCandidates('scenes', [variant && `work-${variant}`], pick),
      ...artCandidates('events', ['woven-underneath'], pick)
    ];
  }
  if (gesture === 'stalk' && subject?.activity === 'gathering') variant = 'follow';
  const key = sceneKey(gesture, variant, moment, ground, placeId);
  const keys = [key];
  if (gesture !== 'rest' && variant) keys.unshift(`${gesture}-${variant}`);
  if (gesture === 'rest' && placeId !== 'poi_northwest_cave_camp') {
    if (variant === 'bedroll') {
      if (key === 'rest-bedroll-snow-midnight') keys.push('rest-bedroll-high-midnight');
      keys.push('rest-bedroll');
      if (moment !== 'dawn') keys.push('rest');
    }
    if (variant === 'none') keys.push('rest-none');
  } else if (subject?.activity === 'gathering') {
    if (gesture === 'work' && subject.worksStone) keys.push('work');
    if (gesture === 'stoop' && variant === 'wetland' && subject.materialId === 'material_reed_fibre') keys.push('stoop');
  }
  if (gesture === 'fish') keys.push('fish');
  return artCandidates('scenes', keys, pick);
}

/** The asset key selected by this activity and its circumstances. */
export function sceneKey(
  gesture: string,
  variant?: string | null,
  moment?: NightMoment | null,
  ground?: string | null,
  placeId?:string|null
): string | null {
  if (gesture === 'rest') {
    if (placeId === 'poi_northwest_cave_camp') return moment ? `rest-windward-cave-${moment}` : null;
    if (variant === 'none') return moment ? `rest-none-${moment}` : null;
    if (variant === 'bedroll' && moment && ground && NIGHT_GROUND_GROUP[ground] === 'high') {
      return ground === 'snow' && moment === 'midnight' ? 'rest-bedroll-snow-midnight' : `rest-bedroll-high-${moment}`;
    }
    return variant ? `rest-${variant}` : 'rest';
  }
  if (!variant || (gesture === 'work' && variant === 'knapping')) return gesture;
  const groundScenes = gesture === 'stoop' ? ['coast', 'forest', 'high', 'plains', 'sky_island']
    : gesture === 'work' ? ['coast', 'high', 'river'] : [];
  const group = GROUND_GROUP[variant];
  const subject = group && groundScenes.includes(group) ? group : variant;
  return `${gesture}-${subject}`;
}

export type NightMoment = 'midnight' | 'dawn';
export const NIGHT_MOMENTS: readonly NightMoment[] = ['midnight', 'dawn'];

/** Activities on climbing ground share the same subject. */
export const GROUND_GROUP: Readonly<Record<string, string>> = {
  hills: 'high',
  mountains: 'high',
  snow: 'high',
  // The underside of a floating island is a rock face with roots hanging off it: climbed, not
  // walked. The top of one is not, and has its own painting.
  sky_underside: 'high'
};

/** A night on a sky island uses the high-ground bedroll scene. */
export const NIGHT_GROUND_GROUP: Readonly<Record<string, string>> = { ...GROUND_GROUP, sky_island: 'high' };

/** How many exist. Used by a test, to keep the loader honest about an empty folder. */
export function sceneCount(): number {
  return artCount('scenes');
}
