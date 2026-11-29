import { artCount } from './art';
import { bindingCandidates, ref, shared, textOnly, type VisualBinding } from './visualBinding';

export type MarkKind = 'class' | 'kind' | 'process';

export const illustratedProcesses = ['casting', 'grinding', 'pressing', 'retting'] as const;
const paintedProcesses = new Set<string>(illustratedProcesses);
const categoryGlyph = textOnly('The item or recipe uses the category glyph.');

export function markBinding(namespace: MarkKind, word: string): VisualBinding {
  return namespace === 'process' && paintedProcesses.has(word)
    ? shared(ref('marks', `process-${word}`))
    : categoryGlyph;
}

export function markFor(namespace: MarkKind, word: string): string | null {
  return bindingCandidates(markBinding(namespace, word))[0]?.url ?? null;
}

export function markCount(): number {
  return artCount('marks');
}
