import type { FieldMapWorld } from '../world/fieldMap';
import { tileHash } from '../world/rng';
import { DELTA } from '../world/saltAndSilt';
import type { Tile } from '../world/types';

export function crossing(t: Tile) {
  return !!(t.bridge || t.ford || t.road);
}

export function surface(t: Tile, wet: boolean): "deck" | "ford" | "pebbles" | "brick" | "paving" | "salt" | "earth" | "gravel" | null {
  if (t.bridge) return 'deck';
  if (t.ford) return 'ford';
  if (!t.road) return null;
  if (t.biome === 'wetland') return 'pebbles';
  if (t.biome === 'settlement') return wet ? 'brick' : 'paving';
  if (!wet && t.biome === 'coast') return 'salt';
  if (t.biome === 'lava_field') return 'paving';
  return wet ? 'earth' : 'gravel';
}

// Everything below is a surface treatment. No new collision, resources or save fields.
export function coastPlan({ fieldMap, world, placed }: FieldMapWorld) {
  const wet = fieldMap.id === DELTA;
  const sites = new Map(placed.map(({ poi, at }) => [at.y * world.width + at.x, poi.id]));
  const field = placed.find(p => p.poi.id === 'poi_eastern_field')?.at;
  return world.tiles.map(row => row.map(t => {
    const x = t.x - (world.width - 48) / 2, y = t.y - (world.height - 48) / 2;
    const site = sites.get(t.y * world.width + t.x);
    const variant = tileHash(world.seed, t.x, t.y, 'coast:scenery');
    const biome = t.biome === 'landmark' ? world.landmark.terrain : t.biome;
    const road = surface(t, wet);
    function district() {
      if (field && Math.abs(t.x - field.x) <= 2 && Math.abs(t.y - field.y) <= 1) return 'saline';
      if (site || road || t.biome === 'landmark') return null;
      if (biome === 'settlement') {
        if (wet && (y === 18 || y === 24) && x % 3 === 1) return 'kiln';
        if (wet && y === 18 && x === 18) return 'platform';
        if (!wet && Math.abs(x - 17) <= 2 && y === 16) return 'gate';
        if (!wet && y === 21) return 'arcade';
        if ((x + y) % 2 && variant % 3) return wet ? 'house' : 'masonry';
        return 'court';
      }
      if (wet) {
        if (biome === 'wetland') {
          if (x >= 33 && x <= 42 && y >= 12 && y <= 28) {
            if (x === 42 && y % 6 === 0) return 'shelter';
            return 'paddy';
          }
          if ((x >= 9 && x <= 26 && (y === 17 || y === 26)) ||
            (x === 10 && y >= 17 && y <= 29) || (y >= 27 && y <= 35 && x === 24)) return 'gallery';
          if (Math.abs(Math.hypot(x - 8, y - 29) - 2) < .35 || (x < 6 && variant % 7 === 0)) return 'ghost';
        }
        if (biome === 'coast' && Math.abs(x - 26) < 3 && y >= 34 && (x === 24 || x === 28 || y === 35)) return 'quay';
      } else {
        if (biome === 'desert' && x >= 35 && x <= 41 && y >= 9 && y <= 14 && x % 2) return 'orchard';
        if (biome === 'desert' && x === y && x >= 25 && x <= 30) return 'glass';
        if (x >= 28 && x <= 36 && [29, 31, 33].includes(y) && biome !== 'river') return 'wall';
        if (y === 36 && Math.abs(x - 43) <= 2) return 'brokenGate';
        if (Math.hypot(x - 43, y - 37) <= 2 && variant % 3 === 0) return 'ruin';
        if (y === 13 && Math.abs(x - 12) <= 1) return 'steps';
        if (Math.abs(y - 28) === 2 && Math.abs(x - 10) <= 2 && x % 2 === 0) return 'tent';
        if (biome === 'lava_field') return 'joints';
      }
      return null;
    }
    return { biome, site, road, district: district(), variant };
  }));
}

export type CoastCell = ReturnType<typeof coastPlan>[number][number];

export function replacedLayer(cell: CoastCell, sheet: string, wet: boolean) {
  if (['road', 'terrain', 'shore', 'bank', 'huts'].includes(sheet)) return true;
  // Replace confetti on the new continuous ground. Keep reeds, ripples and taller features.
  if (wet && sheet === 'decor' && cell.variant % 5 !== 0) return true;
  if (wet && sheet === 'overdraw' && cell.biome !== 'river' && cell.variant % 3 !== 0) return true;
  if (wet && sheet === 'treeline' && cell.variant % 3 !== 1) return true;
  if (!wet && !cell.district && !cell.road && cell.biome === 'desert' &&
    sheet === 'overdraw' && cell.variant % 6 === 0) return false;
  if (cell.district || (!wet && cell.biome !== 'river') || cell.road) {
    return ['blades', 'features', 'trees', 'flora', 'decor', 'overdraw', 'contact', 'treeline', 'overhang'].includes(sheet);
  }
  return false;
}
