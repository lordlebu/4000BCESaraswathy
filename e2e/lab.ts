import type { Page } from '@playwright/test';
import { journeyFixture, seedJourney } from './journey-fixture';
import { base, seedClearing, seedBrokenFootParty, seedSomaInvitation } from './meru-fixture';
import { railHead, walkCoach, walkToDoor } from './railway-fixture';

const starts = {
  lothal: ['front-door'], legacy: ['old-seed'],
  railway: ['rail-public', 'aravali', 'poi_rail_head'],
  dialogue: ['rail-passenger-desktop', 'aravali', 'poi_rail_head'],
  caravan: ['road-company', 'lothal', 'poi_lothal_camp'],
  soma: ['soma-touch', 'aravali', 'poi_rail_head'],
  dwarka: ['coast-lab', 'dwarka', 'poi_tide_market'],
  twins: ['twin-demo', 'twins', 'poi_harappa_court'],
  camp: ['s3b-foot-camp'], recovery: ['s3b-invalid-checkpoint'],
  watch: ['friendly-watch'], bow: ['bow-walk'],
  territorial: ['second-trip', 'narmada', '6,4']
};
export function watchCheckpoint() {
  const progress = journeyFixture().progress;
  progress.rungs.discovery_meru_passage = 0;
  return { ...base, characterId: 'varuna', fieldMapId: 'field_map_meru_ascent',
    flags: ['soma:fieldwork-returned', 'bow-injury'], progress,
    commission: { at: { x: 20, y: 11 }, log: ['dry', 'rest', 'lee', 'compare', 'pledge'] } };
}

export const scenarios = Object.keys(starts);

export async function openScenario(page: Page, name: keyof typeof starts, hour: number, touch: boolean) {
  const [seed, region, at] = starts[name];
  const door = name === 'lothal' || name === 'legacy';
  const params = new URLSearchParams({ seed, hour: String(hour), door: door ? 'shut' : 'open', title: 'skip' });
  if (!door) for (const key of ['events', 'firsts', 'chatter']) params.set(key, 'off');
  if (region) {
    params.set('map', 'field_map_' + region);
    params.set('at', at);
  }
  if (name === 'legacy') await page.addInitScript(() => {
    if (sessionStorage.legacySeeded) return;
    localStorage.setItem('south-of-tethys-v21:journey:old-seed', '{"version":21}');
    sessionStorage.legacySeeded = 'yes';
  });
  if (name === 'bow') {
    params.set('at', '21,10');
    await seedJourney(page, seed, {});
  }
  if (name === 'watch') await seedJourney(page, seed, watchCheckpoint());
  if (name === 'camp') await seedClearing(page, seed);
  if (name === 'recovery') await seedBrokenFootParty(page, seed);
  if (name === 'soma') await seedSomaInvitation(page, seed);
  if (name === 'territorial') await seedJourney(page, seed, {
    fieldMapId: 'field_map_narmada', satchel: {  }
  });
  if (name === 'dialogue') await seedJourney(page, seed, { characterId: 'guyuk', satchel: { item_water_skin: 1 } });
  await page.goto('/?' + params, { waitUntil: 'domcontentloaded' });
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
  switch (name) {
    case 'legacy': return page.getByRole('status').filter({ hasText: 'Previous journeys were cleared.' }).waitFor();
    case 'lothal': return page.getByRole('dialog', { name: /begin/i }).waitFor();
    case 'railway': return button('Enter passenger station').waitFor();
    case 'dialogue': {
      await button('Enter passenger station').click();
      await button('Walk to platform').click();
      const platform = page.getByRole('application', { name: 'The Rail-Head platform and approach' });
      await platform.locator('canvas').waitFor();
      await walkToDoor(platform, railHead, touch);
      await button('Wait and board next train to Meru Foothills Station').click();
      await button('Begin journey').click();
      const coach = page.getByRole('application', { name: 'Coach A interior' });
      await coach.locator('canvas').waitFor();
      await walkCoach(coach, 14, 7, touch);
      await button('Talk').click();
      return button('Ask about their destination').waitFor();
    }
    case 'caravan':
      await button('Travel from here').click();
      return button('Review route').waitFor();
    case 'soma': return button('Enter passenger station').waitFor();
    case 'camp': return button('Pitch camp').waitFor();
    case 'recovery': return page.getByRole('dialog', { name: 'Recover the foot party' }).waitFor();
    case 'bow': return page.locator('.journal h2').filter({ hasText: '21, 10' }).waitFor({ timeout: 25000 });
    case 'watch': return button('Challenge the watch').waitFor({ timeout: 25000 });
    case 'territorial': return button(/Frilled Shringasaurus holding ground/).waitFor();
    case 'twins': return button('Examine').waitFor();
    case 'dwarka': return page.locator('.place h2').waitFor();
  }
}
