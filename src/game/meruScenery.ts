import { MERU_BASE_CAMP } from '../content/meru';
import { band } from '../world/classify';
import { inMeruStationReserve, MERU_CLEARINGS, MERU_PROFILE } from '../world/meruFoothills';
import { findPath, pointKey } from '../world/pathfind';
import { meruEdgeAllowed, meruGrade } from '../world/meruTraversal';
import { tileHash } from '../world/rng';
import type { Tile, World } from '../world/types';
import { depthFor, ROW_SLOT } from './frames';
import type { Placement } from './scenePlan';

export const MERU_PROP_FRAMES = [
  'hall', 'store', 'bench', 'shelter', 'hearth', 'juniper', 'verge', 'boulders', 'shade-tree',
  'pale-ledge', 'scar-ledge', 'moss-ledge', 'steps', 'talus', 'scar-corner'
] as const;
type Prop = typeof MERU_PROP_FRAMES[number];
type Spec = [prop: Prop, x: number, y: number, width: number];
const bases = MERU_PROFILE.anchors;
const base = bases[MERU_BASE_CAMP];

function piece(prop: Prop, x: number, y: number, width: number, height?: number): Placement {
  const col = Math.floor(x);
  const row = Math.floor(y);
  return {
    sheet: 'meruArt', frame: MERU_PROP_FRAMES.indexOf(prop),
    x: col, y: row, offset: { x: x - col - .5, y: y - row - 1 },
    depth: depthFor(y - 1, ROW_SLOT.undergrowth),
    spanTiles: width, ...(height === undefined ? {} : { heightTiles: height }),
    name: `meru:${prop === 'hall' ? 'headquarters' : prop === 'bench' ? 'workbench' : prop}`
  };
}

function isFace(tile: Tile, lower: Tile | undefined): boolean {
  return Boolean(lower && band(tile.elevation) > band(lower.elevation) && meruGrade(tile, lower) === 'cliff');
}

/** A shallow runnel ends at the low edge of the clearing. Keep the road
 * crossing wadeable and never route uphill, through a cliff or across camp. */
export function westernRunoff(world: World) {
  const { x, y } = MERU_CLEARINGS[0];
  // A high ridge may cut off the southeast outlet on another bake.
  // Try the upper lip in that case. Never force an uphill connection.
  for (const dy of [2, -2]) {
    const sink = world.tiles[y + dy]![x + 2]!;
    const candidates = world.tiles.slice(y - 4, sink.y + 1).flatMap(row => row.slice(x + 3, x + 7))
      .filter(t => !t.road && t.elevation > sink.elevation)
      .sort((a, b) => b.elevation - a.elevation || b.x - a.x);
    for (const source of candidates) {
      const path = findPath(world.tiles, world.width, world.height, source, sink,
        t => t === sink || (t.x >= x + 3 && t.x <= source.x && t.y >= source.y && t.y <= sink.y),
        t => t.road ? 6 : 1 + tileHash(world.seed, t.x, t.y, 'brook') % 5 / 8,
        (a, b) => a.elevation >= b.elevation && meruEdgeAllowed(a, b));
      if (path.length) return [source, ...path.map(p => world.tiles[p.y]![p.x]!)];
    }
  }
  return [];
}

/** A ledge is cut from the same traversable edge model that keyboard and pathfinding use. */
export function planMeruRelief(world: World): Placement[] {
  const out: Placement[] = [];
  for (const row of world.tiles) {
    for (let x = 0; x < row.length;) {
      const tile = row[x]!;
      const lower = world.tiles[tile.y + 1];
      if (!isFace(tile, lower?.[x])) {
        x++;
        continue;
      }
      const shelf = bases.poi_meru_west_habitat;
      // A single outcrop starts a run. Let the quieter ledge atlas carry
      // continuous faces instead of repeating the whole granite silhouette.
      const granite = Math.abs(x - shelf.x) <= 5 && Math.abs(tile.y - shelf.y) <= 4 &&
        (x === 0 || !isFace(row[x - 1]!, lower?.[x - 1]));
      const from = x++;
      while (x < row.length && x - from < (granite ? 2 : 4) && isFace(row[x]!, lower?.[x])) x++;
      const count = x - from;
      const center = from + count / 2;
      if (granite) {
        // Span only the blocked edge. The lower row and every ascent stay open.
        out.push({ ...piece('pale-ledge', center, tile.y + 1.14, count + .08),
          sheet: 'meruShelf', frame: 0, name: 'meru:granite', twinShadow: 'outcrop' });
        continue;
      }
      const scar = tile.y <= 12 && center > 16 && center < 33;
      const prop = scar ? 'scar-ledge' : center > 29 ? 'moss-ledge' : 'pale-ledge';
      out.push(piece(prop, center, tile.y + 1.13, count + .06, (scar ? .91 : .68) + .09 * ((from + tile.y) % 3)));
    }
    for (const tile of row) {
      const { x, y } = tile;
      for (const dx of [-1, 1]) {
        if (!isFace(tile, row[x + dx])) continue;
        out.push(piece('scar-corner', x + (dx > 0 ? 1.02 : -.02), y + .91, .56, .83));
      }
      const lower = world.tiles[y + 1]?.[x];
      if (!lower || meruGrade(tile, lower) !== 'ascent' || band(tile.elevation) <= band(lower.elevation)) continue;
      const step = piece('steps', x + .5, y + 1.24, .74, 1.08);
      // Leave the tread underneath the player during the crossing.
      out.push({ ...step, depth: depthFor(y, ROW_SLOT.underfoot) });
    }
  }
  return out;
}

// Site compositions use the approved foothill atlas. Coordinates are art feet
// within Meru's protected map. Every anchor is rechecked against the loaded bake's road.
const sites: Spec[] = [
  ['hall', 24.94, 27.82, 3.08], ['store', 27.06, 26.61, 1.34], ['bench', 27.83, 27.72, 1.34],
  ['shelter', 21.55, 28.35, 1.32], ['hearth', 25.82, 29.46, .63], ['juniper', 20.85, 27.33, 1.53],
  ['shade-tree', 29.28, 26.77, 1.68], ['verge', 21.15, 26.23, .47], ['verge', 28.83, 29.01, .56],
  ['talus', 7.58, 14.03, 1.02], ['boulders', 10.65, 13.5, .97], ['boulders', 7.1, 15.78, 1.22],
  ['talus', 11.21, 15.93, 1.12], ['verge', 9.96, 15.81, .44], ['verge', 6.51, 13.38, .50],
  ['shade-tree', 40.07, 14.05, 1.59], ['juniper', 41.99, 16.21, 1.56], ['shade-tree', 38.63, 16.91, 1.56],
  ['boulders', 39.62, 15.15, 1.13], ['moss-ledge', 37.29, 14.07, 1.28], ['verge', 39.64, 16.32, .66],
  ['scar-corner', 26.32, 9.89, 1.81], ['talus', 21.02, 9.73, 1.97], ['talus', 26.72, 10.71, 1.28],
  ['boulders', 23.08, 11.22, .59], ['scar-ledge', 26.7, 8.62, 2.16], ['pale-ledge', 23.75, 8.61, 2.16],
  ['boulders', 21.57, 25.91, .56], ['pale-ledge', 23.42, 25.06, 1.06], ['verge', 21.4, 26.51, .50]
];
for (const { x, y } of MERU_CLEARINGS) {
  sites.push(['shade-tree', x + 1.02, y - 1.39, 1.50], ['juniper', x + 2.67, y + .92, 1.31],
    ['juniper', x - .82, y - 1.90, 1.28], ['boulders', x + 1.88, y + 2.22, 1.19],
    ['shelter', x - .89, y - .34, 1.22], ['hearth', x + .99, y + 1.36, .56],
    ['verge', x - 1.72, y + 2.19, .75], ['verge', x + 2.55, y - .92, .75]);
}

const sheltered = (x: number, y: number) => x > 30 && y < 26;
const clearance = (tile: Tile | undefined): tile is Tile =>
  Boolean(tile && !tile.road && !tile.track && tile.biome !== 'landmark' && !inMeruStationReserve(tile));

export function planMeruScenery(world: World, forecourt: ReadonlySet<string>): Placement[] {
  const out: Placement[] = [];
  const occupied = new Set(forecourt);
  const place = (prop: Prop, x: number, y: number, width: number) => {
    const item = piece(prop, x, y, width);
    const tile = world.tiles[item.y]?.[item.x];
    if (!clearance(tile)) return false;
    const left = Math.floor(x - width * .38), right = Math.floor(x + width * .38);
    for (let col = left; col <= right; col++) {
      if (inMeruStationReserve({ x: col, y: tile.y })) return false;
    }
    if (['hall', 'store', 'bench', 'shelter'].includes(prop)) item.twinShadow = 'house';
    else if (prop === 'shade-tree' || prop === 'juniper') item.twinShadow = 'tree';
    else if (prop !== 'verge') item.twinShadow = 'contact';
    // Size silhouettes after clearance so the footprint of every old bake stays put.
    if (item.twinShadow === 'tree' && x < 27 && y >= 13) item.spanTiles = width * 1.37;
    out.push(item);
    occupied.add(`${item.x},${item.y}`);
    return true;
  };

  const offsets = [[0, 0], [1, 0], [0, -1], [-1, -1], [2, 0], [1, -2], [-1, 0]] as const;
  for (const [prop, x, y, width] of sites) {
    const courtProp = ['hall', 'store', 'bench'].includes(prop);
    // Keep the courtyard complete on alternate valid trail bakes. The POI stays fixed.
    const candidates = courtProp ? offsets : offsets.slice(0, 1);
    for (const [dx, dy] of candidates) {
      if (out.some(item => item.x === Math.floor(x + dx) && item.y === Math.floor(y + dy))) continue;
      if (place(prop, x + dx, y + dy, width)) break;
    }
  }

  for (const row of world.tiles) for (const tile of row) {
    const { x, y } = tile;
    if (!clearance(tile) || occupied.has(`${x},${y}`)) continue;
    if (Math.hypot((x - base.x - 1) / 4.2, (y - base.y) / 2.9) < 1) continue;
    if (MERU_CLEARINGS.some(centre => Math.abs(centre.x - x) <= 2 && Math.abs(centre.y - y) <= 2)) continue;
    const hash = tileHash(world.seed, x, y, 'meru-scenery');
    const grove = tileHash(world.seed, Math.floor(x / 3), Math.floor(y / 3), 'meru-grove') % 8;
    const px = x + .3 + (hash % 8) * .052;
    const py = y + .52 + (hash % 7) * .052;
    if (band(tile.elevation) === 2) {
      if (hash % 13 === 0) place(y < 10 && x > 19 && x < 29 ? 'talus' : 'boulders', px, py, .54 + hash % 5 * .09);
    } else if ((sheltered(x, y) || tile.biome === 'forest') && grove < 6 && hash % 7 === 0) {
      const nearTree = out.some(item => (item.name === 'meru:shade-tree' || item.name === 'meru:juniper') &&
        Math.hypot(item.x - x, item.y - y) < 1.3);
      if (!nearTree) place(hash % 3 ? 'shade-tree' : 'juniper', px, py, .88 + hash % 5 * .11);
    } else if (x < 15 && y < 20 && hash % 9 === 0) {
      place('boulders', px, py, .63 + hash % 3 * .13);
    } else if (hash % 12 === 0) {
      place(hash % 5 ? 'verge' : 'juniper', px, py, .39 + hash % 4 * .12);
    }
  }
  // Finish after the old clearance pass. These pieces never move a solid
  // object or change the saved footprint of the walking party.
  const station = bases.poi_station_meru_foothills;
  const clearing = MERU_CLEARINGS[0];
  const shelf = bases.poi_meru_west_habitat;
  const runoff = westernRunoff(world);
  const wet = new Set(runoff.map(pointKey));

  // Each focal point owns a small working group. Detail falls off in loose
  // clusters, leaving the forecourt and the sight line along the trail free.
  function group(anchor: { x: number; y: number }, rocky: boolean, props: Spec[]) {
    for (const [prop, dx, dy, width] of props) {
      const px = anchor.x + dx, py = anchor.y + dy;
      const tile = world.tiles[Math.floor(py)]?.[Math.floor(px)];
      if (!clearance(tile) || occupied.has(pointKey(tile)) || wet.has(pointKey(tile))) continue;
      place(prop, px, py, width);
    }
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const x = anchor.x + dx, y = anchor.y + dy;
      const tile = world.tiles[y]?.[x];
      if (!clearance(tile) || occupied.has(pointKey(tile)) || wet.has(pointKey(tile))) continue;
      const hash = tileHash(world.seed, x, y, 'meru-margin');
      const falloff = Math.max(0, 1 - Math.hypot(dx, dy) / 4);
      if (hash % 100 >= 78 * falloff) continue;
      const px = x + .22 + (hash >> 8 & 7) * .069;
      const py = y + .52 + (hash >> 12 & 7) * .05;
      const stone = rocky || band(tile.elevation) === 2;
      place(stone ? 'talus' : 'verge', px, py, .34 + .52 * falloff);
      if (falloff > .4 && hash % 3) place('verge', px + .18, py + .11, .29);
    }
  }

  // Compact service buildings have separate tools and stores. Use the
  // expedition's own packs and rack, without camp transactions or collision.
  function support(sheet: 'meruCargo' | 'meruRack' | 'meruKitchen', x: number, y: number, width: number) {
    const item = piece('verge', x, y, width);
    const tile = world.tiles[item.y]?.[item.x];
    if (!clearance(tile) || wet.has(pointKey(tile))) return;
    out.push({ ...item, sheet, frame: 0, name: 'meru:' + sheet.slice(4).toLowerCase(),
      twinShadow: sheet === 'meruKitchen' ? 'wall' : 'contact' });
    occupied.add(pointKey(tile));
  }
  support('meruCargo', station.x + 1.18, station.y + .82, .46);
  support('meruKitchen', base.x + 2.98, base.y + 1.86, 1.76);
  support('meruRack', base.x + 4.23, base.y + 1.28, .66);
  group(station, false, [['verge', 2.34, .85, .66], ['talus', 1.95, 1.8, .87]]);
  group(base, false, [['verge', -1.6, -.41, .66], ['talus', 3.42, 2.51, .81]]);
  group(clearing, false, [['verge', -2.82, 1.15, .78]]);
  group(shelf, true, [['talus', -2.1, .7, .89], ['verge', 1.8, 2.36, .55],
    ['talus', -.38, 2.32, .83], ['verge', -2.51, 1.42, .58], ['talus', 2.33, -.39, .91]]);

  // Banks follow the same flow as the baked water. At trail crossings keep
  // the stepping stones underneath the walker rather than planting a bank.
  for (const tile of runoff) {
    if (tile.road) {
      out.push({ ...piece('steps', tile.x + .5, tile.y + .82, .54, .61),
        name: 'meru:ford', depth: depthFor(tile.y, ROW_SLOT.underfoot) });
    } else if (!occupied.has(pointKey(tile))) {
      const hash = tileHash(world.seed, tile.x, tile.y, 'brook-edge');
      const edge = hash % 2 ? .14 : .86;
      const foot = tile.y + .53 + (hash % 5) * .075;
      place(hash % 3 ? 'verge' : 'talus', tile.x + edge, foot, .43 + hash % 4 * .09);
      if (hash % 3 === 0) place('verge', tile.x + 1 - edge, foot - .13, .4);
    }
  }
  return out;
}
