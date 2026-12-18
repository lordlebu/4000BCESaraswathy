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

// Local precincts in the 48-cell survey frame. Spaces leave the natural ground
// untouched. Paths and places take priority over every building footprint.
const pieces = {
  H: 'house', K: 'kiln', W: 'workshop', S: 'shelter', P: 'platform', c: 'court', y: 'yard',
  G: 'gallery', T: 'ghost', r: 'causeway', Q: 'quay', D: 'dock', b: 'basin',
  M: 'masonry', A: 'arcade', L: 'steps', g: 'gate', t: 'terrace', R: 'ruin', B: 'brokenGate'
} as const;

function precincts(wet: boolean) {
  const grid = new Map<string, typeof pieces[keyof typeof pieces]>();
  function place(left: number, top: number, ...rows: string[]) {
    rows.forEach((row, j) => [...row].forEach((letter, i) => {
      if (letter !== ' ') grid.set((left + i) + ',' + (top + j), pieces[letter as keyof typeof pieces]);
    }));
  }
  if (wet) {
    // Granary ranges, raised northern court and paired residential yards.
    place(10, 13, 'WH HW', 'cc cc', 'HcccS', ' ccc ');
    place(23, 13, '  HH', '  cc', 'HccW', 'ccc ');
    place(15, 17, ' HWH', 'Hccc', 'HccS', 'ccc ');
    place(20, 18, 'HWH ', 'cccH', 'SccH');
    // A through lane divides the two firing yards. Keep the camp approach clear.
    place(15, 22, 'WHS   HWW', 'yyc   cyS', 'KKcS  cKc', ' cc   Sy ');
    // Sunken galleries follow an embankment into a mangrove sanctuary.
    place(9, 17, 'GGrGGT');
    place(10, 18, 'G', 'r', 'T', 'G', 'r', 'G', 'G', 'r');
    place(9, 26, 'TGrGGrT  TGrGGPGrG');
    place(6, 27, 'TG GrT', 'Gr  G', 'r   r', 'GG GG', ' T T');
    place(24, 27, 'G', 'r', 'T', 'G', 'G', 'r');
    place(24, 34, ' W S', 'DQ QD', 'DbbbD', 'QbbbQ');
  } else {
    // Gate Court terraces face the paved approach. The market wraps two open squares.
    place(15, 15, 'Mg gM', 'tL Lt', '   tM', '  ttt', ' MLLM');
    place(19, 20, ' MLLM ', 'MAAAAM', 'AttttA', '      ', 'At ttA', 'MA tAM', ' t Ltt');
    place(41, 36, 'RB BR', ' t  B', ' B R ');
  }
  return grid;
}

const deltaPrecincts = precincts(true);
const basinPrecincts = precincts(false);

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
      const piece = (wet ? deltaPrecincts : basinPrecincts).get(x + ',' + y);
      if (piece && biome !== 'sea' && biome !== 'river') return piece;
      if (wet) {
        if (biome === 'wetland') {
          if (x >= 33 && x <= 42 && y >= 12 && y <= 28) {
            if (x === 42 && y % 6 === 0) return 'shelter';
            return 'paddy';
          }
          // Root clusters fringe the canals, never the centre of a paddy.
          if ((x < 6 || (x >= 23 && x < 30 && y >= 16) || (x === 32 && y > 10)) &&
            variant % 7 < 2) return 'ghost';
          if (x >= 6 && x <= 23 && y >= 17 && y < 32 && variant % 17 === 0) return 'ghost';
        }
      } else {
        if (biome === 'desert' && x >= 35 && x <= 41 && y >= 9 && y <= 14 && x % 2 && (y + x) % 3) return 'orchard';
        if (biome === 'desert' && x === y && x >= 25 && x <= 30) return 'glass';
        if (x >= 28 && x <= 36 && [29, 31, 33].includes(y) && biome !== 'river') {
          if (x === 28 || x === 36 || (x === 32 && y !== 33)) return 'buttress';
          return y === 33 && x === 30 ? 'breach' : 'wall';
        }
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
