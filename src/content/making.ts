import raw from '../../data/field-art.json';
import transport from '../../data/vehicles.json';
import { engineId } from './canon';
import type { BiomeId, Rarity } from '../world/types';

export type MaterialClass =
  | 'fibre' | 'timber' | 'bone' | 'hide' | 'shell' | 'resin' | 'clay' | 'stone'
  | 'glass' | 'metal' | 'salt' | 'pigment' | 'grain' | 'produce' | 'flesh'
  | 'oil' | 'fuel' | 'physic' | 'spice' | 'poison'
  // Milk and what sets from it, taken from a living animal. Its own class rather than a `flesh`
  // or an `oil` because those both end an animal and this one leaves it standing -- which is the
  // distinction that lets a wandering animal give something.
  | 'milk'
  // Packed snow, for what a recipe wants of it: the cold. Only the Narmada has snow.
  | 'ice';

export type ItemKind =
  | 'tool' | 'weapon' | 'container' | 'textile' | 'food' | 'physic'
  | 'light' | 'record' | 'ornament' | 'shelter' | 'instrument';

export interface Material {
  id: string;
  name: string;
  classes: MaterialClass[];
  /** Renderable biomes only — canon's vocabulary is wider than the walk can draw. */
  foundIn: BiomeId[];
  rarity: Rarity;
  /** Engine species ids this is taken from. Empty is legal and common. */
  wonFrom: string[];
  /** Canon's `notes`. On a material this is the player-facing prose; there is no other. */
  description: string;
}

export interface Item {
  id: string;
  name: string;
  kind: ItemKind;
}

export interface Vehicle {
  id: string;
  name: string;
  kind: string;
  crosses: BiomeId[];
  capacity: number | null;
  description: string;
}
import { renderableBiomeIds } from './canon';
const RENDERABLE = new Set<string>(renderableBiomeIds);

export const materials: Material[] = raw.materials.map((m) => ({
  id: m.id,
  name: m.name,
  classes: m.classes as MaterialClass[],
  foundIn: (m.found_in ?? []).filter((b) => RENDERABLE.has(b)) as BiomeId[],
  rarity: (m.rarity ?? 'common') as Rarity,
  wonFrom: (m.won_from ?? []).map(engineId),
  description: ''
}));

export const items: Item[] = raw.items.map((i) => ({
  id: i.id,
  name: i.name,
  kind: i.kind as ItemKind,
}));

export const vehicles: Vehicle[] = transport.map((v) => ({
  id: v.id,
  name: v.name,
  kind: v.kind,
  crosses: (v.crosses ?? []).filter((b) => RENDERABLE.has(b)) as BiomeId[],
  capacity: v.capacity ?? null,
  description: v.notes ?? ''
}));

const materialById = new Map(materials.map((m) => [m.id, m]));
const itemById = new Map(items.map((i) => [i.id, i]));

export function material(id: string): Material | null {
  return materialById.get(id) ?? null;
}
export function item(id: string): Item | null {
  return itemById.get(id) ?? null;
}
/** The display name of a material or an item, whichever this id is. */
export function nameOf(id: string): string {
  return material(id)?.name ?? item(id)?.name ?? id;
}

const BY_BIOME = new Map<string, readonly Material[]>();
for (const m of materials) {
  for (const b of m.foundIn) {
    const list = (BY_BIOME.get(b) as Material[] | undefined) ?? [];
    list.push(m);
    BY_BIOME.set(b, list);
  }
}
for (const [b, list] of BY_BIOME) BY_BIOME.set(b, Object.freeze(list.slice()));

export function materialsIn(biome: BiomeId): readonly Material[] {
  return BY_BIOME.get(biome) ?? EMPTY;
}
const EMPTY: readonly Material[] = Object.freeze([]);
