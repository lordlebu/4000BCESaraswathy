// The day/night wash, in a real renderer.
//
// `test/dayNight.test.ts` covers the colour maths under Node. What it cannot show is whether the
// wash actually reaches the screen — a rectangle at the wrong depth, or one the camera does not
// scroll with, would pass every unit test and be invisible or stuck to the viewport.

import { expect, test, type Browser } from '@playwright/test';

const SEED = 'sky-demo';

// browser.newPage creates a fresh context, so the same seed cannot restore the
// first capture's clock. Keep the real frame clock running through the fade.
async function mapAtHour(browser: Browser, hour: 12 | 22): Promise<Buffer> {
  const page = await browser.newPage({
    baseURL: test.info().project.use.baseURL,
    viewport: { width: 900, height: 620 }
  });
  try {
    await page.goto(`?seed=${SEED}&map=field_map_lothal&hour=${hour}`);
    const canvas = page.locator('.map-surface canvas');
    await expect(canvas).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.journal h2')).not.toHaveText('Travel Journal', { timeout: 20_000 });
    await expect(page.locator('.sky-dial')).toHaveAttribute('data-period', hour === 12 ? 'High sun' : 'Night');
    await page.waitForFunction(() => {
      const scene = window as unknown as { __walker?: () => { coast?: { settled: boolean } } };
      return scene.__walker?.().coast?.settled;
    }, null, { timeout: 20_000 });
    return await canvas.screenshot();
  } finally {
    await page.close();
  }
}

test('the same map looks different at noon and at night', async ({ browser }) => {
  const noon = await mapAtHour(browser, 12);
  // Both are real renders of a real map, not blank frames.
  expect(noon.byteLength).toBeGreaterThan(8_000);

  const night = await mapAtHour(browser, 22);
  expect(night.byteLength).toBeGreaterThan(8_000);

  // Same seed, same viewport, same starting tile — the only difference is the hour.
  expect(Buffer.compare(noon, night), 'the wash is not reaching the screen').not.toBe(0);
});

test('night still leaves the ground under the traveller readable', async ({ browser }) => {
  const night = await mapAtHour(browser, 22);
  // A map washed out to a flat navy sheet would compress far smaller than one where the lit ring
  // still shows river, forest and hill colours apart.
  expect(night.byteLength, 'night looks flat — the wash is probably too strong').toBeGreaterThan(
    12_000
  );
});
