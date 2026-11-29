import { item, material } from '../content/making';
import { artCount, art, artCandidates } from './art';
import type { MarkKind } from './marks';

export function thingCandidates(id?: string, word?: { namespace: MarkKind; value: string }) {
  const kind = id ? item(id)?.kind : null;
  const materialClass = id ? material(id)?.classes[0] : null;
  const category = kind ? `kind-${kind}` : materialClass ? `class-${materialClass}` : null;
  return [
    ...artCandidates('things', [id, category]),
    ...artCandidates('marks', [category ?? (word ? `${word.namespace}-${word.value}` : null)])
  ];
}

/** The exact painted item or material. */
export function thingArt(id: string): string | null {
  return art('things', id);
}

/** How many exist. Used by a test, to keep the loader honest about an empty folder. */
export function thingArtCount(): number {
  return artCount('things');
}
