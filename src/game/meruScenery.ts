import { MERU_BASE_CAMP } from '../content/meru';
import { band } from '../world/classify';
import { inMeruStationReserve, MERU_CLEARINGS, MERU_PROFILE } from '../world/meruFoothills';
import { meruGrade } from '../world/meruTraversal';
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
      const from = x++;
      while (x < row.length && x - from < 4 && isFace(row[x]!, lower?.[x])) x++;
      const count = x - from;
      const center = from + count / 2;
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
  ['shelter', 21.55, 28.35, 1.32], ['hearth', 25.82, 29.46, 1.08], ['juniper', 20.85, 27.33, 1.53],
  ['shade-tree', 29.28, 26.77, 1.68], ['verge', 21.15, 26.23, .47], ['verge', 28.83, 29.01, .56],
  ['pale-ledge', 7.58, 14.03, 2.22], ['boulders', 10.65, 13.5, .97], ['boulders', 7.1, 15.78, 1.22],
  ['pale-ledge', 11.21, 15.93, 1.63], ['verge', 9.96, 15.81, .44], ['verge', 6.51, 13.38, .50],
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
  // Dress the edges last. Low atlas fragments have no collision footprint and must
  // never move a tree, crowd a companion slot or draw a false cliff across a trail.
  const skirts: Spec[] = [
    // Approach, work yard and the near bank south of the clearing.
    ['talus', 26.87, 32.44, 1.58], ['verge', 25.71, 32.74, 1.04],
    ['verge', 26.75, 33.08, .87], ['moss-ledge', 27.67, 31.9, 1.38],
    ['verge', 27.22, 28.84, .78], ['verge', 22.56, 27.65, .83],
    ['moss-ledge', 11.78, 26.93, 1.58], ['verge', 12.75, 27.06, .87],
    ['verge', 14.88, 26.8, .94], ['verge', 10.28, 23.88, .72],
    // Broken rock runs down the slope below the pale shelf.
    ['talus', 6.57, 14.56, 1.16], ['verge', 7.9, 16.15, .72],
    ['talus', 12.69, 15.83, 1.21], ['verge', 12.34, 14.82, .65],
    ['verge', 25.55, 30.82, .83], ['talus', 26.55, 30.47, .84],
    ['verge', 26.1, 30.6, .5], ['verge', 22.3, 29.68, .74],
    ['talus', 20.48, 29.62, 1.05], ['verge', 20.95, 29.84, .66],
    ['verge', 12.31, 26.08, .68], ['talus', 10.35, 25.49, 1.27],
    ['talus', 7.45, 14.55, .98], ['verge', 8.17, 14.62, .55],
    ['talus', 11.64, 16.48, 1.27], ['verge', 10.88, 16.35, .64]
  ];
  for (const [prop, x, y, width] of skirts) {
    if (!occupied.has(`${Math.floor(x)},${Math.floor(y)}`)) place(prop, x, y, width);
  }
  for (const row of world.tiles) for (const tile of row) {
    const { x, y } = tile;
    if (x >= base.x || y < bases.poi_meru_west_habitat.y || y > base.y || !tile.road) continue;
    const hash = tileHash(world.seed, x, y, 'path-shoulder');
    if (hash % 5 === 0) continue;
    const side = hash % 2 ? 1 : -1;
    const horizontal = row[x - 1]?.road || row[x + 1]?.road;
    const col = horizontal ? x : x + side, bank = horizontal ? y + side : y;
    if (occupied.has(`${col},${bank}`)) continue;
    place(y < 21 && hash % 4 ? 'talus' : 'verge', col + .32 + hash % 7 * .06, bank + .56 + hash % 6 * .07, .55 + hash % 5 * .1);
    // A second, lower row follows the contour rather than the tile centre.
    const outer = horizontal ? col : col + side, edge = horizontal ? bank + side : bank;
    if (hash % 3 && y >= 20 && !occupied.has(`${outer},${edge}`)) {
      place('verge', outer + .32, edge + .87, .7 + hash % 4 * .13);
    }
  }
  // Dress the saved anchors only after the old clearance pass. The fields
  // below are painted surfaces, never new obstructions or water crossings.
  const bend = MERU_CLEARINGS[0];
  const shelf = bases.poi_meru_west_habitat;
  const hearth = out.find(p => p.name === 'meru:hearth' && p.x === base.x + 1 && p.y === base.y + 1);
  if (hearth) {
    hearth.sheet = 'meruKitchen';
    hearth.spanTiles = 2.9;
    hearth.offset = { x: 1.03, y: .36 };
    hearth.depth = depthFor(base.y, ROW_SLOT.underfoot);
  }
  out.push({
    sheet: 'meruBrook', frame: 0, name: 'meru:brook', x: bend.x + 3, y: bend.y,
    offset: { x: -.36, y: 1.7 }, spanTiles: 5, depth: depthFor(bend.y - 2, ROW_SLOT.underfoot)
  }, {
    // Keep the shelf lip below the stalks and the face visible above the dock.
    sheet: 'meruShelf', frame: 0, name: 'meru:granite', x: shelf.x, y: shelf.y + 1,
    offset: { x: -.42, y: 1.52 }, spanTiles: 4.34, depth: depthFor(shelf.y, ROW_SLOT.underfoot)
  });
  // Retire the small ledges and loose fragments covered by these connected banks.
  return out.filter(p => {
    if (p.name !== 'meru:talus' && p.name !== 'meru:verge') return true;
    return !(p.x >= bend.x + 1 && p.x <= bend.x + 5 && p.y >= bend.y && p.y <= bend.y + 2) &&
      !(p.x >= shelf.x - 2 && p.x <= shelf.x + 1 && p.y > shelf.y && p.y <= shelf.y + 3);
  });
}
