import type { Page, TestInfo } from '@playwright/test';

/** Keep the original PNG in the test output and the downloadable CI report. */
export async function expeditionScreenshot(page: Page, info: TestInfo, name: string) {
  const path = info.outputPath(name);
  await page.screenshot({ path });
  await info.attach(name, { path, contentType: 'image/png' });
}
