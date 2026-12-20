import { expect, type Page } from '@playwright/test';

// Check Phaser's own sprites alongside the static composition, including
// teardown when the elephantbird carries the walker out of the basin.
export async function expectCoastLife(page: Page, basin: boolean) {
  const read = () => page.evaluate(() => {
    const scene = window as unknown as {
      __strait: () => { kites: number; ropes: number };
      __travellers: () => unknown[];
      __wanderers: () => { id: string; visible: boolean; texture: string }[];
      __walker: () => { coastMetrics: { sites: number } };
    };
    const { kites, ropes } = scene.__strait();
    const actors = scene.__wanderers().map(({ id, visible, texture }) =>
      ({ id, visible, painted: texture.startsWith('wanderer-art:' + id + ':') }));
    return { kites, ropes, actors, travellers: scene.__travellers().length > 0, sites: scene.__walker().coastMetrics.sites };
  });
  const actors = basin ? ['vasuki-indicus', 'sinauli-wagon'].map(id => ({ id, visible: true, painted: true })) : [];
  await expect.poll(read, { timeout: 15000 }).toEqual({
    kites: basin ? 2 : 0, ropes: basin ? 2 : 0, actors, travellers: true, sites: basin ? 12 : 6
  });
}
