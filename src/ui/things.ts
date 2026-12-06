import { item, material } from '../content/making';
import { markBinding, type MarkKind } from './marks';
import { bindingCandidates, dedicated, ref, textOnly, type VisualBinding } from './visualBinding';

const inventoryGlyph = textOnly('Inventory and workshop rows use the object or material glyph.');

export function thingBinding(id?: string, word?: { namespace: MarkKind; value: string }): VisualBinding {
  if (id === 'material_soma_stalk') return dedicated(ref('things', id));
  const kind = id ? item(id)?.kind : null;
  const materialClass = id ? material(id)?.classes[0] : null;
  if (kind || materialClass) return inventoryGlyph;
  return word ? markBinding(word.namespace, word.value) : inventoryGlyph;
}

export function thingCandidates(id?: string, word?: { namespace: MarkKind; value: string }) {
  return bindingCandidates(thingBinding(id, word));
}
