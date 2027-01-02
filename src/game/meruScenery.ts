import { MERU_GATE, MERU_BASE_CAMP } from '../content/meru';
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
  'pale-ledge', 'scar-ledge', 'moss-ledge', 'steps', 'talus', 'scar-corner', 'tread', 'log', 'fronds', 'pink', 'pebbles'
] as const;
type Prop = typeof MERU_PROP_FRAMES[number];
type Spec = [prop: Prop, x: number, y: number, width: number];
// The ground atlas is shared with other regions. Select the new silhouettes
// only for Meru, leaving the saved placement and collision keys untouched.
const fieldFrames: Partial<Record<Prop, string>> = {
  hall: 'lodge', store: 'storehouse', bench: 'counter', steps: 'stairs',
  'moss-ledge': 'shelf', talus: 'shards', shelter: 'canvas', hearth: 'fire', juniper: 'fir',
  'shade-tree': 'pine', boulders: 'moss-rock'
};
export function fieldFrame(item: Placement) {
  if (item.sheet === 'meruPlatform') return 'station';
  if (item.sheet === 'meruLotus') return 'lotus';
  if (item.sheet === 'meruBrahma') return 'bracts';
  if (item.sheet === 'meruKitchen') return 'kitchen';
  if (item.sheet === 'meruTent') return 'canvas';
  if (item.sheet === 'ascentArt') {
    if (item.frame === 0) return 'pine';
    if (item.frame === 1) return 'canvas';
    if (item.frame === 5) return 'lodge';
  }
  if (item.sheet !== 'meruArt') return;
  const prop = MERU_PROP_FRAMES[item.frame]!;
  if (prop === 'verge') return ['fern', 'fronds', 'pink', 'pebbles'][(item.x + 3 * item.y) % 4];
  return fieldFrames[prop] ?? prop;
}

const bases = MERU_PROFILE.anchors;
const base = bases[MERU_BASE_CAMP];

export function piece(prop: Prop, x: number, y: number, width: number): Placement {
  const col = Math.floor(x);
  const row = Math.floor(y);
  return {
    sheet: 'meruArt', frame: MERU_PROP_FRAMES.indexOf(prop),
    x: col, y: row, offset: { x: x - col - .5, y: y - row - 1 },
    depth: depthFor(y - 1, ROW_SLOT.undergrowth),
    spanTiles: width,
    name: `meru:${prop === 'hall' ? 'headquarters' : prop === 'bench' ? 'workbench' : prop}`
  };
}

export function isFace(tile: Tile, lower: Tile | undefined): boolean {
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
  const shelf = bases.poi_meru_west_habitat;
  // Choose one crown on a broad, connected drop. Short returns and
  // adjoining benches share the exposed stone baked along the edge.
  let crown: Tile | undefined;
  let best = Infinity;
  for (const row of world.tiles) for (const tile of row) {
    const { x, y } = tile;
    const lower = world.tiles[y + 1];
    const distance = (x + 1 - shelf.x) ** 2 + 2 * (y + 2 - shelf.y) ** 2;
    if (distance >= best || distance > 20 || !isFace(tile, lower?.[x]) ||
        !row[x + 1] || !isFace(row[x + 1]!, lower?.[x + 1])) continue;
    crown = tile;
    best = distance;
  }
  for (const row of world.tiles) {
    for (let x = 0; x < row.length;) {
      const tile = row[x]!;
      const lower = world.tiles[tile.y + 1];
      if (!isFace(tile, lower?.[x])) {
        x++;
        continue;
      }
      const from = x++;
      if (tile === crown) {
        x++;
        out.push({ ...piece('pale-ledge', from + 1, tile.y + 1.26, 2.17),
          sheet: 'meruShelf', frame: 0, name: 'meru:granite', twinShadow: 'outcrop' });
        continue;
      }
      // Split long ledges at natural frame widths, keeping aspect ratio.
      const limit = 2 + tileHash(world.seed, from, tile.y, 'ledge') % 2;
      while (x < row.length && x - from < limit && row[x] !== crown && isFace(row[x]!, lower?.[x])) x++;
      const count = x - from;
      const center = from + count / 2;
      const scar = tile.y <= 12 && center > 16 && center < 33;
      const prop = scar ? 'scar-ledge' : center > 29 ? 'moss-ledge' : 'pale-ledge';
      const seam = count === 1 && !scar ? 'talus' : prop;
      out.push(piece(seam, center, tile.y + 1.14, count + .16));
    }
    for (const tile of row) {
      const { x, y } = tile;
      for (const dx of [-1, 1]) {
        if (!isFace(tile, row[x + dx])) continue;
        // Only cap the downhill end. The continuous rock bed carries the seam.
        const next = world.tiles[y + 1];
        if (next && isFace(next[x]!, next[x + dx])) continue;
        out.push(piece('scar-corner', x + (dx > 0 ? 1 : 0), y + 1.04, .96));
      }
      const lower = world.tiles[y + 1]?.[x];
      if (!lower || meruGrade(tile, lower) !== 'ascent' || band(tile.elevation) <= band(lower.elevation)) continue;
      const step = piece('steps', x + .5, y + 1.14, .82);
      // Leave the tread underneath the player during the crossing.
      out.push({ ...step, depth: depthFor(y, ROW_SLOT.underfoot) });
    }
  }
  return out;
}

// Site compositions use the approved foothill atlas. Coordinates are art feet
// within Meru's protected map. Every anchor is rechecked against the loaded bake's road.
const sites: Spec[] = [
  ['hall', 26.58, 27.92, 2.84], ['store', 28.56, 26.61, 1.34], ['bench', 28.63, 27.72, 1.34],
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
  // The preceding pass determines saved-foot and gathering clearance.
  // Vary the visible frames without changing any of those solid tile keys.
  const station = bases.poi_station_meru_foothills;
  const clearing = MERU_CLEARINGS[0];
  const shelf = bases.poi_meru_west_habitat;
  const runoff = westernRunoff(world);
  const wet = new Set(runoff.map(pointKey));
  const accents: Placement[] = [];
  const near = (frame: Prop, x: number, y: number, distance: number) =>
    accents.some(p => p.frame === MERU_PROP_FRAMES.indexOf(frame) &&
      Math.abs(p.x - x) < distance && Math.abs(p.y - y) < distance);
  for (const item of out) {
    const { x, y } = item;
    const prop = MERU_PROP_FRAMES[item.frame]!;
    if (item.twinShadow === 'tree') {
      if (near(prop, x, y, 4)) item.frame = MERU_PROP_FRAMES.indexOf(prop === 'juniper' ? 'shade-tree' : 'juniper');
      item.spanTiles = Math.min(1.85, Math.max(.95, item.spanTiles!));
    } else if (prop === 'boulders') {
      if (near(prop, x, y, 4)) item.frame = MERU_PROP_FRAMES.indexOf('talus');
      item.twinShadow = 'outcrop';
    } else if (prop === 'verge' && (wet.has(pointKey(item)) || near(prop, x, y, 3))) {
      // Leave quiet ground between the old isolated grass tufts.
      continue;
    }
    accents.push(item);
  }
  out.length = 0;
  out.push(...accents);

  // Dress the toe of a mass, never the middle of a walking lane. Small
  // grasses can repeat within a clump, but the larger profile changes.
  function cluster(x: number, y: number, rocky: boolean, spread: number, side: number) {
    const roll = tileHash(world.seed, Math.floor(x), Math.floor(y), 'meru-understory');
    const scale = .62 + (roll & 3) * .075;
    for (let i = 0; i < 2 + (roll >> 3 & 1); i++) {
      const px = x + side * spread * (i === 0 ? -.16 : i * .39 + (roll >> 5 & 3) * .06);
      const py = y + (i === 1 ? -.17 : .11) + (roll >> (8 + i * 2) & 3) * .067;
      const tile = world.tiles[Math.floor(py)]?.[Math.floor(px)];
      if (!clearance(tile) || wet.has(pointKey(tile)) || forecourt.has(pointKey(tile))) continue;
      if (occupied.has(pointKey(tile)) && !out.some(p => p.x === tile.x && p.y === tile.y && p.name === 'meru:verge')) continue;
      const stone = rocky && i === 0 && !near('talus', tile.x, tile.y, 3);
      if (place(stone ? 'talus' : 'verge', px, py, scale * (stone ? 1.31 : .86 - i * .155))) {
        accents.push(out[out.length - 1]!);
      }
    }
  }
  function support(sheet: 'meruCargo' | 'meruRack' | 'meruKitchen' | 'meruTent', x: number, y: number, width: number) {
    const item = piece('verge', x, y, width);
    const tile = world.tiles[item.y]?.[item.x];
    if (!clearance(tile) || wet.has(pointKey(tile))) return;
    out.push({ ...item, sheet, frame: 0, name: 'meru:' + sheet.slice(4).toLowerCase(),
      twinShadow: sheet === 'meruKitchen' || sheet === 'meruTent' ? 'wall' : 'contact' });
    occupied.add(pointKey(tile));
  }
  // The grade change reads as a continuous stone tread. Dress the two
  // shoulders separately so the walker can pass between the crowns.
  const mouth = MERU_GATE.x + .5;
  for (const [i, dx] of [0, -.18].entries()) {
    const row = MERU_GATE.y + i;
    out.push({ ...piece('tread', mouth + dx, row + .98, i ? .51 : .59),
      name: i === 0 ? 'meru:passage' : 'meru:approach', depth: depthFor(row, ROW_SLOT.underfoot) });
  }
  const fringe: Spec[] = [
    ['shade-tree', 21.13, 25.47, 1.68], ['juniper', 22.93, 25.05, 1.14],
    ['juniper', 22.14, 26.13, 1.37], ['shade-tree', 23.26, 26.72, 1.67],
    ['juniper', 25.48, 25.89, 1.25], ['shade-tree', 26.64, 25.45, 1.44],
    ['boulders', 22.63, 27.05, .85], ['verge', 23.32, 27.19, .47],
    ['verge', 25.27, 26.16, .49], ['verge', 22.08, 27.33, .34],
    ['fronds', 22.24, 27.16, .61], ['pebbles', 23.52, 27.57, .36],
    ['verge', 25.34, 28.04, .46], ['verge', 21.49, 28.1, .52],
    ['fronds', 22.75, 26.81, .63], ['pink', 23.63, 26.72, .33],
    ['verge', 27.74, 27.94, .44], ['boulders', 21.22, 27.59, .7]
  ];
  for (const [prop,x,y,span] of fringe) {
    const item = piece(prop,x,y,span);
    if (!clearance(world.tiles[item.y]?.[item.x]) || wet.has(pointKey(item)) ||
        forecourt.has(pointKey(item))) continue;
    // Decorative overhangs do not own solid gathering keys.
    out.push({ ...item, name: 'meru:fringe-' + prop,
      twinShadow: prop === 'shade-tree' || prop === 'juniper' ? 'wall' : 'contact' });
  }
  // A loading edge facing the platform, then the cook's working side and
  // drying rack. Keep the camp entrance and the line to the platform open.
  support('meruCargo', station.x + 1.23, station.y + .91, .45);
  support('meruKitchen', base.x + 3.06, base.y + 1.94, 1.85);
  support('meruRack', base.x + 4.48, base.y + 1.5, .66);
  for (const [dx, dy] of [[-3.02, 1.74], [-2.22, -.44], [-3.28, -.38]] as const) {
    const x = base.x + dx, y = base.y + dy;
    const tile = world.tiles[Math.floor(y)]?.[Math.floor(x)];
    if (!clearance(tile) || occupied.has(pointKey(tile))) continue;
    support('meruTent', x, y, 1.08);
    break;
  }
  cluster(station.x + 2.29, station.y + .94, false, 1.4, 1);
  cluster(base.x - 2.83, base.y + .83, true, 1.08, -1);
  cluster(base.x + 4.55, base.y - .4, false, 1.38, 1);
  cluster(clearing.x - 2.6, clearing.y + 1.02, false, 1.5, -1);
  cluster(shelf.x - 2.65, shelf.y + 1.86, false, .88, 1);
  cluster(shelf.x + 2.92, shelf.y + 2.39, true, 1.55, 1);
  // Moss follows the sheltered flank. Keep the middle of the eastern
  // clearing available for the expedition's own shelters and companions.
  const wood = MERU_CLEARINGS[1];
  const shade = bases.poi_meru_east_habitat;
  const scar = bases.poi_meru_north_lookout;
  cluster(wood.x + 2.48, wood.y - .83, false, 1.7, 1);
  cluster(wood.x - 1.62, wood.y + 2.4, false, 1.08, -1);
  cluster(shade.x + 2.75, shade.y - .48, false, 1.35, 1);
  cluster(shade.x - 1.43, shade.y + 1.77, true, .96, -1);
  // Loose spoil follows the lip, with a gap for the sightline. Add no
  // new solid keys to the saved gathering footprint.
  for (const [dx, dy, span] of [[-1.6, -.62, 1.35], [.24, -.77, 1.75], [1.6, -.33, .86]] as const) {
    const lip = piece('scar-ledge', scar.x + dx, scar.y + dy, span);
    if (clearance(world.tiles[lip.y]?.[lip.x]) && !occupied.has(pointKey(lip))) {
      out.push({ ...lip, twinShadow: 'outcrop' });
    }
  }
  cluster(scar.x - 2.42, scar.y + .75, true, 1.44, -1);
  cluster(scar.x + 2.8, scar.y + 1.34, true, 1.27, 1);
  // Fans collect along the lower side of the ridge, tapering away
  // from the cliff. Let the shelf in front of the plant stay bare.
  for (const row of world.tiles.slice(shelf.y - 4, shelf.y + 3)) {
    for (const tile of row.slice(shelf.x - 5, shelf.x + 5)) {
      const { x, y } = tile;
      if (!isFace(tile, world.tiles[y + 1]?.[x]) || (x && isFace(row[x - 1]!, world.tiles[y + 1]?.[x - 1]))) continue;
      cluster(x + .28, y + 1.24, true, 1.26, -1);
    }
  }
  // Use the local normal at each bend. The inside bank collects gravel,
  // with a root clump on the opposite bank. Leave the ford underfoot.
  for (const [i, tile] of runoff.entries()) {
    if (tile.road) {
      out.push({ ...piece('steps', tile.x + .5, tile.y + .82, .61),
        name: 'meru:ford', depth: depthFor(tile.y, ROW_SLOT.underfoot) });
      continue;
    }
    const prev = runoff[i - 1] ?? tile, next = runoff[i + 1] ?? tile;
    const dx = next.x - prev.x, dy = next.y - prev.y;
    const bend = dx !== 0 && dy !== 0;
    const end = !i || i === runoff.length - 1;
    if (!end && !bend && tileHash(world.seed, tile.x, tile.y, 'brook-edge') % 4) continue;
    const side = end || dx < 0 ? -1 : 1;
    const offset = side * .68 / Math.hypot(dx, dy);
    cluster(tile.x + .5 + dy * offset, tile.y + .48 - dx * offset, end || bend, .84, side);
  }
  // Keep the tool counter below the storehouse sill. Preserve the
  // original occupied tile and depth for every alternate court layout.
  for (const item of out) {
    if (item.name === 'meru:workbench') item.spanTiles = 1.04;
    if (item.name === 'meru:shade-tree' && item.x === 29 && item.y === 26) {
      item.offset = { x: .42, y: -.25 };
      item.spanTiles = 1.31;
    }
  }
  // Dress the west lip after resolving the old solid sites. Keep the
  // authored fire in the east if a different bake puts a road on the lip.
  const hearth = out.find(p => p.name === 'meru:hearth' && p.x === 25 && p.y === 29);
  if (hearth) {
    const west = piece('hearth', 22.66, 27.98, .64);
    const seat = piece('log', 21.88, 27.91, .81);
    if (clearance(world.tiles[seat.y]?.[seat.x]) && !wet.has(pointKey(seat)) &&
        clearance(world.tiles[west.y]?.[west.x]) && !wet.has(pointKey(west)) &&
        !out.some(p => p.x === west.x && p.y === west.y && p.twinShadow === 'house')) {
      Object.assign(hearth, west);
      out.push({ ...seat, twinShadow: 'contact' });
    }
  }

  // Small groups follow the existing trees, never extending their blocking
  // footprint. A seeded choice of understory keeps the two camps distinct.
  for (const tree of accents.filter(p => p.twinShadow === 'tree')) {
    const { x, y } = tree;
    const roll = tileHash(world.seed, x, y, 'meru-fern-bank');
    const side = roll % 2 ? 1 : -1;
    for (const [i, prop] of (['fronds', roll % 3 ? 'pebbles' : 'pink'] as const).entries()) {
      const bank = piece(prop, x + .5 + side * (.41 + i * .43), y + .9 + i * .16, i ? .34 : .64);
      if (!clearance(world.tiles[bank.y]?.[bank.x]) || forecourt.has(pointKey(bank)) ||
          wet.has(pointKey(bank)) || (occupied.has(pointKey(bank)) && pointKey(bank) !== pointKey(tree))) continue;
      out.push({ ...bank, depth: depthFor(bank.y, ROW_SLOT.underfoot) });
    }
  }
  return out;
}
