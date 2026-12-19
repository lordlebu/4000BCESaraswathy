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
  M: 'masonry', A: 'arcade', L: 'steps', g: 'gate', t: 'terrace', R: 'ruin', B: 'brokenGate',
  h: 'cottage', U: 'upper', n: 'reed', l: 'leanTo', F: 'repair', p: 'potter', V: 'vacant',
  X: 'column', J: 'jetty', m: 'stoneHut', N: 'lodge', f: 'patched', w: 'windbreak',
  d: 'debris', a: 'saltTree', O: 'orchard', q: 'furrow', i: 'shard', o: 'outcrop', e: 'exposure', z: 'trackway',
  v: 'saltRuin', k: 'stall', u: 'rampart', j: 'posts', s: 'shingle'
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
    place(9, 12, '  l   p', ' Wc  Wn', ' cc cc', ' hcccS', '  cc ');
    // Collapsed sandstone and repaired houses along the eastern face.
    place(21, 11, '  X  V', '      X', ' X   F', '    cc', '  V cch', '   cl');
    place(14, 17, '  Upn', ' Hccc', ' hccS', ' cc ');
    place(20, 18, 'Fcl ', 'cccU', ' ccH');
    // A through lane divides the two firing yards. Keep the camp approach clear.
    place(15, 22, 'pnl   FWl', 'yyc   cyS', 'KKch  cKc', ' cc   ny ');
    // Sunken galleries follow an embankment into a mangrove sanctuary.
    place(9, 17, 'GGrGGT');
    place(10, 18, 'G', 'r', 'T', 'G', 'r', 'G', 'G', 'r');
    place(9, 26, 'TGrGGrT  TGrGGPGrG');
    place(5, 27, ' TG TrT', ' Gr  TG', 'Tr   r', ' GT TrG', '  T G');
    place(24, 27, 'G', 'r', 'T', 'G', 'G', 'r');
    place(39, 19, 'l');
    place(23, 34, '  W l', ' JQ  D', ' DbbbJ', 'JQbbbQ');
  } else {
    // Gate Court terraces face the paved approach. The market wraps two open squares.
    place(14, 15, ' Ng gf', ' tL Lt', 'm   tM', ' t ttt', '  MLLm');
    place(19, 20, ' NLLf ', 'MAAAAM', 'kttttA', '      ', 'mt ttk', 'NA tAf', ' t Ltt');
    // Satellite homes share the market alley, with a low windward edge.
    place(24, 18, '  mw', ' ft', ' tN', ' mt');
    place(18, 26, 'm t', ' ft', '  w');
    place(40, 35, '   v', ' RB Rv', '  t  B', ' vB R ', '  R');
    // The stair, cut faces and salt deposits follow the old strand.
    place(10, 11, ' o  o', ' e', ' LLo', '  s');
    place(7, 18, ' e o', 'o  e', ' s  s');
    place(13, 23, ' o  o', '   o', 'o  s', '  o');
    // Exposed strata flank the midden. Broken irrigation runs between
    // the last orchard rows, ending in salt-killed trees near the shore.
    place(30, 18, '  d s', ' sd d', '  d  ', ' s');
    place(35, 9, '   O  a', ' O q aq', ' O q  a', '    qq', '  O  a ', '  q a s');
    place(19, 33, ' e', '  ', '  z', '   z', '   s');
    place(25, 25, 'i', ' i', ' ', '   i', '    s');
    // Keep a clear corridor between the two airborne kites.
    place(7, 26, ' w   m', ' j   j', '  s   ', ' s   w', '  w j');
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
        if (x >= 28 && x <= 36 && [29, 31, 33].includes(y) && biome !== 'river') {
          if (x === 28 || x === 36 || (x === 32 && y !== 33)) return 'buttress';
          if (y === 33 && x === 30) return 'breach';
          return x === 29 || (x === 35 && y === 29) ? 'rampart' : 'wall';
        }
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
