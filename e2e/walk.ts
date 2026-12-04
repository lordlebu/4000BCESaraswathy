import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { walkerIdle, type WalkerState, type WalkingWindow, type WalkTile } from './walkerIdle';

// Keep the existing budget for slow terrain rendered in software.
const ARRIVAL_TIMEOUT = 12_000;
const STEP_OFFSETS = new Map<string, [number, number]>([
  ['ArrowUp', [0, -1]], ['KeyW', [0, -1]],
  ['ArrowDown', [0, 1]], ['KeyS', [0, 1]],
  ['ArrowLeft', [-1, 0]], ['KeyA', [-1, 0]],
  ['ArrowRight', [1, 0]], ['KeyD', [1, 0]]
]);

/** Require one successful step. Tests of blocked movement should press the key directly. */
export async function step(page: Page, key: string): Promise<void> {
  const offset = STEP_OFFSETS.get(key);
  if (!offset) throw new Error(`Unsupported walking key ${key}.`);
  const [dx, dy] = offset;
  const wait = { timeout: ARRIVAL_TIMEOUT, polling: 100 };
  let start: WalkerState | undefined;
  let target: WalkTile | undefined;
  try {
    start = await readWalker(page);
    await requireFieldNotes(page);
    await page.waitForFunction(walkerIdle, undefined, wait);
    start = await readWalker(page);
    if (!start) throw new Error('The walking scene lost its state before input.');
    target = { x: start.x + dx, y: start.y + dy };
    // Phaser listens on the window. The inspector reports the destination before the tween ends.
    await page.keyboard.press(key);
    await page.waitForFunction(walkerIdle, target, wait);
  } catch (error) {
    const final = await readWalker(page).catch(() => undefined);
    throw new Error(
      `Walk ${key} ${target ? `did not arrive and settle at (${target.x}, ${target.y})` : 'was not ready for input'}. ` +
      `Start ${describeWalker(start)}. Final ${describeWalker(final)}.`,
      { cause: error }
    );
  }
}

function readWalker(page: Page): Promise<WalkerState | undefined> {
  return page.evaluate(() => {
    const walker = (window as WalkingWindow).__walker?.();
    if (walker) {
      const { x, y, biome, moving, pending, queued } = walker;
      return { x, y, biome, moving, pending, queued };
    }
  });
}

function describeWalker(walker?: WalkerState): string {
  if (!walker) return 'unavailable';
  const { x, y, biome, moving, pending, queued } = walker;
  return `(${x}, ${y}), biome=${biome}, moving=${moving}, pending=${pending}, queued=${queued}`;
}

/** Keep a missing journal distinct from an unfinished step. */
async function requireFieldNotes(page: Page): Promise<void> {
  try {
    await page.locator('.journal').first().waitFor({ state: 'attached', timeout: 5_000 });
  } catch {
    throw new Error(
      `The field notes are not on the page before the step. \`.journal\` renders only while the surface ` +
        `is \`here\`, so something closed or replaced it. Visible instead: ${await surfaces(page)}.`
    );
  }
}

/**
 * Which surface is on the page, for the message above — and never a thrown error.
 *
 * This is a diagnostic, so it must not be able to fail louder than the thing it is diagnosing, and
 * on its first outing it did exactly that. When the *test* runs out of time, Playwright tears the
 * context down and then unwinds; a bare `page.evaluate` in that window throws "Target page,
 * context or browser has been closed", which replaced the real failure in the CI log with a
 * pointer to this file. The genuine problem — the fatigue walk overrunning ninety seconds — was
 * invisible underneath it.
 */
async function surfaces(page: Page): Promise<string> {
  try {
    const found = await page.evaluate(() =>
      ['.journal', '.sheet', '.arrival', '.overworld', '.ending', '.field-kit']
        .filter((sel) => document.querySelector(sel))
        .join(', ')
    );
    return found || 'nothing';
  } catch {
    return 'could not look — the page was already closed, which usually means the test itself ran out of time';
  }
}

/** Walk a fixed route and wait for the place panel it should end on. */
export async function walkTo(page: Page, keys: string[], timeout = 20_000): Promise<void> {
  for (const key of keys) await step(page, key);
  await expect(page.locator('.place')).toBeVisible({ timeout });
}

/**
 * The biome order the stored world encodes with, read out of the source -- `e2e/baked.spec.ts`
 * gives the reason: importing it drags in the canon bundle, which Playwright's loader refuses.
 */
const BIOME_CODES = [...readFileSync('src/world/bake.ts', 'utf8')
  .split('export const BIOME_CODES')[1]!
  .split('];')[0]!
  .matchAll(/'([a-z_]+)'/g)].map((m) => m[1]!);

/** Verify that a fixed walking fixture still follows a road without crossing a point of interest. */
export async function requireRoadRoute(
  page: Page, seed: string, map: string, start: WalkTile, keys: string[]
): Promise<void> {
  const baked = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null') as {
    biomes: string[];
    flags: string[];
    placed: [string, number, number][];
  } | null, `south-of-tethys-v20:world:${seed}:${map}`);
  if (!baked) throw new Error(`${map}/${seed}: no stored world to verify the road fixture`);
  let { x, y } = start;
  for (const key of [undefined, ...keys]) {
    if (key) {
      const offset = STEP_OFFSETS.get(key);
      if (!offset) throw new Error(`Unsupported walking key ${key}.`);
      x += offset[0];
      y += offset[1];
    }
    const biome = BIOME_CODES[Number.parseInt(baked.biomes[y]?.[x] ?? '', 36)];
    // The first bit of each baked tile's flags is the road flag (src/world/bake.ts).
    const road = Boolean(Number.parseInt(baked.flags[y]?.[x] ?? '', 36) & 1);
    const place = baked.placed.find(([, px, py]) => px === x && py === y);
    if (!road || !biome || !APPROACHABLE.has(biome) || place) {
      throw new Error(`${map}/${seed}: road fixture invalid at (${x}, ${y}), biome=${biome}, road=${road}, place=${place?.[0]}`);
    }
  }
}

/** Ground a walk up to a place may start on and cross: dry land, not water and not air. */
const APPROACHABLE = new Set(['plains', 'coast', 'forest', 'hills', 'settlement', 'desert', 'wetland', 'mountains', 'snow']);

/**
 * Where to stand to walk onto a place, and the two steps that get there -- read from the world the
 * game actually built, never written down.
 *
 * **Every spec that walked onto a place used to name the tile**, "two north of the Eastern Field at
 * 10,10", and a coordinate is a searched seed by another name: the day placement changed, the
 * places moved and six specs walked two steps into nothing. This boots the seed once, reads where
 * the place landed from the stored world, and picks the first side with two tiles of dry land to
 * approach over. Arrival is what opens a place, so the traveller has to step onto it rather than
 * start on it.
 */
export async function approachPlace(
  page: Page,
  seed: string,
  poiId: string,
  map = 'field_map_lothal'
): Promise<{ at: string; keys: string[] }> {
  await page.goto(`/?seed=${seed}&map=${map}`);
  await expect(page.locator('.journal h2')).toBeVisible({ timeout: 20_000 });
  const baked = await page.evaluate(
    (k) =>
      JSON.parse(localStorage.getItem(k) ?? 'null') as {
        biomes: string[];
        placed: [string, number, number][];
      } | null,
    `south-of-tethys-v20:world:${seed}:${map}`
  );
  if (!baked) throw new Error(`${map}/${seed}: no stored world to read the places from`);
  const found = baked.placed.find(([id]) => id === poiId);
  if (!found) throw new Error(`${map}/${seed}: ${poiId} was not placed`);
  const [, px, py] = found;
  const places = new Set(baked.placed.map(([, x, y]) => `${x},${y}`));
  const land = (x: number, y: number) => {
    const code = baked.biomes[y]?.[x];
    if (code === undefined || places.has(`${x},${y}`)) return false;
    return APPROACHABLE.has(BIOME_CODES[Number.parseInt(code, 36)] ?? '');
  };
  // From the north first, as the old fixtures did, then the other three sides.
  const sides: [number, number, string][] = [
    [0, -1, 'ArrowDown'],
    [-1, 0, 'ArrowRight'],
    [1, 0, 'ArrowLeft'],
    [0, 1, 'ArrowUp']
  ];
  for (const [dx, dy, key] of sides) {
    if (land(px + dx, py + dy) && land(px + 2 * dx, py + 2 * dy)) {
      return { at: `${px + 2 * dx},${py + 2 * dy}`, keys: [key, key] };
    }
  }
  throw new Error(`${map}/${seed}: no side of ${poiId} at ${px},${py} has two tiles of dry land`);
}

/** Ground that costs 1 to step onto: the quickest step there is short of a road. */
const OPEN = new Set(['plains', 'coast', 'settlement']);

const openGroundFound = new Map<string, string>();

/**
 * A tile of open, cheap ground with the same immediately east of it, found in the stored world --
 * for a spec that needs to take one ordinary step and does not care where.
 *
 * **Why it has to be cheap, measured.** `travellers.spec.ts` stood at a named tile and pressed D.
 * That tile was river until marsh stopped being eased into river, and swamp afterwards: a step of
 * cost 2 instead of 1. Under CI's software renderer the first seconds after boot run at a few
 * frames a second and Phaser caps how far a tween advances per frame, so a step's wall time scales
 * with its cost -- and the cost-2 step overran the twelve-second wait, "would not walk", on nearly
 * every run of the branch while the page itself booted exactly as fast as before (median 1.52s
 * against 1.53s, five loads each, in the CI image). Ordinary ground makes it the step it meant.
 */
export async function openGround(
  page: Page,
  seed: string,
  map = 'field_map_lothal'
): Promise<string> {
  const remembered = openGroundFound.get(`${seed}:${map}`);
  if (remembered) return remembered;
  await page.goto(`?seed=${seed}&map=${map}`);
  await expect(page.locator('.journal h2')).toBeVisible({ timeout: 20_000 });
  const baked = await page.evaluate(
    (k) =>
      JSON.parse(localStorage.getItem(k) ?? 'null') as {
        biomes: string[];
        placed: [string, number, number][];
      } | null,
    `south-of-tethys-v20:world:${seed}:${map}`
  );
  if (!baked) throw new Error(`${map}/${seed}: no stored world to read the ground from`);
  const places = new Set(baked.placed.map(([, x, y]) => `${x},${y}`));
  const open = (x: number, y: number) => {
    const code = baked.biomes[y]?.[x];
    if (code === undefined || places.has(`${x},${y}`)) return false;
    return OPEN.has(BIOME_CODES[Number.parseInt(code, 36)] ?? '');
  };
  for (let y = 2; y < baked.biomes.length - 2; y += 1) {
    for (let x = 2; x < baked.biomes[0]!.length - 3; x += 1) {
      if (open(x, y) && open(x + 1, y)) {
        openGroundFound.set(`${seed}:${map}`, `${x},${y}`);
        return `${x},${y}`;
      }
    }
  }
  throw new Error(`${map}/${seed}: no open ground with open ground east of it`);
}
