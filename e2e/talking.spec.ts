// Being talked to, in a browser.
//
// The unit tests cover the splitting and the component. This covers the thing neither can see:
// that a real person, in a real place, says more than one thing, and says it a piece at a time.
//
// It uses the dockyard seed for the same reason `questions.spec.ts` does -- Thrali stands two
// steps south of the start, and his first line is ungated, so a meeting happens without having to
// play the game first.

import { expect, test, type Page } from '@playwright/test';
import { openRecords } from './records';
import { step } from './walk';

// The same searched seed `questions.spec.ts` uses, and stale for the same reason -- see the note
// there. Thrali stands at the drowned dockyard, two steps south of the start.
const SEED = 'dock-8';
const AT_NIGHT = `/?seed=${SEED}&hour=0&at=34,34`;

/**
 * Walk to the dockyard and choose Thrali out of the people standing there.
 *
 * **The choosing is new, and it is the point of stage 5.** Everybody at a place used to talk at
 * once; a place now lists who is here and one of them takes the dock when chosen. Every assertion
 * below is unchanged — the exchange itself did not move — and they all now happen one press later.
 */
async function walkToThrali(page: Page, fromDock = false) {
  await page.goto(AT_NIGHT);
  await expect(page.locator('.map-surface canvas')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.journal h2')).toBeVisible({ timeout: 20_000 });
  await step(page, 'ArrowDown');
  await step(page, 'ArrowDown');
  await expect(page.locator('.place')).toBeVisible({ timeout: 20_000 });

  // Nobody is mid-sentence yet, which is the fault this stage fixed.
  await expect(page.locator('.dialogue-beat')).toHaveCount(0);

  if (fromDock) await page.getByRole('button', { name: 'Talk', exact: true }).click();
  else await page.locator('.who', { hasText: 'Thrali' }).click();
  await expect(page.locator('.person')).toHaveCount(1, { timeout: 10_000 });
}

test('a person says one thing at a time, not a paragraph', async ({ page }) => {
  await walkToThrali(page);

  const person = page.locator('.person').first();
  await expect(person).toBeVisible();

  // The whole point of the phase: there is a control to go on, so the exchange is paced by the
  // player rather than delivered complete. Before this, meeting somebody was a finished block of
  // text that was simply already there.
  const goOn = person.getByRole('button', { name: /Go on/ });
  await expect(goOn).toBeVisible({ timeout: 10_000 });
});

test('the second thing arrives only when asked for', async ({ page }) => {
  await walkToThrali(page);

  const person = page.locator('.person').first();
  const beats = person.locator('.dialogue-beat');

  // One beat on screen: the current one. Everything else is still held back.
  await expect(beats).toHaveCount(1);

  // A click completes the sentence being typed; only a click on a finished one advances. Which of
  // those the first click does depends on how fast the typing got here, so the test clicks until a
  // second beat exists rather than assuming a count.
  //
  // **This is the test that caught the reveal bug on CI.** Clicking used to complete the sentence
  // and then have the still-running interval overwrite it a frame later, so no number of clicks
  // ever advanced the exchange. It passed locally, where the typing finishes in about a second,
  // and failed on a runner with no GPU, where it does not.
  const goOn = person.getByRole('button', { name: /Go on/ });
  await expect(async () => {
    // If the control has gone, the exchange has run out of beats and clicking will never help --
    // surface that rather than spinning to the outer timeout.
    await expect(goOn, 'expected another beat to be offered').toBeVisible({ timeout: 2_000 });
    await goOn.click();
    await expect(beats).toHaveCount(2, { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });

  // And the first is still there -- half these lines are the only place a word is explained.
  await expect(beats.first()).toBeVisible();
  const firstBeat = await beats.first().textContent();
  await page.getByRole('button', { name: /open profile/ }).click();
  await page.keyboard.press('Escape');
  await expect(beats).toHaveCount(2);
  await expect(beats.first()).toHaveText(firstBeat!);
});

test('walking out does not lose what you were told', async ({ page }) => {
  await walkToThrali(page);
  await expect(page.locator('.person .dialogue-beat')).not.toHaveCount(0);

  // Leave immediately, without clicking through the exchange. Thrali's first line gives the
  // silver-water question, and a player who stood there while he spoke has been given it --
  // recording only on completion once meant the question was silently dropped on the way out.
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Leave' }).click();

  await openRecords(page);
  await expect(page.locator('.question')).not.toHaveCount(0);
});

test('the person you are talking to has a face beside the words', async ({ page }) => {
  await walkToThrali(page, true);

  const person = page.locator('.person').first();
  const portrait = person.locator('.person-portrait').first();
  await expect(portrait).toBeVisible();

  // Large enough to read as somebody rather than as punctuation beside a name -- the mark this
  // replaced was 26px. Painted or drawn, it is the same box.
  const face = await portrait.boundingBox();
  expect(face, 'the portrait should have a box').not.toBeNull();
  expect(face!.width).toBeGreaterThanOrEqual(56);

  // And it sits beside what is being said, not above it.
  const said = await person.locator('.dialogue-beat').first().boundingBox();
  expect(said, 'a beat should have a box').not.toBeNull();
  expect(said!.x).toBeGreaterThan(face!.x + face!.width - 1);
});

test.describe('touch portrait', () => {
  test.use({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });

  test('conversation keeps field actions available and the labelled navigation on one row', async ({ page }) => {
    await page.goto('/?seed=road-company&map=field_map_lothal&hour=12&at=poi_lothal_camp&door=open&title=skip&events=off&firsts=off');
    const talk = page.getByRole('button', { name: 'Talk', exact: true });
    await expect(talk).toBeVisible({ timeout: 25_000 });
    const framing = () => page.evaluate(() => {
      const { x, y, cell } = (window as unknown as { __walker: () => { x: number; y: number; cell: number } }).__walker();
      return { x, y, cell, height: document.querySelector('.field-dock')?.getAttribute('data-height') };
    });
    // The field camera eases to its initial zoom after the place first appears.
    let sample = await framing();
    let stableSamples = 0;
    await expect.poll(async () => {
      const next = await framing();
      stableSamples = next.cell === sample.cell ? stableSamples + 1 : 0;
      sample = next;
      return stableSamples;
    }, { intervals: [250], timeout: 15_000 }).toBeGreaterThanOrEqual(3);
    const before = sample;
    await talk.tap();
    const speakers = page.getByRole('dialog', { name: 'Who is here' });
    if (await speakers.isVisible()) await speakers.getByRole('button', { name: /Uma/ }).tap();

    const beat = page.locator('.dialogue-beat');
    await expect(beat).toBeVisible();
    const nav = page.locator('.controls .control');
    await expect(nav).toHaveCount(5);
    const boxes = await nav.evaluateAll(buttons => buttons.map(button => {
      const { y, width, height } = button.getBoundingClientRect();
      return { y, width, height };
    }));
    expect(new Set(boxes.map(box => box.y)).size).toBe(1);
    for (const [index, box] of boxes.entries()) {
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      await expect(nav.nth(index).locator('.control-label')).toBeVisible();
    }

    const dialog = page.getByRole('dialog', { name: 'Conversation' });
    await expect(dialog.locator('.dialogue-beat')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Enter Archery Ground' })).toHaveCount(0);
    await expect(page.locator('#root')).toHaveJSProperty('inert', true);
    const entry = page.locator('.field-dock button').filter({ hasText: 'Enter Archery Ground' });
    await entry.evaluate(button => (button as HTMLButtonElement).focus());
    expect(await dialog.evaluate(node => node.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Equal');
    expect(await framing()).toEqual(before);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    expect(await framing()).toEqual(before);
    await expect(page.getByRole('button', { name: 'Take what is here' }))
      .toHaveAccessibleDescription('Nothing on this ground to take.');
    await expect(page.getByRole('button', { name: 'Enter Archery Ground' })).toBeVisible();
  });
});

test('the People tab keeps a record of who you have met', async ({ page }) => {
  await walkToThrali(page);
  await expect(page.locator('.person .dialogue-beat')).not.toHaveCount(0);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Leave' }).click();

  await openRecords(page);
  await page.getByRole('tab', { name: /People/ }).click();

  // He is in it, with his trade and what he handed over -- and none of it as a canon id.
  const row = page.locator('.people-row').first();
  await expect(row).toContainText('Thrali');
  await expect(row).toContainText('fisher');
  await expect(page.locator('.people')).not.toContainText('question_');
});

test('the People tab is empty before anybody has been spoken to', async ({ page }) => {
  await page.goto(AT_NIGHT);
  await expect(page.locator('.map-surface canvas')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.journal h2')).toBeVisible({ timeout: 20_000 });

  await openRecords(page);
  await page.getByRole('tab', { name: /People/ }).click();
  await expect(page.getByText(/have not talked to anybody/i)).toBeVisible();
});

test('a person who walks a circuit says where they are going', async ({ page }) => {
  // **The guard against this codebase's signature fault.** The chips are computed in `content/`,
  // carried over `travellers-changed` and rendered in `Conversation` -- three seams, each with its
  // own passing unit test, and the mechanic still does not exist unless the scene actually sends
  // the event. Only a browser can see that: the placement a traveller's circuit is measured
  // against belongs to one generated world, and React never holds it.
  //
  // Thrali is a circuit-walker on Lothal -- Lothal Camp and this dockyard -- so he is the person
  // already being met here and the one the Node test uses.
  await walkToThrali(page);

  const traits = page.locator('.person-traits .person-trait');
  await expect(traits).toHaveCount(3, { timeout: 20_000 });

  // What he is and what he speaks come from canon and are fixed; where he is depends on the hour,
  // and the spec arrives at midnight, so he is stopped rather than walking.
  await expect(traits.nth(0)).toContainText(/^Stopped/);
  await expect(traits.nth(1)).toHaveText('Fisher');
  await expect(traits.nth(2)).toHaveText('Speaks Kia');

  // A bounding box is reported for an element a scrolling ancestor has clipped away, so the chip
  // is asked whether it is the thing at its own centre -- the same instrument `standing.spec.ts`
  // uses, and for the same reason.
  const onScreen = await traits.nth(0).evaluate((el) => {
    const box = el.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return hit !== null && (hit === el || el.contains(hit));
  });
  expect(onScreen, 'the chips are in the dock but not on the screen').toBe(true);
});
