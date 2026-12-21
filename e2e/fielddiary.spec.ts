import { journeyFixture, journeyStorageKey } from './journey-fixture';
// The three scales, walked.
//
// This is Phase 04's acceptance test in one file: stand on an authored place, look closer at
// something, watch it reach the diary, reload and find it still there, then travel to another
// field map. Every other spec proves the old procedural walk still works; this one proves the
// game is now about somewhere.
//
// The seed is chosen, not arbitrary. `buildFieldMap` is deterministic, so `poi-1621` is a world
// where the Eastern Field lands two steps from where the traveller starts — which turns "walk
// across a delta hoping to find something" into a test that finishes in seconds.
//
// **Re-searched four times**: when Lothal's palette gained forest and hills, when landforms
// changed the shaping, when the rivers were rebuilt as a drainage network, and when placement
// stopped indexing into the candidate list. Every time for the same reason — what terrain a tile
// is decided which candidate list a place was drawn from, so any change to the ground moved
// every placement.
//
// **The fourth re-search is meant to be the last of that kind.** `pick` in `world/fieldMap.ts`
// no longer indexes the gathered list; it scores each candidate tile by its own coordinates and
// keeps the best, so a place moves only when the ground under *it* changes. Measured: taking one
// tile out of a 400-tile pool used to move all six of Lothal's places and now moves none. A
// terrain change can still move a place standing on the tile that changed — that is honest — but
// it can no longer move the five that were nowhere near it.
//
// The third time cost twelve browser tests in CI and was entirely avoidable: the unit suite and
// the build were both green, and this suite was simply not run before pushing. The lesson is not
// about seeds. **Anything that touches `src/world/` invalidates every searched fixture in `e2e/`,
// and there are four of them** — this one, `tower-*` below, `dock-*` in `questions.spec.ts` and
// `hours-*` in `hours.spec.ts`. The field notes' own hour test counts, because the start tile
// moves too and the animal standing on it changes with it.
//
// **Originally:** A searched seed is a fixture
// like any other: the palette decides what every tile becomes, so new ground means new
// placements, and `poi-53` went from two steps away to thirty-nine. Ten specs failed at once,
// all of them ones that walk somewhere. Re-run the search rather than widening the timeouts.

import { expect, test, type Page } from '@playwright/test';
import { openRecords } from './records';
import { approachPlace, step } from './walk';
import { examineFirst } from './context-event';

/**
 * The seed no longer has to be searched.
 *
 * `?at=poi_eastern_field` starts the traveller on that place, so this spec no longer depends on
 * a world where it happens to land near the start. See `startTileFor` in `world/fieldMap.ts`.
 */
const SEED = 'poi-1621';

/** Boot two tiles from the Eastern Field, wherever it landed, and hand back the steps onto it. */
async function boot(page: Page): Promise<string[]> {
  const { at, keys } = await approachPlace(page, SEED, 'poi_eastern_field');
  await page.goto(`/?seed=${SEED}&map=field_map_lothal&at=${at}`);
  await expect(page.locator('.map-surface canvas')).toBeVisible({ timeout: 20_000 });
  // The journal only writes once the scene has placed the traveller.
  //
  // Both waits are explicit rather than the 5s default, because starting the game is the slowest
  // thing any of these specs do and it is not the thing any of them are testing. Phaser boots, the
  // world generates, and every sprite in the scene plan is created before this heading appears --
  // five thousand of them on the smaller maps. Whichever spec happens to run while the machine is
  // busiest pays for that, which is why the failure moved between specs from run to run and never
  // pointed at a cause. A generous boot wait costs nothing on a green run.
  await expect(page.locator('.journal h2')).toBeVisible({ timeout: 20_000 });
  return keys;
}

async function walkOn(page: Page, keys: string[]) {
  for (const key of keys) await step(page, key);
}


test('stand on an authored place, and it opens', async ({ page }) => {
  await walkOn(page, await boot(page));

  const place = page.locator('.place');
  await expect(place).toBeVisible({ timeout: 20_000 });
  await expect(place.locator('h2')).toHaveText(/Eastern Field/i);
  // The arrival prose is the writing the place exists for; it should not be a toast.
  expect((await place.locator('.place-arrival').textContent())!.length).toBeGreaterThan(60);
});

test('examining writes both diary history and the discovery revision', async ({ page }) => {
  await walkOn(page, await boot(page));
  await expect(page.locator('.place')).toBeVisible({ timeout: 20_000 });

  // Climb whatever this place will give us without any other knowledge.
  let resolved = 1;
  await examineFirst(page);
  if (await page.getByRole('button', { name: 'Examine', exact: true }).first().isEnabled().catch(() => false)) {
    await examineFirst(page);
    resolved += 1;
  }

  await page.getByRole('button', { name: 'Leave' }).click();
  await openRecords(page);

  const diary = page.locator('.diary');
  await expect(diary).toBeVisible({ timeout: 20_000 });
  await expect(diary.locator('.entry[data-discovery]')).toHaveCount(1);
  const row = diary.locator('.diary-event-entry');
  await expect(row).toHaveCount(1);
  // At least one reading is on the page. If two rungs were climbed, the first is struck through
  // rather than replaced -- that is the whole idea of the panel.
  const readings = diary.locator('.reading');
  expect(await readings.count()).toBeGreaterThan(0);
  if ((await readings.count()) > 1) {
    await expect(readings.first()).toHaveClass(/struck/);
  }
  await row.getByRole('button').click();
  const memory = page.getByRole('dialog');
  await expect(memory.locator('.event-memory-entry')).toHaveCount(resolved);
});

test('the diary survives a reload', async ({ page }) => {
  await walkOn(page, await boot(page));
  // Twenty seconds rather than ten, and the reason is worth keeping: nothing here is slow, the
  // margin was simply thin. `step` already waits on the journal changing rather than on a clock,
  // so this is only covering the panel's own mount -- but the whole suite shares one machine, and
  // adding two overlay layers to the scene was enough to push this past ten on a loaded run while
  // the identical two-step walk in the test above passed. A wait that is generous costs nothing on
  // a green run; it only bounds the failure.
  await expect(page.locator('.place')).toBeVisible({ timeout: 20_000 });
  await examineFirst(page);
  await page.getByRole('button', { name: 'Leave' }).click();

  // Wait for the save to actually hold the rung, rather than sleeping longer than it should take.
  //
  // Two wrong versions of this, and the second is the instructive one.
  //
  // It began as `waitForTimeout(3500)` against a flush on a 3000ms interval -- 500ms of margin, and
  // only if the tick fell kindly. That failed roughly one full-suite run in three.
  //
  // The fix for that was worse: snapshot localStorage, then wait for it to **change**. It passed
  // fifteen local runs and failed on CI immediately, because a change is the wrong thing to wait
  // for. The flush runs on its own interval throughout, so on a slower machine it can land the
  // write *before* the snapshot is taken -- and then the value is already correct and will never
  // change again, because the walk is over and nothing else is dirty. The test sat for its full
  // fifteen seconds waiting for a second write that had no reason to exist.
  //
  // A state assertion has no such race: the save either holds the rung or it does not, and when it
  // was written does not matter. `progress.rungs` is what the examination event advances, so a non-empty
  // one is exactly the thing the reload has to restore.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          for (let i = 0; i < localStorage.length; i += 1) {
            const k = localStorage.key(i);
            if (!k?.startsWith('south-of-tethys-v21:journey:')) continue;
            try {
              const rungs = JSON.parse(localStorage.getItem(k) ?? '{}')?.progress?.rungs;
              if (rungs && Object.keys(rungs).length > 0) return true;
            } catch {
              // A half-written or older-shaped save is not the one we are waiting for.
            }
          }
          return false;
        }),
      {
        timeout: 15_000,
        message:
          'the rung from the examination event was never saved, so the reload had nothing to restore'
      }
    )
    .toBe(true);

  await page.reload();
  await expect(page.locator('.journal h2')).toBeVisible({ timeout: 20_000 });

  await openRecords(page);
  await expect(page.locator('.diary .entry[data-discovery]')).toHaveCount(1);
  await expect(page.locator('.diary .diary-event-entry')).toHaveCount(1);
});

test('an instance is a place you go into, and it says why when you cannot', async ({ page }) => {
  // Two tiles from Kavik's Tower, wherever placement put it -- see `approachPlace`.
  const { at, keys } = await approachPlace(page, SEED, 'poi_kavik_tower');
  await page.goto(`/?seed=${SEED}&map=field_map_lothal&at=${at}`);
  await expect(page.locator('.map-surface canvas')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.journal h2')).toBeVisible({ timeout: 20_000 });
  await walkOn(page, keys);

  const place = page.locator('.place');
  await expect(place).toBeVisible({ timeout: 20_000 });
  await expect(place.locator('h2')).toHaveText(/Kavik/i);

  const examine = place.getByRole('button', { name: 'Examine', exact: true });
  await expect(examine).toHaveCount(1);
  expect((await examine.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect((await examine.locator('.examine-chip').boundingBox())!.height).toBeLessThan(44);
  await examine.click();
  const session = page.getByRole('dialog', { name: 'Examine location' });
  const card = session.locator('.activity-card');
  const alternatives = session.getByRole('button', { name: /Other leads|Still out of reach/ });
  await alternatives.click();
  await expect(session).toContainText(/Not until you understand/);
  const lower = session.getByRole('button', { name: 'The Lower Courses', exact: true });
  if (await lower.isVisible()) await lower.click();
  await expect(card.locator('img.activity-scene')).toHaveAttribute('src', /poi_kavik_tower-lower_courses/);
  await card.getByRole('button', { name: 'Go in' }).click();
  await card.getByRole('button', { name: 'Look further' }).click();
  await expect(session).toContainText('How the Tower Sat Down');
  await card.getByRole('button', { name: 'Examine', exact: true }).click();
  await session.getByRole('button', { name: 'Back out' }).click();
  await expect(session).toBeHidden();
  await expect(place.locator('.sub')).toBeHidden();
  await expect(place.getByRole('button', { name: /^(Enter|Look at)/ })).toBeVisible();

  await page.getByRole('button', { name: 'Leave' }).click();
  await expect.poll(() => page.evaluate(() => {
    const keys = ['poi_kavik_tower-lower_courses', 'discovery_tower_collapse'];
    return Object.keys(localStorage).filter(key => key.startsWith('south-of-tethys-v21:journey:')).some(key => {
      const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
      return keys.every(artKey => saved.diaryEvents?.some(
        (entry: { art?: { collection: string; key: string } }) =>
          entry.art?.collection === 'events' && entry.art.key === artKey
      ));
    });
  })).toBe(true);
  await page.reload();
  await openRecords(page);
  for (const [title, key] of [
    ['The Lower Courses', 'poi_kavik_tower-lower_courses'],
    ['How the Tower Sat Down', 'discovery_tower_collapse']
  ] as const) {
    const row = page.getByRole('button', { name: new RegExp(`View ${title}`, 'i') });
    await expect(row.locator('img')).toHaveCount(0);
    await row.click();
    const memory = page.getByRole('dialog', { name: title });
    await expect(memory.locator('img.activity-scene')).toHaveAttribute('src', new RegExp(key));
    await memory.getByRole('button', { name: 'Back to diary' }).click();
  }
});

test('the overworld joins the two field maps, from where the cart leaves', async ({ page }, info) => {
  test.setTimeout(360_000);
  const capture = async (name: string) => info.attach(name, { body: await page.screenshot(), contentType: 'image/png' });
  // Away from the cart point the map can be read and nothing can be boarded: every Travel is
  // greyed, and the sheet says where the cart leaves from. The owner's ruling of 27 September.
  await boot(page);
  await page.getByRole('button', { name: 'Where to go' }).click();
  const sheet = page.getByRole('dialog', { name: 'Where to go' });
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText('The cart leaves from the Camp in the Kilns.');
  await expect(sheet.getByRole('button', { name: 'Travel' }).first()).toBeDisabled();

  // At the Camp in the Kilns, Lothal's cart point, it runs -- on the fourth day of a journey, so a
  // crossing that resets the clock shows. Seed after the previous page flushes its journey.
  const FOURTH_DAY = 3.5 * 60 * 60 * 1000;
  await page.addInitScript(({ key, payload }) => localStorage.setItem(key, payload), {
    key: journeyStorageKey(SEED), payload: JSON.stringify(journeyFixture({ travelled: FOURTH_DAY }))
  });

  await page.goto(`/?seed=${SEED}&map=field_map_lothal&at=poi_lothal_camp&hour=18`);
  await expect(page.locator('.map-surface canvas')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.place')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Where to go' }).click();
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('h2')).toHaveText('Where to go');
  await expect(sheet).toContainText('Lothal');
  await expect(sheet).toContainText('Narmada');

  // The Narmada's row, by name: the order of the neighbours is canon's and not this test's.
  await sheet.locator('.look', { hasText: 'Narmada' }).getByRole('button', { name: 'Travel' }).click();
  await expect(sheet).toBeHidden();
  await expect(page.locator('.journey-inquiry')).toContainText('Kunch');

  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await capture('Kunch at the camp');
  await button('Load caravan').click();
  await button('Issue starter supplies').click();
  for (const label of ['prepared food', 'prepared food', 'water skin', 'reed mat'])
    await button('Load ' + label).click();
  await capture('Elephantbird provisions');
  await button('Depart').click();
  const departure = page.getByRole('dialog', { name: 'Setting out' });
  await expect(departure).toContainText('Up the scarp');
  await capture('Leaving Lothal');
  await button('Begin journey').click();
  await expect(page.getByTestId('cart-state')).toHaveText('Halted', {timeout: 25000});
  for (const n of [1,2]) {
    await expect(page.getByTestId('expedition-progress')).toContainText('Segment ' + n, { timeout: 90000 });
    await expect(departure).toHaveCount(0);
    await capture('Elephantbird segment ' + n);
    await button('Continue journey').click();
  }
  await button('Enter The Narmada Plateau').click({ timeout: 90000 });
  const landing = page.getByRole('dialog',{name:'Arrival', exact:true});
  await expect(landing).toContainText('Narmada', {timeout: 25000});
  await expect(landing).toContainText('The road up the scarp is the only part of the plateau anyone built');
  await expect(landing.locator('img.opening-plate')).toHaveAttribute('src', /journey-lothal-narmada/);
  await capture('Arrival at High Camp');
  await button('Continue').click();
  await expect(landing).toHaveCount(0);

  // A different country: the plateau is large where Lothal is small, so the map is rebuilt, and
  // the cart sets the traveller down at the new map's own cart point -- standing in the High Camp.
  await expect(page.locator('.map-surface canvas')).toBeVisible({ timeout: 20_000 });
  await expect(page).toHaveURL(/map=field_map_narmada/);
  await expect(page).toHaveURL(/at=poi_high_camp/);
  await expect(page.locator('.place h2')).toHaveText(/High Camp/, { timeout: 20_000 });

  // **The clock crossed too.** It used to restart at nought, so every crossing woke the traveller on
  // the first morning, with the camps, the sky and every node's regrowth gone back with it.
  const travelled = await page.evaluate(
    () => (window as unknown as { __walker: () => { travelled: number } }).__walker().travelled
  );
  expect(travelled).toBeGreaterThanOrEqual(FOURTH_DAY);
});
