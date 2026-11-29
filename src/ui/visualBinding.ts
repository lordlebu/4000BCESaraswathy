import { artTakes, type ArtSelection } from './art';

export interface ArtRef {
  readonly folder: string;
  readonly key: string;
}

export type VisualBinding =
  | { readonly state: 'dedicated' | 'shared'; readonly art: ArtRef; readonly retry?: readonly ArtRef[] }
  | { readonly state: 'text-only'; readonly reason: string }
  | { readonly state: 'pending'; readonly backlog: string };

export const ref = (folder: string, key: string): ArtRef => ({ folder, key });
export const dedicated = (art: ArtRef, ...retry: ArtRef[]): VisualBinding => ({ state: 'dedicated', art, retry });
export const shared = (art: ArtRef, ...retry: ArtRef[]): VisualBinding => ({ state: 'shared', art, retry });
export const textOnly = (reason: string): VisualBinding => ({ state: 'text-only', reason });
export const pending = (backlog: string): VisualBinding => ({ state: 'pending', backlog });

export function bindingRefs(binding: VisualBinding | undefined): readonly ArtRef[] {
  if (binding?.state !== 'dedicated' && binding?.state !== 'shared') return [];
  return [binding.art, ...(binding.retry ?? [])];
}

export function bindingCandidates(binding: VisualBinding | undefined, pick = 0): ArtSelection[] {
  const refs = bindingRefs(binding);
  const primary = refs[0];
  if (!primary || !artTakes(primary.folder, primary.key).length) return [];
  return refs.flatMap(({ folder, key }) => {
    const takes = artTakes(folder, key);
    return takes.map((_, offset) => {
      const take = ((pick >>> 0) + offset) % takes.length;
      return { folder, key, take, url: takes[take]! };
    });
  });
}

export type VisualContext = Readonly<Record<string, string>>;

export interface VisualRule {
  readonly when: VisualContext;
  readonly binding: VisualBinding;
}

// A specialization must retain all of its parent's constraints.
function specializes(rule: VisualContext, parent: VisualContext): boolean {
  return Object.entries(parent).every(([dimension, value]) => rule[dimension] === value);
}

export function contextualBinding(context: VisualContext, rules: readonly VisualRule[]): VisualBinding | undefined {
  const matching = rules.filter(rule => specializes(context, rule.when));
  return matching.find(rule => matching.every(other => rule === other ||
    (specializes(rule.when, other.when) && !specializes(other.when, rule.when))))?.binding;
}

export function contextualRuleErrors(rules: readonly VisualRule[]): string[] {
  const errors: string[] = [];
  for (const [index, left] of rules.entries()) {
    for (const right of rules.slice(index + 1)) {
      const overlap = Object.entries(left.when).every(([dimension, value]) =>
        right.when[dimension] === undefined || right.when[dimension] === value);
      if (overlap && specializes(left.when, right.when) === specializes(right.when, left.when)) {
        errors.push(`Conflicting selectors ${JSON.stringify(left.when)} and ${JSON.stringify(right.when)}`);
      }
    }
  }
  return errors;
}
