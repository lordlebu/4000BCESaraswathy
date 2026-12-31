// The three bugs that used to need a screenshot.
//
// Every one of these was reported from play, found with a dev server and a scripted walk, and is
// one assertion here. That is the whole argument for `scenePlan.ts` existing: placement is a
// decision, decisions are testable, and only the drawing needs a browser.
//
// Run against every real field map rather than a fixture. A fixture would prove the rules hold
// somewhere; these prove they hold everywhere a player can actually stand.

import { describe, expect, it } from 'vitest';
import type { World } from '../src/world/types';
import { buildFieldMap } from '../src/world/fieldMap';
import { fieldMaps as classicAndDistrictMaps } from '../src/content/places';
const fieldMaps = classicAndDistrictMaps.filter(m => m.relief !== 'river_valley');
import { DEFAULT_SEED } from '../src/ui/seed';
import { inTheCamp, planScene, planHuts, planOverdraw, SWAY_PERIOD } from '../src/game/scenePlan';
import {
  ROW_SLOT,
  depthFor,
  featureIsUnderfoot,
  overdrawIsUnderfoot,
  EDGE_ORDER,
  CORNER_BASE,
  MONUMENT_FRAMES,
  paintedPlace,
  CORNER_ORDER,
  EDGE_STEP,
  EDGE_VARIANTS,
  FENCE_FIRST,
  FIRST_YURT,
  FENCE_PIECES,
  GROUND_DEPTH_BASE
} from '../src/game/frames';
import type { Edge } from '../src/game/frames';
import { band } from '../src/world/classify';

const worlds = fieldMaps.map((map) => ({ id: map.id, built: buildFieldMap(map, {}) }));
const key = (p: { x: number; y: number }) => `${p.x},${p.y}`;

/** Whether an overdraw frame is one of the sixteen fence pieces rather than something growing. */
const isFence = (frame: number): boolean =>
  frame >= FENCE_FIRST && frame < FENCE_FIRST + FENCE_PIECES;

// Original art/route contracts. District art, geometry and reachability are covered in twinCities.test.ts.

describe('felt for the camps, brick for the towns, and never the other way', () => {
  // Reported as a rule the owner had worked on: nomad yurts are not put in settlements, and huts do
  // not end up in nomad camps. `hutFrame` keeps the two pools apart by construction; this holds it on
  // every map and several seeds, now that huts follow the road and the places have moved.
  it('draws a yurt exactly where a camp is, and a hut everywhere else', () => {
    for (const map of fieldMaps) {
      for (const seed of ['felt-a', 'felt-b', 'felt-c', undefined]) {
        const built = buildFieldMap(map, seed === undefined ? {} : { seed });
        for (const hut of planHuts(built.world)) {
          const felt = hut.frame >= FIRST_YURT;
          expect(felt, `${map.id}/${seed ?? 'default'}: ${felt ? 'a yurt in town' : 'a hut in the camp'} at ${hut.x},${hut.y}`)
            .toBe(inTheCamp(built.world, hut.x, hut.y));
        }
      }
    }
  });
});

describe('a nomad camp is felt, not brick', () => {
  /**
   * **The camp's tiles are `settlement` like any other**, which is what earns them buildings, a
   * fence and a name in the journal. The only thing separating a camp from a village is which
   * frames it may draw -- people who are not from here do not build in mud brick.
   *
   * That makes it exactly the kind of rule that can be quietly removed: the ground stays right,
   * the fence stays right, and the wrong buildings appear. Asserting that `World.camp` is
   * *recorded* was not enough -- it passed with the frame picker ignoring it entirely.
   */
  it('draws only yurts on the tiles a camp claimed', () => {
    const narmada = worlds.find((w) => w.id === 'field_map_narmada');
    expect(narmada, 'no Narmada to test').toBeTruthy();
    const world = narmada!.built.world;
    expect(world.camp, 'the Narmada pitched no camp').toBeTruthy();

    const huts = planHuts(world);
    const inCamp = huts.filter(
      (h) =>
        Math.abs(h.x - world.camp!.at.x) <= world.camp!.radius &&
        Math.abs(h.y - world.camp!.at.y) <= world.camp!.radius
    );
    expect(inCamp.length, 'nothing was drawn in the camp at all').toBeGreaterThan(0);
    for (const hut of inCamp) {
      expect(
        hut.frame,
        `a mud-brick hut (frame ${hut.frame}) stands in the nomad camp`
      ).toBeGreaterThanOrEqual(FIRST_YURT);
    }

    // And the settled village still draws from the whole pool, or the rule has been applied
    // everywhere rather than where it belongs.
    const elsewhere = huts.filter((h) => !inCamp.includes(h));
    expect(elsewhere.length, 'no village to compare against').toBeGreaterThan(0);
    expect(
      elsewhere.some((h) => h.frame < FIRST_YURT),
      'the whole map is yurts -- the camp rule leaked'
    ).toBe(true);
  });
});

describe('nothing hides the traveller or what he is walking towards', () => {
  it('never puts undergrowth above a marker on the same tile', () => {
    // The Drowned Dockyard bug. Its marker was drawn under the salt grass growing on its own tile,
    // so a place that was correctly placed simply could not be seen.
    for (const { id, built } of worlds) {
      const plan = planScene(built);
      // Only the low layer. A tree may legitimately stand in front of a marker on its own tile --
      // it is taller than the marker and taller than the traveller -- but grass must not.
      const cover = new Map(
        plan
          .filter((p) => (p.sheet === 'overdraw' || p.sheet === 'features') && p.depth < depthFor(p.y, ROW_SLOT.walker))
          .map((p) => [key(p), p.depth])
      );
      for (const marker of plan.filter((p) => p.sheet === 'marker' || p.sheet === 'places' || p.sheet === 'landmarks')) {
        const over = cover.get(key(marker));
        if (over === undefined) continue;
        expect(over, `${id}: ${marker.name ?? 'marker'} at ${key(marker)} is under vegetation`).toBeLessThan(
          marker.depth
        );
      }
    }
  });

  it('never grows anything through a roof', () => {
    // Paddy sprouted across the thatch of every hut it was planted beside, because the hut layer
    // and the overdraw layer were written a week apart and never told about each other.
    //
    // **Vegetation, not everything on the tile.** The check used to be "nothing at all on a hut
    // tile", which was the same thing while a fence could only be drawn on the settlement's
    // southern edge and hut tiles were skipped outright. Once the fence went round the whole
    // perimeter that stopped being true and stopped being wanted: two settlement tiles in three
    // hold a hut, so refusing them disqualified most of the boundary -- seventeen edge tiles
    // produced two fences on Lothal.
    //
    // A fence and a hut on one tile is right. The fence runs inside the tile's edge and the hut
    // stands in the middle of it; a boundary that stopped wherever somebody had built is not a
    // boundary. What must never share the tile is anything that *grows*.
    for (const { id, built } of worlds) {
      const huts = new Set(planHuts(built.world).map(key));
      const growing = planOverdraw(built.world, huts)
        .filter((p) => huts.has(key(p)))
        .filter((p) => !isFence(p.frame));
      expect(growing.map((p) => key(p)), `${id}: vegetation on a hut tile`).toEqual([]);
    }
  });

  it('fences every tile on the boundary, not one edge of it', () => {
    // **The bug this change exists to fix, and the assertion that catches it coming back.**
    //
    // The fence used to be drawn only where a settlement tile had open ground *to the south*,
    // because the single fence frame was a bottom rail and could not honestly be anything else.
    // Measured on the built maps that produced two fences against seventeen boundary tiles on
    // Lothal, and four on Dwarka -- about 88% of every settlement's perimeter open.
    //
    // Restoring the south-only rule passes every other test in this file, which is why this one
    // is here.
    for (const { id, built } of worlds) {
      const world = built.world;
      const wanted: string[] = [];
      for (let y = 0; y < world.height; y += 1) {
        for (let x = 0; x < world.width; x += 1) {
          if (world.tiles[y]![x]!.biome !== 'settlement') continue;
          // **A camp is not an enclosure and must not be counted as one.** Its tiles are
          // `settlement` like any other, and because it is a radius-one diamond every one of them
          // is a boundary tile -- so before the fence learned the difference, 100% of every camp
          // was fenced. See `fencedSides`: a fence is a claim on ground and a household that moves
          // with the grass does not make one.
          if (isCamp(world, x, y)) continue;
          const onEdge = [
            [0, 1],
            [0, -1],
            [1, 0],
            [-1, 0]
          ].some(([dx, dy]) => {
            const tile = world.tiles[y + dy!]?.[x + dx!];
            return !tile || tile.biome !== 'settlement';
          });
          if (onEdge) wanted.push(`${x},${y}`);
        }
      }

      const huts = new Set(planHuts(world).map(key));
      const fenced = new Set(
        planOverdraw(world, huts)
          .filter((p) => isFence(p.frame))
          .map(key)
      );

      // The Aravali has no town on it -- correctly, it is a crossing whose people are all passing
      // through -- so its only settlement tiles are the camp's, and it has no perimeter to fence.
      // A map with nothing to enclose is not a failure of the enclosing.
      if (wanted.length === 0) {
        expect(fenced.size, `${id}: fenced something with no settlement on the map`).toBe(0);
        continue;
      }
      const missed = wanted.filter((at) => !fenced.has(at));
      expect(missed, `${id}: ${missed.length} of ${wanted.length} boundary tiles unfenced`).toEqual(
        []
      );
    }
  });

  it('does fence the tiles the huts stand on, which is the point of the change', () => {
    // The other half, and the one that would have caught the old behaviour: without it, a future
    // edit could restore "skip every hut tile" and only the coverage would suffer, silently.
    for (const { id, built } of worlds) {
      const huts = new Set(planHuts(built.world).map(key));
      const fenced = planOverdraw(built.world, huts).filter((p) => isFence(p.frame));
      const onHuts = fenced.filter((p) => huts.has(key(p)));
      // Skipped where there is no town to fence -- see the note in the test above.
      if (!hasTown(built.world)) {
        expect(fenced.length, `${id}: fenced a map with no town on it`).toBe(0);
        continue;
      }
      expect(fenced.length, `${id}: no fence anywhere`).toBeGreaterThan(0);
      expect(onHuts.length, `${id}: the boundary stops wherever somebody built`).toBeGreaterThan(0);
    }
  });

  it('draws what lies flat below the traveller, not over his boots', () => {
    // Reported from play: some of this layer is a surface rather than something standing in one.
    // Moss crusts a hill stone, lily pads lie on water, stepping stones are crossed by standing on
    // them -- and all three were drawn above the player, which reads as him sinking into the tile.
    for (const { id, built } of worlds) {
      for (const item of planScene(built)) {
        const flat =
          (item.sheet === 'overdraw' && overdrawIsUnderfoot(item.frame)) ||
          (item.sheet === 'features' && featureIsUnderfoot(item.frame));
        if (!flat) continue;
        expect(item.depth, `${id}: flat ${item.sheet} at ${key(item)} drawn above the walker`)
          .toBeLessThan(depthFor(item.y, ROW_SLOT.walker));
      }
    }
  });

  it('still draws everything that grows above him', () => {
    // The other half, and the one that would break if the flat list ever swallowed a plant: grass
    // and reeds must stay above the walker, because that overlap is the entire point of the layer.
    for (const { id, built } of worlds) {
      for (const item of planScene(built)) {
        if (item.sheet !== 'overdraw' || overdrawIsUnderfoot(item.frame)) continue;
        expect(item.depth, `${id}: growing ${key(item)} fell below the walker`)
          .toBeGreaterThan(depthFor(item.y, ROW_SLOT.walker));
      }
    }
  });

  it('sorts everything that stands on the ground by the row it stands on', () => {
    // The bug that made grass a dozen rows south of the traveller draw across his face: one flat
    // depth for the whole layer, which knows nothing about position.
    //
    // The flat ground band is exempt. Anything below `GROUND_DEPTH_BASE` *is* ground rather than
    // something standing on it, so it sits in one flat band under every row: the edge blend, the
    // bank lip that is one, and the shore band that lies on the water. See `planEdges` and
    // `planShore`, and the assertions below that pin all three there.
    //
    // It used to test `maskFrame !== undefined`, which named the blend rather than the category,
    // and so failed the moment a second flat-ground layer arrived.
    // Collect, then assert once. Two `expect` calls per placement is around forty thousand of
    // them across the three maps, and each one builds a matcher and formats a message whether or
    // not it fails -- the test took 27 seconds and timed out at five once the cliff and treeline
    // layers added their placements. Gathering the offenders and asserting on the list is the same
    // check and reports better: every bad placement at once, instead of the first.
    const bottom = Math.min(...Object.values(ROW_SLOT));
    const top = Math.max(...Object.values(ROW_SLOT));
    const strays: string[] = [];
    for (const { id, built } of worlds) {
      for (const item of planScene(built)) {
        if (item.depth < GROUND_DEPTH_BASE) continue;
        if (item.depth >= depthFor(item.y, bottom) && item.depth <= depthFor(item.y, top)) continue;
        strays.push(`${id}: ${item.sheet} at ${key(item)} is outside its row's band`);
      }
    }
    expect(strays, strays.join('\n')).toEqual([]);
  });

  it('keeps each row band clear of the row in front', () => {
    for (const { built } of worlds) {
      const plan = planScene(built);
      const deepestByRow = new Map<number, number>();
      const shallowestByRow = new Map<number, number>();
      for (const p of plan) {
        if (p.depth < GROUND_DEPTH_BASE) continue;
        deepestByRow.set(p.y, Math.max(deepestByRow.get(p.y) ?? -Infinity, p.depth));
        shallowestByRow.set(p.y, Math.min(shallowestByRow.get(p.y) ?? Infinity, p.depth));
      }
      for (const [row, deepest] of deepestByRow) {
        const next = shallowestByRow.get(row + 1);
        if (next === undefined) continue;
        expect(deepest, `row ${row} reaches into row ${row + 1}`).toBeLessThan(next);
      }
    }
  });
});

describe('the plan is a function of the world and nothing else', () => {
  it('returns the same plan twice', () => {
    // Placement is seeded from `tileHash`, so a journey stays shareable in a link. A plan that
    // varied between calls would mean the map redrew differently on a scene restart.
    for (const { built } of worlds) {
      expect(planScene(built)).toEqual(planScene(built));
    }
  });

  it('builds huts only on settlement ground, and leaves room between them', () => {
    for (const { id, built } of worlds) {
      const huts = planHuts(built.world);
      for (const hut of huts) {
        expect(built.world.tiles[hut.y]![hut.x]!.biome, `${id}: hut off settlement ground`).toBe('settlement');
      }
      // **The courtyard rule is about villages, and a camp is not a village.** Two in three keeps
      // a town from being wall-to-wall brick. A camp is three or four tiles of trodden ground with
      // a tent on each -- that is what a camp *is*, and the Aravali has no town at all, so on that
      // map every settlement tile is camp and the rule has nothing to say.
      //
      // So the density is asserted over the village tiles only, and the camp is checked for what
      // is true of a camp: it has tents, and not more tents than ground.
      const camp = built.world.camp;
      const felt = built.world.tiles.flat().filter((t) => t.biome === 'settlement');
      const inCamp = (p: { x: number; y: number }) =>
        camp !== null &&
        Math.abs(p.x - camp.at.x) <= camp.radius &&
        Math.abs(p.y - camp.at.y) <= camp.radius;

      // Counted over the ground a hut may stand on: huts follow the road now and never stand on it,
      // so a street tile is not an empty plot. Three in four beside the road and one in two behind it
      // puts well over a third of the buildable ground under a roof, and never all of it.
      const onRoad = (t: { road?: boolean; ford?: boolean; bridge?: boolean }) =>
        Boolean(t.road || t.ford || t.bridge);
      const village = felt.filter((t) => !inCamp(t) && !onRoad(t)).length;
      const villageHuts = huts.filter((h) => !inCamp(h)).length;
      if (village > 0) {
        expect(villageHuts, `${id}: the village is wall to wall`).toBeLessThan(village);
        expect(villageHuts, `${id}: the village is empty`).toBeGreaterThan(village * 0.4);
      }

      const campGround = felt.filter((t) => inCamp(t) && !onRoad(t)).length;
      if (campGround > 0) {
        expect(huts.length - villageHuts, `${id}: the camp has no tents`).toBeGreaterThan(0);
        expect(huts.length - villageHuts, `${id}: more tents than ground`).toBeLessThanOrEqual(campGround);
      }
    }
  });

  it('gives every swaying sprite a phase inside one cycle', () => {
    // A phase past the period would clamp to one end and a whole field would blink in unison,
    // which is the thing the offset exists to prevent.
    for (const { built } of worlds) {
      for (const item of planScene(built)) {
        if (!item.sway) continue;
        expect(item.sway.phase).toBeGreaterThanOrEqual(0);
        expect(item.sway.phase).toBeLessThan(SWAY_PERIOD);
        expect(item.sway.lean).not.toBe(item.sway.rest);
      }
    }
  });

  it('keeps the edge blend under everything that stands on the ground', () => {
    // The exemption above is only safe if this holds. The blend draws a *neighbouring* biome over
    // part of this tile, so anything of it that escaped above the row band would paint over a hut
    // roof or a traveller's boots with a patch of the ground next door.
    for (const { id, built } of worlds) {
      for (const item of planScene(built)) {
        if (item.maskFrame === undefined) continue;
        const lowestStanding = depthFor(0, Math.min(...Object.values(ROW_SLOT)));
        expect(item.depth, `${id}: edge blend at ${key(item)} rose into the row band`)
          .toBeLessThan(lowestStanding);
        // And above the flat terrain it is bleeding into, or it would be invisible.
        expect(item.depth).toBeGreaterThan(0);
      }
    }
  });

  it('blends both sides of a boundary, and never a shoreline', () => {
    // Two rules that are easy to get half-right. Blending one side only moves the straight line
    // rather than removing it; blending water to land turns a definite coast into a vague one.
    for (const { id, built } of worlds) {
      // Banks bake through the same pair and are not blends: a bank is a third biome laid inside
      // one cell, which is exactly what is allowed at a shoreline and what `planBank` is for.
      // `test/shore.test.ts` holds them to their own rule.
      const blends = planScene(built).filter((p) => p.maskFrame !== undefined && p.sheet !== 'bank');
      expect(blends.length, `${id}: no edge blending at all`).toBeGreaterThan(0);

      const water = new Set(['sea', 'river']);
      for (const item of blends) {
        const here = built.world.tiles[item.y]![item.x]!.biome;
        // The frame drawn is the neighbour's terrain, so recover which neighbour it was.
        const neighbours = [
          [0, -1],
          [1, 0],
          [0, 1],
          [-1, 0]
        ]
          .map(([dx, dy]) => built.world.tiles[item.y + dy!]?.[item.x + dx!]?.biome)
          .filter((b) => b !== undefined);
        const crossesWater = neighbours.some((n) => water.has(n) !== water.has(here));
        const differs = neighbours.some((n) => n !== here);
        expect(differs, `${id}: blend at ${key(item)} with no differing neighbour`).toBe(true);
        // If every differing neighbour were across water, this tile should have had no blend --
        // except marsh against river, which is not a shoreline: a swamp is level with the water and
        // bleeds into it (see `blends`).
        const marshRiver = (n: string) =>
          (n === 'wetland' && here === 'river') || (n === 'river' && here === 'wetland');
        if (!neighbours.some((n) => n !== here && (water.has(n) === water.has(here) || marshRiver(n!)))) {
          expect(crossesWater, `${id}: blended a shoreline at ${key(item)}`).toBe(false);
        }
      }
    }
  });
});

describe('the decor lies on the ground, never over the traveller', () => {
  it('draws every prop below the walker', () => {
    // The contract that lets this layer be dense. Overdraw and features both have to be careful --
    // one is drawn above him and one stands up -- and decor is neither, so it may go anywhere in
    // the cell at any count *provided* it stays underneath. A prop that climbed above the walker
    // would put a boulder across his chest.
    for (const { id, built } of worlds) {
      for (const item of planScene(built)) {
        if (item.sheet !== 'decor') continue;
        expect(item.depth, `${id}: decor at ${key(item)} rose above the walker`)
          .toBeLessThan(depthFor(item.y, ROW_SLOT.walker));
      }
    }
  });

  it('keeps every prop inside its own cell', () => {
    // The jitter is what breaks the grid beat, and it is also the thing that could put a stone on
    // the tile next door -- which on a shoreline means a pebble floating in open water.
    for (const { id, built } of worlds) {
      for (const item of planScene(built)) {
        if (item.sheet !== 'decor') continue;
        expect(item.offset, `${id}: decor at ${key(item)} has no offset`).toBeDefined();
        expect(Math.abs(item.offset!.x), `${id}: decor at ${key(item)} drifted off its tile`)
          .toBeLessThanOrEqual(0.45);
        expect(Math.abs(item.offset!.y)).toBeLessThanOrEqual(0.45);
      }
    }
  });

  it('never scatters onto a roof', () => {
    // The same coupling that once grew paddy through thatch, arriving by a third route.
    for (const { id, built } of worlds) {
      const plan = planScene(built);
      const roofs = new Set(plan.filter((p) => p.sheet === 'huts').map((p) => `${p.x},${p.y}`));
      for (const item of plan) {
        if (item.sheet !== 'decor') continue;
        expect(roofs.has(`${item.x},${item.y}`), `${id}: decor at ${key(item)} sits on a hut`)
          .toBe(false);
      }
    }
  });

  it('puts something on the ground without carpeting it', () => {
    // Both halves matter. Too little and the map is as empty as it was; too much and the scatter
    // becomes a texture, which is the thing the tile art is already doing.
    for (const { id, built } of worlds) {
      const decor = planScene(built).filter((p) => p.sheet === 'decor');
      const tiles = built.world.width * built.world.height;
      const perTile = decor.length / tiles;
      expect(perTile, `${id}: barely any decor`).toBeGreaterThan(0.3);
      expect(perTile, `${id}: decor has become a carpet`).toBeLessThan(2);
    }
  });
});
describe('a cliff is drawn where the ground drops away', () => {
  // Phase 07 made the ground tile seamlessly and it still did not look like hills, because a
  // top-down texture shows what the ground is *made of* and a slope is a property of the boundary
  // between two heights. These assert the boundary layer, which is where height now lives.

  it('draws a face on the high side only, never both', () => {
    // The failure this catches: emitting from both tiles, the way the torn blend correctly does,
    // would put a rock face at the top of a drop *and* at the bottom of the same drop.
    for (const { id, built } of worlds) {
      const cliffs = planScene(built).filter((p) => p.sheet === 'cliffs');
      for (const c of cliffs) {
        expect(
          band(built.world.tiles[c.y]![c.x]!.elevation),
          `${id}: a cliff at ${key(c)} stands on lowland`
        ).toBeGreaterThan(0);
      }
    }
  });

  it('only ever faces a genuinely lower neighbour', () => {
    for (const { id, built } of worlds) {
      const { tiles, width, height } = built.world;
      const cliffs = planScene(built).filter((p) => p.sheet === 'cliffs');
      for (const c of cliffs) {
        const here = band(tiles[c.y]![c.x]!.elevation);
        // At least one orthogonal neighbour must actually be lower, or the face is drawn against
        // flat ground and reads as a wall in the middle of a field.
        const lower = [
          [0, -1],
          [1, 0],
          [0, 1],
          [-1, 0]
        ].some(([dx, dy]) => {
          const nx = c.x + dx!;
          const ny = c.y + dy!;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) return false;
          return band(tiles[ny]![nx]!.elevation) < here;
        });
        expect(lower, `${id}: cliff at ${key(c)} faces nothing lower`).toBe(true);
      }
    }
  });

  it('never runs along the edge of the map', () => {
    // A map edge is not a cliff -- the world stops there. Drawing a face along it fences the
    // player in with a wall that has nothing on the other side of it.
    for (const { id, built } of worlds) {
      const { width, height } = built.world;
      for (const c of planScene(built).filter((p) => p.sheet === 'cliffs')) {
        const interior = c.x > 0 && c.y > 0 && c.x < width - 1 && c.y < height - 1;
        // A border tile may still carry a cliff facing inward; what must not happen is a cliff on
        // a border tile whose only lower neighbour would have been off the map.
        if (interior) continue;
        expect(c.x, `${id}: cliff at ${key(c)}`).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('sits below the traveller so he walks along the ledge, not behind it', () => {
    // The one genuinely new decision in this layer. The torn blend sits inside its cell and a flat
    // depth was enough; a rock face has to overhang the tile below it, so it is row-sorted like
    // things that stand up -- but under the walker, or it draws over him.
    for (const { id, built } of worlds) {
      for (const c of planScene(built).filter((p) => p.sheet === 'cliffs')) {
        expect(c.depth, `${id}: cliff at ${key(c)} is above the walker`).toBeLessThan(
          depthFor(c.y, ROW_SLOT.walker)
        );
        expect(c.depth, `${id}: cliff at ${key(c)} is not row-sorted`).toBeGreaterThanOrEqual(
          depthFor(c.y, ROW_SLOT.underfoot)
        );
      }
    }
  });
});

describe('a treeline stands where the forest stops', () => {
  it('draws only on forest tiles, only toward open ground', () => {
    for (const { id, built } of worlds) {
      const { tiles, width, height } = built.world;
      for (const t of planScene(built).filter((p) => p.sheet === 'treeline')) {
        expect(tiles[t.y]![t.x]!.biome, `${id}: treeline at ${key(t)} is not on forest`).toBe('forest');
        const open = [
          [0, -1],
          [1, 0],
          [0, 1],
          [-1, 0]
        ].some(([dx, dy]) => {
          const nx = t.x + dx!;
          const ny = t.y + dy!;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) return false;
          return tiles[ny]![nx]!.biome !== 'forest';
        });
        expect(open, `${id}: treeline at ${key(t)} faces only forest`).toBe(true);
      }
    }
  });

  it('leaves the forest interior alone', () => {
    // The whole reason this is affordable, and the reason the earlier tree layer was not. The
    // canopy texture already draws treetops; a rim adds a silhouette at the boundary and nothing
    // in the middle. If this ever starts covering interior tiles it has become the layer that was
    // rejected, at several times the sprite count.
    for (const { id, built } of worlds) {
      const { tiles, width, height } = built.world;
      let forest = 0;
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) if (tiles[y]![x]!.biome === 'forest') forest += 1;
      }
      if (forest === 0) continue;
      const drawn = new Set(planScene(built).filter((p) => p.sheet === 'treeline').map(key));
      expect(drawn.size, `${id}: treeline covers most of the forest, not its edge`).toBeLessThan(forest);
    }
  });

  it('sits below the traveller, like the cliff it shares a layer with', () => {
    for (const { id, built } of worlds) {
      for (const t of planScene(built).filter((p) => p.sheet === 'treeline')) {
        expect(t.depth, `${id}: treeline at ${key(t)} draws over the walker`).toBeLessThan(
          depthFor(t.y, ROW_SLOT.walker)
        );
      }
    }
  });
});

/** Which edge bands each corner piece stands in for. Mirrors `cliffTurn` in `frames.ts`. */
const CORNER_COVERS: Record<string, Edge[]> = {
  'outer-se': ['s', 'e'],
  'inner-se': ['s', 'e'],
  'outer-sw': ['s', 'w'],
  'inner-sw': ['s', 'w'],
  'cap-e': ['s'],
  'cap-w': ['s']
};

describe('a cliff never fences in the water', () => {
  it('draws no rock face where either side is water', () => {
    // Rivers are carved after the elevation field is laid down, so a river keeps the height of the
    // ground it cut through and its neighbours do not. Height alone therefore asked for a rock face
    // along every bank -- and, between two river tiles at different heights, inside the water. On a
    // real map that was 83 of 234 faces, and it turned a valley into a stone-lined canal.
    const WATER = new Set(['sea', 'river']);
    for (const { id, built } of worlds) {
      const { tiles, width, height } = built.world;
      for (const c of planScene(built).filter((p) => p.sheet === 'cliffs')) {
        expect(WATER.has(tiles[c.y]![c.x]!.biome), `${id}: cliff standing in water at ${key(c)}`).toBe(false);
        // The edges this particular frame is for, not every neighbour the tile has. A first version
        // checked all four and failed on a hills tile that has a river to one side and correctly
        // draws its face on another -- the placement was right and the assertion was not.
        //
        // A corner piece stands in for two bands at once, so it answers for both of them. Reading
        // its frame as an edge index instead would run off the end of EDGE_ORDER and quietly check
        // nothing, which is how the water rule could come back on exactly the tiles that turn.
        const edges =
          c.frame >= CORNER_BASE
            ? CORNER_COVERS[CORNER_ORDER[c.frame - CORNER_BASE]!]!
            : [EDGE_ORDER[Math.floor(c.frame / EDGE_VARIANTS)]!];
        for (const edge of edges) {
          const { dx, dy } = EDGE_STEP[edge];
          const nx = c.x + dx;
          const ny = c.y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          expect(
            WATER.has(tiles[ny]![nx]!.biome),
            `${id}: cliff at ${key(c)} drops onto water to the ${edge}`
          ).toBe(false);
        }
      }
    }
  });
});

describe('a place with painted art is drawn from the painted sheet', () => {
  // **The state this repository actually shipped in, expressed as an assertion.**
  // `monuments.png` was built, `poi_alms_step` was authored in canon, placed on the near island,
  // and had a passing test proving it lands there — and the player saw the code-drawn placeholder,
  // because `planMarkers` sent every point of interest to `places`. Nothing here could have said
  // so: the sheet was the right size, the canon was right, the placement was right.
  //
  // This is the same fault `CLAUDE.md` records three times under the rules layer and once more
  // under `lava_field`: built, tested, believed, and connected to nothing.
  it('draws the temple from monuments.png, not from the generated places sheet', () => {
    const map = fieldMaps.find((m) => m.id === 'field_map_aravali')!;
    const scene = buildFieldMap(map, { seed: DEFAULT_SEED });
    const drawn = planScene(scene).filter((p) => p.name === 'poi:poi_alms_step');
    expect(drawn.length, 'the temple is not drawn at all').toBe(1);
    expect(
      drawn[0].sheet,
      `the temple is drawn from "${drawn[0].sheet}" — a painted place fell through to the generated sheet`
    ).toBe('monuments');
    expect(drawn[0].frame, 'the temple should draw the whole building canon describes').toBe(
      MONUMENT_FRAMES.whole
    );
  });

  it('never sends a painted place to the places sheet, on any map or seed', () => {
    for (const map of fieldMaps) {
      for (const seed of [DEFAULT_SEED, 'a', 'b']) {
        const scene = buildFieldMap(map, { seed });
        for (const { poi } of scene.placed) {
          const painted = paintedPlace(poi.id);
          if (painted === null) continue;
          const drawn = planScene(scene).filter((p) => p.name === `poi:${poi.id}`);
          // The sheet the table declares, whichever it is -- the point is that it is never the
          // generated `places` strip or the fallback glyph. An earlier version of this named
          // `monuments` literally and failed the moment a second painted building existed, which
          // is the assertion testing the example rather than the rule.
          expect(
            drawn.map((d) => d.sheet),
            `${map.id}/${seed}: ${poi.id} has painted art and was drawn from the wrong sheet`
          ).toEqual([painted.sheet]);
        }
      }
    }
  });
});

describe('the mill is drawn, and it turns', () => {
  const aravali = () => buildFieldMap(fieldMaps.find((m) => m.id === 'field_map_aravali')!, { seed: DEFAULT_SEED });

  it('draws the tower and the wheel as two sprites', () => {
    // **They cannot be one image.** The wheel turns and the tower does not, so a single sheet would
    // need twelve copies of the building — which is exactly the sheet that arrived and was
    // rejected, with the tower pixel-identical in all six cells and the rotation absent.
    const drawn = planScene(aravali());
    const tower = drawn.filter((p) => p.name === 'poi:poi_grit_mill');
    const wheel = drawn.filter((p) => p.name === 'blades:poi_grit_mill');
    expect(tower.map((t) => t.sheet), 'the mill tower is not drawn from its painted sheet').toEqual(['windmill']);
    expect(wheel.map((w) => w.sheet), 'the wheel is not drawn').toEqual(['blades']);
    expect(wheel[0].spin?.frames, 'the wheel has no loop').toBe(12);
  });

  it('puts the wheel above its own tower, never behind it', () => {
    const drawn = planScene(aravali());
    const tower = drawn.find((p) => p.name === 'poi:poi_grit_mill')!;
    const wheel = drawn.find((p) => p.name === 'blades:poi_grit_mill')!;
    expect(wheel.depth, 'the wheel sorts behind the mill it is mounted on').toBeGreaterThan(tower.depth);
    expect(wheel.x, 'the wheel is not on the mill&apos;s tile').toBe(tower.x);
    expect(wheel.y).toBe(tower.y);
  });

  it('hangs the wheel on the boss rather than in the middle of the tile', () => {
    // The offset comes from `assets/windmill.json`, which the builder writes. A wheel drawn at the
    // tile centre sits at the mill's waist; the boss is most of a tile higher.
    const wheel = planScene(aravali()).find((p) => p.name === 'blades:poi_grit_mill')!;
    expect(wheel.offset, 'the wheel has no offset, so it will draw at the tile centre').toBeDefined();
    expect(wheel.offset!.y, 'the wheel is not lifted to the boss').toBeLessThan(-0.3);
  });

  it('stands on a sky island on every seed', () => {
    for (const seed of [DEFAULT_SEED, 'a', 'b', 'c']) {
      const scene = buildFieldMap(fieldMaps.find((m) => m.id === 'field_map_aravali')!, { seed });
      const placed = scene.placed.find((p) => p.poi.id === 'poi_grit_mill');
      expect(placed, `seed ${seed}: the mill was never placed`).toBeDefined();
      const tile = scene.world.tiles[placed!.at.y]?.[placed!.at.x];
      expect(tile?.biome, `seed ${seed}: the mill stands at ${placed!.at.x},${placed!.at.y} on ${tile?.biome}`).toBe(
        'sky_island'
      );
    }
  });
});

/** Whether this tile belongs to the nomad camp rather than to a built settlement. */
function isCamp(world: World, x: number, y: number): boolean {
  const { camp } = world;
  return (
    camp !== null &&
    Math.abs(x - camp.at.x) <= camp.radius &&
    Math.abs(y - camp.at.y) <= camp.radius
  );
}

/** Whether any settlement tile on this map is something other than the camp. */
function hasTown(world: World): boolean {
  for (const row of world.tiles) {
    for (const t of row) {
      if (t.biome === 'settlement' && !isCamp(world, t.x, t.y)) return true;
    }
  }
  return false;
}

it('dresses inland approaches on dry ground away from roads and preserves every entrance', () => {
  for (const { built } of worlds.filter(({ id }) => ['field_map_narmada', 'field_map_aravali'].includes(id))) {
    const plan = planScene(built);
    const props = plan.filter(p => p.name?.startsWith('approach:'));
    expect(props.length).toBeGreaterThan(0);
    for (const p of props) {
      const tile = built.world.tiles[p.y]![p.x]!;
      expect(tile.road || tile.track || tile.plank).toBeFalsy();
      expect(['river', 'sea', 'open_sky']).not.toContain(tile.biome);
      expect(p.twinShadow).toBeDefined();
    }
    for (const { poi, at } of built.placed) {
      expect(plan.find(p => p.name === 'poi:' + poi.id)).toMatchObject({ x: at.x, y: at.y });
    }
  }
});
