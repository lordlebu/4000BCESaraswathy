import type { Page } from '@playwright/test';
import { seedJourney } from './journey-fixture';

const map = 'field_map_meru_foothills';
export const prepared = { item_prepared_food: 3, item_water_skin: 1, item_reed_mat: 1 };
export const recruit = { id: 'field_map_twins:archery-trainee-1' as const, duty: 'supplies' as const };
const secondRecruit = { id: 'field_map_twins:archery-trainee-2' as const, duty: 'archery' as const };
export const base = { characterId: 'guyuk', fieldMapId: map,
  expeditionParty: { duties: { varuna: 'leadership' as const, mithra: 'scouting' as const }, recruits: [recruit] } };
export const trip = { id: 'meru-soma', kind: 'regional' as const, phase: 'arrived' as const, issued: true, revision: 5, cargo: prepared };

export async function seedSomaInvitation(page: Page, seed: string) {
  await seedJourney(page, seed, {
    fieldMapId: 'field_map_aravali', flags: ['soma:invitation-accepted'], characterId: 'mithra'
  });
}

export async function seedClearing(page: Page, seed: string) {
  await seedJourney(page, seed, { ...base, travelled: 500,
    expeditionParty: { ...base.expeditionParty, recruits: [recruit, secondRecruit] },
    activeExpedition: { ...trip, cargo: { ...prepared, item_prepared_food: 4 }, foot: { controller: 'varuna', at: { x: 13, y: 24 }, companions: [
      { id: 'mithra', at: { x: 13, y: 23 }, order: 'follow' },
      { id: recruit.id, at: { x: 12, y: 24 }, order: 'follow' },
      { id: secondRecruit.id, at: { x: 13, y: 25 }, order: 'follow' }
    ] } } });
}

export async function seedBrokenFootParty(page: Page, seed: string) {
  await seedJourney(page, seed, { ...base, travelled: 713, activeExpedition: {
    ...trip, foot: { controller: 'varuna', at: { x: 999, y: 999 }, companions: [
      { id: 'mithra', at: { x: 13, y: 23 }, order: 'hold' },
      { id: recruit.id, at: { x: 12, y: 24 }, order: 'hold' }
    ] }
  } });
}
