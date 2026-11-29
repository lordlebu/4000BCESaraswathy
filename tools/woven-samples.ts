import { campPeople, doingLine } from '../src/content/campLife';
import { CAMP_KINDS } from '../src/content/encampments';
import type { Circumstance, GameEvent, Occasion } from '../src/content/events';
import { surroundingsAt, wovenFor, type Roll, type Surroundings } from '../src/content/happenings';
import { fieldMaps, npcsAt } from '../src/content/places';
import { rumoursOn, type Rumour } from '../src/content/rumours';
import type { Standing } from '../src/content/standing';
import { DEFAULT_SEED } from '../src/ui/seed';
import { buildFieldMap } from '../src/world/fieldMap';
import { tileHash } from '../src/world/rng';
import type { Point } from '../src/world/types';

export const OCCASIONS: Occasion[] = ['road', 'night', 'arriving', 'working'];
const SHELTERS = ['bedroll', 'tent', 'camp', 'roof', 'settlement', 'palace'];
export const MOMENTS = [
  { timeOfDay: 'morning', weather: 'clear' },
  { timeOfDay: 'afternoon', weather: 'rain' },
  { timeOfDay: 'evening', weather: 'mist' },
  { timeOfDay: 'night', weather: 'storm' }
];

export const now = (occasion: Occasion, over: Partial<Circumstance> = {}): Circumstance => ({
  occasion,
  shelter: occasion === 'night' ? 'roof' : null,
  fieldMapId: 'field_map_lothal',
  day: 3,
  holds: [],
  seen: [],
  ...over
});

export const rollAt = (seed: string, at: Point, salt: string): Roll => (s) => tileHash(seed, at.x, at.y, `${salt}:${s}`);

const STANDING_SAMPLE: readonly Standing[] = ['stranger', 'heard-of', 'known', 'trusted'];

/** One rumour of each kind per map, as `rumoursOn` would find them with nothing done yet. */
const RUMOUR_SAMPLE: Record<string, Rumour[]> = Object.fromEntries(
  fieldMaps.map((m) => {
    const all = rumoursOn(m.id, {
      reached: () => false,
      knowsQuestion: () => false,
      hasNews: () => true,
      whereIs: (id) => npcsAt(m.pointsOfInterest[0]!).some((n) => n.id === id) ? m.pointsOfInterest[0]! : null,
      flags: []
    });
    const kinds: Rumour['kind'][] = ['place', 'person', 'question'];
    return [m.id, kinds.map((kind) => all.find((r) => r.kind === kind)).filter((r): r is Rumour => Boolean(r))];
  })
);

/**
 * Woven events across the five maps, sampled over a spread of tiles, hours, skies and
 * shelters. Built once: it walks every map and the assertions below all read it.
 */
export function sampleWovenHappenings() {
  const out: { map: string; event: GameEvent; around: Surroundings }[] = [];
  for (const map of fieldMaps) {
    const built = buildFieldMap(map, { seed: DEFAULT_SEED });
    const { world } = built;
    const step = Math.max(3, Math.floor(world.width / 12));
    for (let y = 1; y < world.height; y += step) {
      for (let x = 1; x < world.width; x += step) {
        const at = { x, y };
        MOMENTS.forEach((moment, k) => {
          for (const occasion of OCCASIONS) {
            const roll = rollAt(world.seed, at, `${occasion}:${k}`);
            const poiId = occasion === 'arriving' ? built.placed[(x + y) % built.placed.length]?.poi.id : null;
            // Small talk only exists when the player walked up to somebody, so a spread of samples
            // carry what the caller would compute: a standing, warm or cold, with a rumour or none.
            const talk =
              occasion === 'road'
                ? {
                    standing: STANDING_SAMPLE[(x + y + k) % STANDING_SAMPLE.length]!,
                    warm: (x + k) % 3 !== 0,
                    rumour: (x + y) % 2 === 0 ? (RUMOUR_SAMPLE[map.id]?.[(x + k) % 3] ?? null) : null
                  }
                : null;
            // And some arrivals are walking up to a camp, one of each kind across the samples -- and
            // some nights are slept beside one, which is where the fireside templates live.
            const camp =
              (occasion === 'arriving' || occasion === 'night') && (x + y) % 3 === 0
                ? {
                    id: `${map.id}:sample-${x}-${y}`,
                    kind: CAMP_KINDS[(x + y + k) % CAMP_KINDS.length]!,
                    at,
                    from: 1,
                    to: 4,
                    near: built.placed[0]?.poi.id ?? null
                  }
                : null;
            // And some days on the road are spent talking to somebody at a camp, at the meal and away
            // from it, so both of what they offer is reached.
            const campPerson =
              occasion === 'road' && (x + y) % 3 === 0
                ? (() => {
                    const keepers = campPeople(
                      { id: `${map.id}:${x}`, kind: CAMP_KINDS[(x + k) % CAMP_KINDS.length]!, at, from: 1, to: 4, near: null },
                      map.id
                    );
                    const person = keepers[(y + k) % keepers.length]!;
                    return { person, doing: doingLine(person.kind, person.slot, 'chore'), meal: k % 2 === 0 };
                  })()
                : null;
            // And on North Dwarka some days on the road meet the Sinauli wagon on its round.
            const passing = occasion === 'road' && map.id === 'field_map_dwarka' && (x + y) % 3 === 1 ? { id: 'sinauli-wagon', vehicle: 'vehicle_sinauli_wagon' } : null;
            const around = surroundingsAt(world, at, map.id, moment, roll, { poiId, talk, camp, campPerson, passing });
            if (!around) continue;
            // Half the samples have already met this map's stranger, so the second meeting is
            // reachable too -- it needs one fact from the save and nothing else.
            const met = k % 2 && around.stranger ? [around.stranger.id] : [];
            // And the morning samples have sheltered them, so the chain that needs it is reached too.
            const flags = k === 0 && around.stranger ? [`sheltered:${around.stranger.id}`] : [];
            // And some arrivals are somewhere a stranger sent them, so the rumour kept is reached.
            if (occasion === 'arriving' && poiId && k % 2 === 0) {
              flags.push(`told:rumour:place:${poiId}@${poiId}@${map.id}:company_carrier`);
            }
            const c = now(occasion, {
              fieldMapId: map.id,
              shelter: occasion === 'night' ? SHELTERS[k + 1]! : null,
              met,
              flags
            });
            for (const event of wovenFor(c, around, roll)) out.push({ map: map.id, event, around });
          }
        });
      }
    }
  }
  return out;
}
