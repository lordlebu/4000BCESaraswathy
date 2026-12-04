// Fatigue, which ships behind `?fatigue=1` for one release.
//
// Two things worth a browser. First that the flag is genuinely inert when off -- that is the
// promise this ships on, and a unit test cannot see the rendered page. Second that walking with it
// on does not break anything, since the chain from the accumulator through the scene to the
// journal only exists at runtime.
//
// Note the second one carefully: it is *not* that walking eventually produces a tiredness note.
// That is what this file used to say it did, and it never did -- the threshold is about forty
// tiles away and no spec here walks that far. `test/fatigue.test.ts` owns the curve, under Node,
// where forty steps is free.

import { expect, test, type Page } from '@playwright/test';
import { requireRoadRoute, step } from './walk';

const ROAD_SEED = 'poi-252';
const ROAD_MAP = 'field_map_lothal';
const ROAD_START = { x: 12, y: 14 };

/**
 * The rest action, wherever the night can be spent.
 *
 * Was `.camp-button` at the foot of the field notes. Resting is something you do to the tile you
 * are standing on, so it moved into the one list of tile actions with taking and looking closer
 * -- see `src/ui/TileActions.tsx`.
 *
 * **The assertions changed shape with it, and the change is the point.** A row that cannot be
 * used is no longer absent; it stays listed, disabled, with the reason under it. So these tests
 * ask `toBeDisabled` where they used to ask `toHaveCount(0)` -- because a vanished button teaches
 * a player nothing, and in a game you read before you click that is the only way to learn a
 * mechanic exists.
 */
function rest(page: Page) {
  return page.locator('.tile-action', { hasText: /roof|camp|bedding|sit out/i }).getByRole('button');
}

/**
 * Open the map and wait for the notes to be written.
 *
 * The journal is open at boot, so nothing needs clicking -- worth stating because the first
 * version of this file clicked a toggle to "open" it and thereby closed it, then reported the
 * camp button missing when it had been on the page the whole time. Dumping the DOM settled it in
 * one run; two rounds of reasoning had not.
 */
async function boot(page: Page, query: string) {
  await page.goto(query);
  await expect(page.locator('.map-surface canvas')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.journal h2')).toBeVisible({ timeout: 20_000 });
  // `.journal`, not `.journal-foot`. Dusk and fatigue stay in the dock because they concern
  // walking; landmark bearings and map coverage live in Records. An empty footer has no box and is not "visible",
  // which is what this assertion used to be quietly asserting about a panel it meant to check was
  // rendered at all.
  await expect(page.locator('.journal')).toBeVisible();
}

async function bootRoad(page: Page, keys: string[], fatigue: boolean) {
  const { x, y } = ROAD_START;
  await boot(page, `/?seed=${ROAD_SEED}&map=${ROAD_MAP}&hour=12&at=${x},${y}${fatigue ? '&fatigue=1' : ''}`);
  await requireRoadRoute(page, ROAD_SEED, ROAD_MAP, ROAD_START, keys);
  await expect(page.locator('.journal h2')).toContainText('Plains at 12, 14');
}

test('tiredness stays inert when the flag is off', async ({ page }) => {
  // Narrowed deliberately. This used to assert no camp button either, which was right while
  // stopping for the night was part of the fatigue experiment. Shelter is unconditional now --
  // it is how a night is spent, not an optional system -- so the button appears after dark for
  // everyone. What the flag still gates is the *tiredness*: the mood line and the slower pace.
  // Finish away from the nearby conversation, whose action takes the daylight rest row's place.
  const keys = ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowUp'];
  await bootRoad(page, keys, false);
  for (const key of keys) await step(page, key);
  await expect(page.locator('.journal h2')).toContainText('Plains at 12, 14');

  await expect(page.locator('.status-tired')).toHaveCount(0);
  // Midday, so nothing to stop for either way. The row is still listed -- that is the point of
  // the surface -- but it is disabled and says why.
  await expect(rest(page)).toBeDisabled();
});

test('shelter is offered after dark whether or not the flag is on', async ({ page }) => {
  await boot(page, '/?seed=poi-252&hour=22');
  await expect(rest(page)).toBeEnabled({ timeout: 10_000 });
  // And the label says what kind of night it will be, which is the whole explanation of shelter.
  await expect(rest(page)).toHaveText(/roof|camp|bedding|sit out/i);
});

test('walking with the flag on leaves the page and the journal working', async ({ page }) => {
  // A road crosses the biome boundary at the same movement cost. Bare river and hill steps
  // timed out under software rendering before the assertions could exercise this transition.
  const keys = [...Array<string>(6).fill('ArrowUp'), 'ArrowLeft', 'ArrowLeft'];
  await bootRoad(page, keys, true);
  await step(page, 'ArrowUp');
  await expect(page.locator('.journal h2')).toContainText('Wetland at 12, 13');
  for (const key of keys.slice(1)) await step(page, key);
  await expect(page.locator('.journal h2')).toContainText('Wetland at 10, 8');

  // A handful of steps should leave the walker fresh. The unit suite covers the fatigue curve.
  await expect(page.locator('.status-tired')).toHaveCount(0);
  // Midday, so no bed on offer either.
  await expect(rest(page)).toBeDisabled();
});

test('the camp button appears at a camp after dark, and sleeping brings the morning', async ({
  page
}) => {
  // A searched seed, on the technique docs/testing.md records: `camp-23` starts the traveller
  // standing on The Camp in the Kilns, so the button is reachable without a walk. The first
  // version of this test used a seed that starts elsewhere and skipped every run, which proves
  // nothing at all.
  await boot(page, '/?seed=camp-23&fatigue=1&hour=23');

  const camp = rest(page);
  await expect(camp).toBeEnabled({ timeout: 10_000 });
  await camp.click();

  // **A night is an activity now, and this is the assertion that broke when it became one.** The
  // click used to spend the night by itself; it opens the painted card instead, and the night is
  // spent on the way out of it -- see the `camp` event in `App.tsx`. So the old shape of this test
  // asserted the morning had arrived while the player was still looking at dusk, and it failed on
  // `main` rather than on the pull request that changed the mechanic, because nothing here walks
  // the card.
  const night = page.locator('.activity-veil');
  await expect(night, 'stopping for the night opened no activity').toBeVisible();

  // Sleep, then start the day. Two presses and no waiting: the card settles when it is told to
  // and never on its own, so the label on the way out is final the moment the first press lands.
  // The old shape of this waited for a timing bar to disappear, because the night could finish
  // between resolving the button and clicking it.
  await page.locator('.activity-choice.primary').click();
  await page.locator('.activity-choice', { hasText: 'Start the day' }).click();
  await expect(night).toBeHidden();

  // Sleeping moves the sky. Whatever the journal says afterwards, it must still be saying it.
  await expect(page.locator('.journal h2')).toBeVisible({ timeout: 20_000 });
  // Slept: it is morning now, so the same tile will not offer a bed again.
  await expect(rest(page)).toBeDisabled();
});

test('a camp in daylight is just a place', async ({ page }) => {
  // The negative half. Standing in the same camp at noon must offer nothing -- otherwise the
  // button is a fast-forward rather than somewhere to sleep.
  await boot(page, '/?seed=camp-23&fatigue=1&hour=12');
  await expect(rest(page)).toBeDisabled();
});
