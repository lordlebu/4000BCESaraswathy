import { artCount } from './art';
import type { Material } from '../content/making';
import { CAVE_POI } from '../content/twinStories';
import {
  bindingCandidates, bindingRefs, contextualBinding, dedicated, pending, ref, shared, textOnly,
  type VisualBinding, type VisualRule
} from './visualBinding';

export interface SceneSubject {
  activity: 'gathering';
  materialId?: string;
}

export function gatheringSceneSubject(material: Material): SceneSubject {
  return { activity: 'gathering', materialId: material.id };
}

export type NightMoment = 'midnight' | 'dawn';
export const NIGHT_MOMENTS: readonly NightMoment[] = ['midnight', 'dawn'];

/** Activities on climbing ground share the same terrain. */
export const GROUND_GROUP: Readonly<Record<string, string>> = {
  hills: 'high',
  mountains: 'high',
  snow: 'high',
  sky_underside: 'high'
};

export const NIGHT_GROUND_GROUP: Readonly<Record<string, string>> = { ...GROUND_GROUP, sky_island: 'high' };

const scene = (key: string) => dedicated(ref('scenes', key));
const reuse = (key: string) => shared(ref('scenes', key));
const compactGathering = textOnly('The field card describes the material and the result of a routine take in prose.');

const actions: Readonly<Record<string, VisualBinding>> = {
  stoop: scene('stoop'),
  stalk: scene('stalk'),
  work: scene('work'),
  fish: scene('fish'),
  rest: scene('rest')
};

const craft: Readonly<Record<string, VisualBinding>> = {
  'work:knapping': reuse('work'),
  'work:smelting': scene('work-smelting'),
  'work:grinding': scene('work-grinding'),
  'work:casting': scene('work-casting'),
  'work:pressing': scene('work-pressing'),
  'stoop:carving': scene('stoop-carving'),
  'stoop:weaving': scene('stoop-weaving'),
  'stoop:spinning': scene('stoop-spinning'),
  'stoop:twisting': pending('craft:process_twisting'),
  'stoop:retting': scene('stoop-retting'),
  'stoop:tanning': scene('stoop-tanning'),
  'stoop:boatbuilding': scene('stoop-boatbuilding'),
  'stoop:purifying': scene('stoop-purifying'),
  'stalk:firing': scene('stalk-firing'),
  'stalk:cooking': scene('stalk-cooking'),
  'stalk:brewing': scene('stalk-brewing'),
  'stalk:drying': scene('stalk-drying')
};

const shelters: Readonly<Record<string, VisualBinding>> = {
  palace: scene('rest-palace'),
  settlement: scene('rest-settlement'),
  roof: scene('rest-roof'),
  camp: scene('rest-camp'),
  tent: scene('rest-tent'),
  dugout: scene('rest-dugout'),
  bedroll: scene('rest-bedroll')
};

export const nightRules: readonly VisualRule[] = [
  { when: { place: CAVE_POI, moment: 'midnight' }, binding: scene('rest-windward-cave-midnight') },
  { when: { place: CAVE_POI, moment: 'dawn' }, binding: scene('rest-windward-cave-dawn') },
  { when: { place: 'other', shelter: 'none', moment: 'midnight' }, binding: scene('rest-none-midnight') },
  { when: { place: 'other', shelter: 'none', moment: 'dawn' }, binding: scene('rest-none-dawn') },
  { when: { place: 'other', shelter: 'bedroll', terrain: 'high', moment: 'midnight' }, binding: scene('rest-bedroll-high-midnight') },
  { when: { place: 'other', shelter: 'bedroll', terrain: 'high', moment: 'dawn' }, binding: scene('rest-bedroll-high-dawn') },
  { when: { place: 'other', shelter: 'bedroll', terrain: 'high', ground: 'snow', moment: 'midnight' }, binding: scene('rest-bedroll-snow-midnight') }
];

// These rules name the action and the material shown in each inspected ground painting.
export const gatheringRules: readonly VisualRule[] = [
  { when: { gesture: 'stalk' }, binding: scene('stalk-follow') },
  { when: { gesture: 'fish' }, binding: reuse('fish') },
  { when: { gesture: 'work', material: 'sandstone' }, binding: shared(ref('events', 'woven-underneath')) },
  { when: { gesture: 'work', material: 'flint' }, binding: reuse('work') },
  { when: { gesture: 'work', ground: 'coast', material: 'flint' }, binding: scene('work-coast') },
  { when: { gesture: 'work', ground: 'coast', material: 'scar_glass' }, binding: reuse('work-coast') },
  { when: { gesture: 'work', terrain: 'high', material: 'basalt' }, binding: scene('work-high') },
  { when: { gesture: 'work', ground: 'river', material: 'river_clay' }, binding: scene('work-river') },
  { when: { gesture: 'work', ground: 'wetland', material: 'river_clay' }, binding: reuse('work-river') },
  { when: { gesture: 'stoop', ground: 'coast', material: 'reed_fibre' }, binding: scene('stoop-coast') },
  { when: { gesture: 'stoop', ground: 'wetland', material: 'reed_fibre' }, binding: reuse('stoop') },
  { when: { gesture: 'stoop', ground: 'river', material: 'reed_fibre' }, binding: reuse('stoop') },
  ...['pippali', 'haritaki_fruit'].map<VisualRule>(material => ({
    when: { gesture: 'stoop', ground: 'forest', material }, binding: reuse('stoop-forest')
  })),
  ...['mountain_tea', 'snow_moss', 'aconite_root', 'sky_moss'].map<VisualRule>(material => ({
    when: { gesture: 'stoop', terrain: 'high', material }, binding: reuse('stoop-high')
  })),
  { when: { gesture: 'stoop', ground: 'plains', material: 'mustard_seed' }, binding: reuse('stoop-plains') },
  { when: { gesture: 'stoop', ground: 'plains', material: 'delta_rice' }, binding: scene('stoop-plains') },
  { when: { gesture: 'stoop', terrain: 'sky_island', material: 'sky_moss' }, binding: scene('stoop-sky_island') }
];

export function sceneBinding(
  gesture: string,
  variant?: string | null,
  moment?: NightMoment | null,
  ground?: string | null,
  placeId?: string | null,
  subject?: SceneSubject
): VisualBinding | undefined {
  if (gesture === 'rest') {
    // The shelter class determines recovery. Choose an illustration of the actual site.
    if (moment && placeId === 'poi_meru_high_cave') return reuse('rest-windward-cave-' + moment);
    if (moment && (placeId === 'poi_meru_alpine' || placeId === 'poi_high_camp')) {
      return reuse('rest-bedroll-high-' + moment);
    }
    if (placeId === 'poi_meru_halt' || placeId === 'poi_meru_base_camp' ||
        placeId === 'poi_nomad_ground' || placeId === 'poi_caravan_camp') return reuse('rest-tent');
    if (moment && variant === 'camp' && ground && placeId !== CAVE_POI) {
      if (ground === 'snow' && moment === 'midnight') return reuse('rest-bedroll-snow-midnight');
      return reuse(NIGHT_GROUND_GROUP[ground] === 'high' ? 'rest-bedroll-high-' + moment : 'rest-tent');
    }
    const context = {
      place: placeId === CAVE_POI ? CAVE_POI : 'other', shelter: variant ?? '',
      moment: moment ?? '', ground: ground ?? '', terrain: NIGHT_GROUND_GROUP[ground ?? ''] ?? ''
    };
    return contextualBinding(context, nightRules) ?? (variant ? shelters[variant] : actions.rest);
  }

  if (subject?.activity === 'gathering' && subject.materialId) {
    const biome = variant ?? '';
    const material = subject.materialId.replace(/^material_/, '');
    const context = { gesture, ground: biome, terrain: GROUND_GROUP[biome] ?? biome, material };
    return contextualBinding(context, gatheringRules) ?? (gesture === 'work' || gesture === 'stoop' ? compactGathering : undefined);
  }

  if (gesture === 'stalk' && variant === 'follow') return scene('stalk-follow');
  if (gesture === 'fish') return actions.fish;
  return variant ? craft[`${gesture}:${variant}`] : actions[gesture];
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
  return bindingCandidates(sceneBinding(gesture, variant, moment, ground, placeId, subject), pick);
}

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

export function sceneKey(
  gesture: string, variant?: string | null, moment?: NightMoment | null, ground?: string | null,
  placeId?: string | null, subject?: SceneSubject
): string | null {
  return bindingRefs(sceneBinding(gesture, variant, moment, ground, placeId, subject))[0]?.key ?? null;
}

export function sceneCount(): number {
  return artCount('scenes');
}
