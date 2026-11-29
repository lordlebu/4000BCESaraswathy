import { TWIN_MAP, twinWorldSeed } from '../world/twinGeneration';
import { BODIES, type Headwear, type NpcLook } from './looks';
import type { StrangerCulture } from './travellers';

interface PaintedFace {
  headwear: Headwear;
  skin: readonly string[];
  headDye: string;
  shoulderDye: string;
}
const face = (headwear: Headwear, skin: string, headDye: string, shoulderDye: string): PaintedFace =>
  ({ headwear, skin: skin.split(' '), headDye, shoulderDye });

export const PAINTED_APPEARANCE: Readonly<Record<string, PaintedFace>> = {
  'any-01': face('hood', 'as-painted light', 'charcoal', 'charcoal'),
  'any-02': face('wrap', 'dark deep', 'charcoal', 'charcoal'),
  'asura_hybrid-m-01': face('bare', 'dark deep', 'charcoal', 'ochre'),
  'harappan-f-01': face('hood', 'dark deep', 'madder', 'madder'),
  'harappan-f-02': face('hood', 'as-painted light', 'ochre', 'ochre'),
  'harappan-f-03': face('wrap', 'as-painted dark', 'madder', 'madder'),
  'harappan-f-04': face('wrap', 'as-painted light', 'undyed', 'indigo'),
  'harappan-m-01': face('bare', 'as-painted light', 'charcoal', 'madder'),
  'harappan-m-02': face('wrap', 'as-painted light', 'ochre', 'undyed'),
  'harappan-m-03': face('bare', 'dark deep', 'charcoal', 'indigo'),
  'harappan-m-04': face('bare', 'as-painted light', 'charcoal', 'turmeric'),
  'harappan-m-05': face('turban', 'as-painted light', 'undyed', 'undyed'),
  'harappan-m-06': face('bare', 'light as-painted', 'charcoal', 'leaf'),
  'kia-f-01': face('bare', 'as-painted dark', 'leaf', 'turmeric'),
  'kia-f-02': face('bare', 'as-painted dark', 'madder', 'indigo'),
  'kia-f-03': face('bare', 'light as-painted', 'madder', 'indigo'),
  'kia-f-04': face('bare', 'as-painted dark', 'charcoal', 'leaf'),
  'kia-m-01': face('bare', 'deep dark', 'madder', 'madder'),
  'kia-m-02': face('wrap', 'as-painted dark', 'leaf', 'leaf'),
  'kia-m-03': face('bare', 'dark as-painted', 'charcoal', 'leaf'),
  'kia-m-04': face('bare', 'deep dark', 'charcoal', 'turmeric'),
  'maru-f-01': face('bare', 'as-painted dark', 'charcoal', 'ochre'),
  'maru-f-02': face('bare', 'light as-painted', 'charcoal', 'undyed'),
  'maru-f-03': face('bare', 'dark as-painted', 'charcoal', 'ochre'),
  'maru-m-01': face('bare', 'dark as-painted', 'charcoal', 'madder'),
  'maru-m-02': face('hood', 'dark deep', 'ochre', 'charcoal')
};

const BARE_BODY: Readonly<Record<string, readonly string[]>> = {
  'traveller-adult-m': ['harappan-m-01', 'harappan-m-03', 'harappan-m-06', 'kia-m-01', 'kia-m-04', 'maru-m-01'],
  'traveller-adult-f': ['kia-f-01', 'kia-f-02', 'kia-f-03', 'maru-f-01', 'maru-f-02', 'maru-f-03'],
  'traveller-elder-m': ['harappan-m-04', 'kia-m-03'],
  'traveller-elder-f': ['kia-f-04']
};
const ELDERS = new Set(['harappan-m-04', 'kia-f-04', 'kia-m-03', 'elamite-artisan']);

export function portraitDemographics(id: string): { age: 'adult' | 'elder' | 'unspecified'; gender: 'm' | 'f' | 'unspecified' } {
  if (id.startsWith('any-')) return { age: 'unspecified', gender: 'unspecified' };
  const gender = /-f-/.test(id) || id === 'elamite-seal-keeper' || id === 'elamite-textile-merchant' ? 'f' : 'm';
  return { age: ELDERS.has(id) ? 'elder' : 'adult', gender };
}

interface AppearanceKit { id: string; culture: string; look: NpcLook }

/** Only deal pairs whose sprite silhouettes match the painting. */
export const APPEARANCE_KITS: readonly AppearanceKit[] = Object.entries(PAINTED_APPEARANCE).flatMap(([id, portrait]) => {
  // These two paintings have unmarked clothing. Use them only in the matching regional wardrobe.
  const culture = id === 'any-01' ? 'maru' : id === 'any-02' ? 'harappan' : id.split('-')[0]!;
  if (culture === 'asura_hybrid') {
    return [{ id, culture, look: { body: 'traveller-asura', skin: 'dark', cloth: 'charcoal', second: 'ochre', portraitId: id } }];
  }
  return Object.entries(BODIES).flatMap(([body, palette]) => {
    if (body === 'traveller-asura' || palette.headwear !== portrait.headwear) return [];
    if (palette.headwear === 'bare' && !BARE_BODY[body]?.includes(id)) return [];
    if (palette.face.shoulders === 'cloth' && portrait.headDye !== portrait.shoulderDye) return [];
    if (palette.face.headwear.startsWith('#') && portrait.headDye !== 'undyed') return [];
    const cloth = palette.face.headwear === 'cloth' ? portrait.headDye : portrait.shoulderDye;
    const second = palette.face.shoulders === 'second' ? portrait.shoulderDye : 'undyed';
    return [{ id: `${id}/${body}`, culture,
      look: { body, skin: portrait.skin[0]!, cloth, second, portraitId: id } }];
  });
});

/** Keys are map-qualified NPC IDs. Values identify a painted kit. */
export type NpcAppearanceJournal = Record<string, string>;
export type GeneratedCulture = Exclude<StrangerCulture, 'elamite'>;

const kitsById = new Map(APPEARANCE_KITS.map((kit) => [kit.id, kit]));
let active: { seed: string; journal: NpcAppearanceJournal } | null = null;

export function bindNpcAppearances(seed: string, journal: NpcAppearanceJournal): void {
  active = { seed, journal };
}

export function readNpcAppearances(value: unknown): NpcAppearanceJournal {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([, id]) => typeof id === 'string' && kitsById.has(id)));
}

function journalFor(fieldMapId: string, seed: string): NpcAppearanceJournal | undefined {
  if (!active) return;
  const mapSeed = (value: string) => fieldMapId === TWIN_MAP ? twinWorldSeed(value) : value;
  if (mapSeed(active.seed) === mapSeed(seed)) return active.journal;
}

export function knownNpcKit(fieldMapId: string, seed: string, id: string): NpcLook | undefined {
  const journal = journalFor(fieldMapId, seed);
  return kitsById.get(journal?.[`${fieldMapId}:${id}`] ?? '')?.look;
}

export function knownNpcPortraits(fieldMapId: string, seed: string, keys: readonly string[]): string[] {
  const journal = journalFor(fieldMapId, seed);
  return journal ? keys.flatMap((key) => kitsById.get(journal[key] ?? '')?.look.portraitId ?? []) : [];
}

export function rememberNpcAppearance(journal: NpcAppearanceJournal, key: string, look: NpcLook): void {
  if (Object.hasOwn(journal, key)) return;
  const kit = APPEARANCE_KITS.find((kit) => kit.look.body === look.body && kit.look.portraitId === look.portraitId);
  if (kit) journal[key] = kit.id;
}
