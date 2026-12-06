import { artCount } from './art';
import { bindingCandidates, dedicated, ref, textOnly, type VisualBinding } from './visualBinding';

// Species with a commissioned plate. The rest of the field catalogue uses its species marks.
const painted = new Set([
  'aero-moth', 'banded-scavenger-voay', 'basalt-cliff-hornbill', 'black-barked-canopy-tendua',
  'black-striped-siege-bee', 'bone-plated-orca', 'canopy-langur', 'caravan-dromedary',
  'cliff-swift', 'cloud-antelope', 'cloud-lurking-gecko', 'cloud-squirrel',
  'coral-dwelling-moray', 'delta-egret', 'delta-monitor', 'desert-fox',
  'drovers-dog', 'estuary-archer-fish', 'estuary-sawfish', 'floating-island-chameleon',
  'flying-fish-of-the-tethys', 'frilled-shringasaurus', 'gargoyle-bat', 'garudasaur-eagle',
  'giant-blue-ringed-octopus', 'glacial-snow-hare', 'golden-honey-goliath', 'hammerhead-reef-shark',
  'hill-macaque', 'honey-guide-bird', 'indus-unicorn', 'jungle-hornbill',
  'laurasian-wolf', 'lodestone-beetle', 'lothal-marsh-lurker', 'lothal-mud-skipper',
  'lothal-shell-cracker', 'mangrove-crab', 'mangrove-snapping-turtle', 'mappa-mundi-forest-cat',
  'monsoon-crane', 'narmada-cave-bear', 'narmada-cave-crab', 'narmada-honey-guide',
  'narmada-straight-tusk', 'narmada-walking-whale', 'painted-deer', 'panchet-broad-head',
  'plateau-ibex', 'plateau-wolf', 'reef-dwelling-octopus', 'river-otter',
  'saltwater-gator-turtle', 'saraswati-delta-heron', 'scythian-wild-ass', 'shattered-sea-barracuda',
  'shattered-sea-oyster', 'shell-turtle', 'shringasaurus', 'sivatherium',
  'sky-faring-crab', 'soma', 'southern-reef-stingray', 'southern-sea-eagle', 'southern-sea-gull',
  'southern-sea-turtle', 'steppe-plumed-elephantbird', 'tendua', 'tethyan-blue-fin-tuna',
  'tethyan-flying-squid', 'tethyan-mud-snipe', 'tethyan-reef-lurker', 'tethys-leviathan-calf',
  'tethys-pelican', 'upfalling-elver', 'vasuki-indicus', 'vindhya-leopard',
  'vindhya-rock-squirrel', 'zebu'
]);
const fieldMark = textOnly('The field catalogue uses the species mark for this observation.');

export function plateBinding(speciesId: string): VisualBinding {
  return painted.has(speciesId) ? dedicated(ref('plates', speciesId)) : fieldMark;
}

export function plateFor(speciesId: string): string | null {
  return bindingCandidates(plateBinding(speciesId))[0]?.url ?? null;
}

export function plateCount(): number {
  return artCount('plates');
}
