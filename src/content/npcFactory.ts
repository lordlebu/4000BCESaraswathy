import { tileHash } from '../world/rng';
import { TWIN_MAP, twinWorldSeed } from '../world/twinGeneration';
import { APPEARANCE_KITS, knownNpcKit, portraitDemographics, type GeneratedCulture } from './npcAppearance';
import type { NpcLook } from './looks';

type Wardrobe = { culture: GeneratedCulture; bodies: readonly string[] } | { culture: 'elamite'; look: NpcLook };
export type NpcBrief = Wardrobe & { id: string; givenName: string; occupation: string };

/** Widen a roster with painted bodies that agree on culture, age, and colors. */
export function npcWardrobe(culture: GeneratedCulture, body: string, elder = false): readonly string[] {
  if (culture === 'maru' && body === 'traveller-nomad') return [body, 'traveller-adult-m', 'traveller-adult-f'];
  if (body !== 'traveller-carrier') return [body];
  if (culture === 'harappan') return [body, 'traveller-adult-m', 'traveller-pilgrim'];
  if (culture !== 'kia') return [body];
  return elder ? ['traveller-elder-m', 'traveller-elder-f'] : [body, 'traveller-adult-f', 'traveller-adult-m'];
}

const PERSONALITIES = ['patient', 'direct', 'curious', 'practical', 'observant', 'reserved', 'generous', 'dry-witted'] as const;
const BACKGROUNDS = ['learned by following an older hand', 'has worked the same route for years', 'changed work after moving households'];
const MOTIVATIONS = ['keep a promise to someone at home', 'finish the work before the weather changes', 'find someone to trade stories with'];
const LANGUAGES = { harappan: 'harappan', kia: 'kia', maru: 'maru', asura_hybrid: 'maru', elamite: 'elamite' } as const;

export function npcProfile(fieldMapId: string, seed: string, person: {
  id: string; givenName: string; role: string; culture: keyof typeof LANGUAGES; look: NpcLook;
}) {
  const key = `${fieldMapId}:${person.id}`;
  const placeSeed = fieldMapId === TWIN_MAP ? twinWorldSeed(seed) : seed;
  const roll = (trait: string, count: number) => tileHash(placeSeed, 0, 0, `npc:${key}:${trait}`) % count;
  const first = roll('first-trait', PERSONALITIES.length);
  const second = (first + 1 + roll('second-trait', PERSONALITIES.length - 1)) % PERSONALITIES.length;
  return {
    key, name: person.givenName, occupation: person.role, culture: person.culture,
    ...portraitDemographics(person.look.portraitId),
    traits: [PERSONALITIES[first], PERSONALITIES[second]],
    attributes: { observation: 1 + roll('observation', 5), endurance: 1 + roll('endurance', 5), craft: 1 + roll('craft', 5) },
    background: BACKGROUNDS[roll('background', BACKGROUNDS.length)],
    motivation: MOTIVATIONS[roll('motivation', MOTIVATIONS.length)],
    language: LANGUAGES[person.culture]
  };
}

/** Deal compatible portraits to the entire visible group, retaining any committed identities. */
export function dealNpcRoster(
  map: string, seed: string, briefs: readonly NpcBrief[], nearby: readonly string[] = []
) {
  const placeSeed = map === TWIN_MAP ? twinWorldSeed(seed) : seed;
  const options = briefs.map((brief) => {
    if ('look' in brief) return { locked: brief.look, eligible: [brief.look] };
    const remembered = knownNpcKit(map, seed, brief.id);
    const near = (look: NpcLook) => Number(nearby.includes(look.portraitId));
    const hash = (id: string) => tileHash(placeSeed, 0, 0, `npc-look:${map}:${brief.id}:${id}`);
    const eligible = APPEARANCE_KITS
      .filter((kit) => kit.culture === brief.culture && brief.bodies.includes(kit.look.body))
      .sort((a, b) => near(a.look) - near(b.look) || hash(a.id) - hash(b.id))
      .map((kit) => kit.look);
    if (!remembered && !eligible.length) throw new Error(`No painted NPC kit for ${map}:${brief.id}`);
    return { locked: remembered, eligible };
  });
  const chosen = options.map(({ locked }) => locked);
  const owners = new Map<string, number>();
  for (const [index, look] of chosen.entries()) {
    if (look) owners.set(look.portraitId, index);
  }

  // A member may give up a portrait to a more restricted one if they have another choice.
  const place = (index: number, tried: Set<string>): boolean => {
    for (const look of options[index]!.eligible) {
      const portrait = look.portraitId;
      if (tried.has(portrait)) continue;
      tried.add(portrait);
      const owner = owners.get(portrait);
      if (owner !== undefined && (options[owner]!.locked || !place(owner, tried))) continue;
      owners.set(portrait, index);
      chosen[index] = look;
      return true;
    }
    return false;
  };
  for (const [index, option] of options.entries()) {
    if (!option.locked) place(index, new Set());
  }

  const counts = new Map<string, number>();
  const used = (id: string) => counts.get(id) ?? 0;
  for (const look of chosen) if (look) counts.set(look.portraitId, used(look.portraitId) + 1);
  return briefs.map(({ givenName, culture, occupation }, index) => {
    const look = chosen[index] ?? options[index]!.eligible.reduce((best, next) =>
      used(next.portraitId) < used(best.portraitId) ? next : best);
    if (!chosen[index]) counts.set(look.portraitId, used(look.portraitId) + 1);
    return { givenName, culture, role: occupation, look, art: look.body };
  });
}
