import { artNames } from './art';
import { bindingCandidates, dedicated, ref, textOnly, type VisualBinding } from './visualBinding';

/**
 * The bare name a portrait file carries, for a canon npc id.
 *
 * Exported so the test can check the folder against the cast without repeating the transform --
 * a second copy of this rule is how the file name and the lookup drift apart.
 */
export function portraitName(npcId: string): string {
  return npcId.replace(/^npc_/, '').toLowerCase().replace(/_/g, '-');
}

const painted = new Set([
  'station-aravali-rail-head', 'station-narmada-plateau', 'station-meru-foothills',
  'cove-watcher-ulenna', 'mirlepa', 'priest-kang', 'reedwright-irekha',
  'twin-brickworker', 'twin-gardener', 'twin-handler', 'twin-landingkeeper',
  'twin-maintainer', 'twin-mason', 'twin-stationkeeper', 'twin-waterkeeper',
  'yamantaka'
]);
const original = new Set([
  'anu', 'ardhi', 'asura-princess', 'bekh',
  'cove-watcher-ulenna', 'dala', 'drel', 'hasme',
  'hesh', 'ila', 'jarro', 'kunch',
  'marn', 'moonj', 'odri', 'okhi',
  'pell', 'reedwright-irekha', 'sesh', 'sura',
  'terke', 'thrali', 'tolla', 'twin-brickworker',
  'twin-gardener', 'twin-handler', 'twin-landingkeeper', 'twin-maintainer',
  'twin-mason', 'twin-stationkeeper', 'twin-waterkeeper', 'uma',
  'ushi', 'vessa'
]);
const dialoguePortraits = new Set(['meru-gardener', 'meru-sentinel', 'meru-keeper', 'cave-cook', 'cave-herder', 'guyuk-seed-gleaner', 'sudama']);
const dialogueOnly = textOnly('The speaker is presented by name and dialogue.');

export function portraitBinding(npcId: string): VisualBinding | undefined {
  const name = portraitName(npcId);
  const base = ref('portraits', name);
  if (painted.has(name)) {
    return dedicated(ref('portraits', `${name}-painted`), ...(original.has(name) ? [base] : []));
  }
  if (original.has(name)) return dedicated(base);
  return dialoguePortraits.has(name) ? dialogueOnly : undefined;
}

export function portraitFor(npcId: string): string | null {
  return bindingCandidates(portraitBinding(npcId))[0]?.url ?? null;
}

/**
 * Every name the folder holds. Only used by a test, to keep the loader honest.
 *
 * Asked of the registry rather than kept as a second map, so it cannot report a set the lookup
 * above would miss -- which is exactly the drift a second copy of anything produces here.
 */
export function portraitNames(): string[] {
  return [...new Set(artNames('portraits').map(name => name.replace(/-painted$/, '')))];
}
