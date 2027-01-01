import { describe, expect, it } from 'vitest';
import speciesBundle from '../data/canon/species.json';
import placesBundle from '../data/canon/places.json';
import knowledgeBundle from '../data/canon/knowledge.json';
import art from '../data/field-art.json';
import vehicles from '../data/vehicles.json';
import homesteadData from '../data/settlements.json';

type Doc = Record<string, unknown> & { id: string };

const making = { ...art, vehicles } as unknown as Record<'materials' | 'items' | 'vehicles', Doc[]>;
const homesteads = homesteadData as unknown as Doc[];
const canon = {
  ...(speciesBundle as unknown as Record<string, unknown>),
  ...(placesBundle as unknown as Record<string, unknown>),
  ...(knowledgeBundle as unknown as Record<string, unknown>)
};

/** Prefixes of the ids the game owns, and of the ids canon owns and exports. */
const GAME = /^(material|item|vehicle|homestead)_[a-z0-9_]+$/;
const CANON = /^(fauna|flora|poi|npc|word|discovery|field_map|question|happening|region|storyline|saying)_[a-z0-9_]+$/;

/** Every string anywhere under a value, with the path it was found at. */
function strings(value: unknown, path: string, out: [string, string][] = []): [string, string][] {
  if (typeof value === 'string') out.push([path, value]);
  else if (Array.isArray(value)) value.forEach((v, i) => strings(v, `${path}[${i}]`, out));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) strings(v, `${path}.${k}`, out);
  return out;
}

function idsIn(collections: Record<string, unknown>): Set<string> {
  const out = new Set<string>();
  for (const v of Object.values(collections)) if (Array.isArray(v)) for (const e of v) if (e && typeof e === 'object' && 'id' in e) out.add(String((e as Doc).id));
  return out;
}

const gameIds = new Set([...idsIn(making), ...homesteads.map((h) => h.id)]);
const canonIds = idsIn(canon);
describe('ids across the boundary', () => {
  it('every game-owned id canon names exists in the game', () => {
    const missing = strings(canon, 'canon')
      .filter(([, v]) => GAME.test(v) && !gameIds.has(v))
      .map(([p, v]) => `${p}: ${v}`);
    expect(missing, 'canon names a making id the game does not have').toEqual([]);
  });

  it('every canon id the game names is in the bundle', () => {
    const missing = strings({ making, homesteads }, 'game')
      .filter(([, v]) => CANON.test(v) && !canonIds.has(v))
      .map(([p, v]) => `${p}: ${v}`);
    expect(missing, 'the game names a canon id canon does not export').toEqual([]);
  });

  it('owns its ids once', () => {
    const all = [...Object.values(making).flat().map((e) => e.id), ...homesteads.map((h) => h.id)];
    expect(all.filter((id, i) => all.indexOf(id) !== i)).toEqual([]);
  });
});

describe('transport and settlements agrees with the world', () => {
  it('a boat a field map lists can float there', () => {
    const vehicles = new Map(making.vehicles.map((v) => [v.id, v]));
    for (const map of (canon.field_maps as Doc[]) ?? []) {
      const palette = new Set((map.seed_biomes as string[]) ?? []);
      for (const id of (map.vehicles as string[]) ?? []) {
        const v = vehicles.get(id);
        expect(v, `${map.id} lists ${id}, which is not a vehicle`).toBeTruthy();
        expect(((v!.crosses as string[]) ?? []).some((b) => palette.has(b)), `${map.id}: ${id} has nothing to cross`).toBe(true);
      }
    }
  });

  it('one homestead a map, on a map that exists', () => {
    const maps = homesteads.map((h) => h.fieldMapId as string);
    expect(new Set(maps).size).toBe(maps.length);
    for (const m of maps) expect(canonIds.has(m), m).toBe(true);
  });

  it('no id in the prose a player reads', () => {
    const cited = /`[a-z]+_[a-z0-9_]+`/;
    for (const key of ['materials', 'items', 'vehicles'] as const)
      for (const e of making[key]) if (typeof e.notes === 'string') expect(cited.test(e.notes), `${e.id} shows an id to the player`).toBe(false);
  });
});
