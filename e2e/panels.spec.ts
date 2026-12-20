// Every window opens and closes, and none of them covers another.
//
// Reported from play: standing on a place opened a panel over the field notes, so the flora
// and fauna you had walked there to read were hidden — and once dismissed it could not be
// reopened without stepping off the tile and back on.

import { expect, test, type Page } from '@playwright/test';
import { approachPlace, step, walkTo } from './walk';

// Shares `fielddiary.spec.ts`'s fixture: two steps south of the start is an authored place.
// See the note there for why searched seeds go stale and what stopped most of it.
const SEED = 'poi-1621';

/** The steps from where `boot` stood the traveller onto the Eastern Field. */
let toPlace: string[] = [];

async function boot(page: Page, w = 1280, h = 800) {
  await page.setViewportSize({ width: w, height: h });
  // Two tiles from poi_eastern_field, wherever it landed -- see `approachPlace`.
  const { at, keys } = await approachPlace(page, SEED, 'poi_eastern_field');
  toPlace = keys;
  await page.goto(`/?seed=${SEED}&map=field_map_lothal&hour=12&at=${at}`);
  await expect(page.locator('.map-surface canvas')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.journal h2')).toBeVisible({ timeout: 20_000 });
}

async function walkToPlace(page: Page) {
  await walkTo(page, toPlace);
}

test('the field notes can be closed and opened again', async ({ page }) => {
  // The switch is in the map sheet now rather than the control bar -- see the note in
  // `Controls.tsx`. The dock rests at peek and the handle moves it between heights; this is the
  // one control that takes it off the screen altogether, which is what somebody who wants nothing
  // but the map is asking for.
  await boot(page);
  await expect(page.locator('.journal')).toBeVisible();

  await page.getByRole('button', { name: 'Map', exact: true }).click();
  // Scoped to `.showing`: the dock's own handle is also named for the field notes -- "Open the
  // field notes" -- and a role query on the name alone matches both.
  const toggle = page.locator('.showing', { hasText: 'Field notes' });
  await toggle.click();
  await expect(page.locator('.journal')).toHaveCount(0);
  await toggle.click();
  await expect(page.locator('.journal')).toBeVisible();
});

/**
 * **This used to assert that the two rectangles did not overlap, and that is no longer the
 * question.** The notes and the place were two panels dividing the bottom of the screen; they are
 * one dock with one occupant now, so `.journal` is simply not on the page while a place is being
 * read — and the old assertion would have gone on passing, because `overlap` returns 0 when either
 * element is missing. A test that passes because something vanished is worse than no test.
 *
 * What the original was protecting was that arriving somewhere does not strand you away from the
 * notes. That is what is asserted here instead, through the controls a player actually has.
 */
test('standing on a place never strands the field notes', async ({ page }) => {
  await boot(page);
  await walkToPlace(page);

  // One occupant: never both at once, which is the dock's whole rule.
  await expect(page.locator('.place')).toBeVisible();
  await expect(page.locator('.journal')).toHaveCount(0);

  // And they are one press apart, in both directions, without stepping off the tile.
  await page.getByRole('button', { name: 'Leave' }).click();
  await expect(page.locator('.journal')).toBeVisible();
  await expect(page.locator('.place')).toHaveCount(0);
});

test('a place can be closed, read around, and opened again without moving', async ({ page }) => {
  await boot(page);
  await walkToPlace(page);

  await page.getByRole('button', { name: 'Leave' }).click();
  await expect(page.locator('.place')).toBeHidden();
  // What it was covering is readable now.
  await expect(page.locator('.journal')).toBeVisible();

  // Match the Here toggle's full name: guidance also names the Eastern Field now.
  const here = page.getByRole('button', { name: /^The Eastern Field, (showing|hidden)$/ });
  await expect(here).toHaveAttribute('aria-pressed', 'false');
  await here.click();
  await expect(page.locator('.place')).toBeVisible({ timeout: 20_000 });
  await expect(here).toHaveAttribute('aria-pressed', 'true');

  // The guidance action is a second, intentional way back into the place. Neither action walks.
  await page.getByRole('button', { name: 'Leave' }).click();
  const position = () => page.evaluate(() => {
    const w = (window as unknown as { __walker: () => { x: number; y: number; travelled: number } }).__walker();
    return { x: w.x, y: w.y, travelled: w.travelled };
  });
  const before = await position();
  await page.getByRole('button', { name: /You are here\. Open this place\.$/ }).click();
  await expect(page.locator('.place')).toBeVisible({ timeout: 20_000 });
  await expect(here).toHaveAttribute('aria-pressed', 'true');
  expect(await position()).toEqual(before);
});

test('the Here button only exists where there is a here', async ({ page }) => {
  await boot(page);
  await expect(page.getByRole('button', { name: /^The Eastern Field, (showing|hidden)$/ })).toHaveCount(0);
  await walkToPlace(page);
  await expect(page.getByRole('button', { name: /^The Eastern Field, (showing|hidden)$/ })).toHaveCount(1);
});

test('the dock holds one occupant, and the map keeps the rest of the screen', async ({ page }) => {
  await boot(page, 1280, 800);
  await walkToPlace(page);
  await expect(page.locator('.place')).toBeVisible({ timeout: 20_000 });

  // The travel log used to be a third panel here, and before this stage the place and the notes
  // divided the bottom edge between them. One slot now, and the dock is the only thing along the
  // bottom -- so what is worth asserting is that it stops well short of the screen.
  // Reading height is 56dvh by design -- measured, because at 46 the dock showed 47% of a place
  // against the 73% the old arrangement managed. What this guards is that it stays a fraction of
  // the screen rather than creeping back to the full-bleed band it replaced.
  const dock = (await page.locator('.dock').boundingBox())!;
  expect(dock.height, `the dock is ${Math.round(dock.height)}px of an 800px screen`).toBeLessThan(800 * 0.62);

  // That the actions stay in reach while a place is being read -- the regression folding two panels
  // into one would otherwise introduce -- is asserted in `test/panels.test.tsx`, where the tile can
  // be given an action to have. A seed reaches whatever the ground there happens to offer, and a
  // browser assertion that depends on that is one that passes for the wrong reason on a quiet tile.
});

/**
 * The album fills by walking.
 *
 * The mechanic this replaced was written, tested, and had no consumer -- the fourth time that
 * has happened here. So this checks the thing only a player can see: that walking, with nothing
 * pressed, causes species to be recorded. Unit tests cannot see it, because the wiring from
 * arrival to record is the part that was missing last time.
 */
test('species are met by walking, without pressing anything', async ({ page }) => {
  // A single ordinary step finds a new species on this seed. The shared Eastern Field approach
  // put this walk in wetland, where a correctly moving tween exceeded the CI arrival budget.
  await page.setViewportSize({ width: 1280, height: 800 });
  const at = '21,10'; // Plains, with Dhol and Palmyra followed by Zebu and Neem.
  await page.goto(`/?seed=${SEED}&map=field_map_lothal&hour=12&at=${at}`);
  await expect(page.locator('.journal h2')).toBeVisible({ timeout: 20_000 });

  // Seeded from the starting tile, so it is never empty on arrival.
  await expect(page.getByRole('button', { name: 'Map', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  const first = (await page.locator('.sheet').textContent()) ?? '';
  expect(first).toMatch(/Met so far \(\d+\)/);
  const started = Number(/Met so far \((\d+)\)/.exec(first)?.[1] ?? '0');
  expect(started).toBeGreaterThan(0);
  await page.locator('.sheet').getByRole('button', { name: 'Close' }).click();

  await step(page, 'ArrowRight');

  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await expect.poll(async () => {
    const after = (await page.locator('.sheet').textContent()) ?? '';
    return Number(/Met so far \((\d+)\)/.exec(after)?.[1] ?? '0');
  }).toBeGreaterThan(started);
});
