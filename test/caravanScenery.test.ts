import { expect, it } from 'vitest';
import atlas from '../assets/caravan-flora.json';
import { caravanScenery, type FieldArt } from '../src/game/caravanScenery';
import { caravanRoad } from '../src/world/caravan';
import { expeditionAt } from '../src/content/expeditionDefinitions';
import { prepareExpedition } from '../src/content/expedition';
import { buildExpeditionLayout, footprintsOverlap } from '../src/world/expeditionLayout';
import { roadExpedition } from '../src/world/expeditionTransport';
import { routeFitsVehicle } from '../src/world/expeditionRoute';
import { roadProfile } from '../src/content/roadside';

const definition = expeditionAt('field_map_lothal','poi_lothal_camp')!;
const trip = prepareExpedition(definition,'vehicle_ox_cart',[]);
const { transport } = roadExpedition(trip)!;

// Actual checkpoints from the production build before replacing the artwork.
const baselines = {
  'road-company': ['2335448510','2387143037','1957521034'],
  'herons-at-dawn': ['3745709433','1207230763','2478025469']
};

it('keeps the signed geometry and all solid anchors while dressing distinct habitats', () => {
  const seen = new Set<FieldArt>();
  for (const [name, signatures] of Object.entries(baselines)) {
    const seed = name + '/old-river/0';
    const road = caravanRoad(trip,seed);
    expect(road.map(s => s.signature)).toEqual(signatures);
    for (const [segment, { world, route }] of road.entries()) {
      const layout = buildExpeditionLayout(world,route,definition,transport);
      const profile = roadProfile({...trip,caravan:{seed,segment,signatures,version:1,visited:[],quivers:{}}})!;
      const original = structuredClone(layout.scenery);
      const plan = caravanScenery(layout,profile.biome);
      expect(plan).toEqual(caravanScenery(layout,profile.biome));
      expect(layout.scenery).toEqual(original);
      expect(routeFitsVehicle(layout, transport)).toBe(true);
      expect(plan.filter(p => p.shadow).map(p => [p.x,p.d])).toEqual(
        original.filter(p => p.solid).map(p => [p.x,p.d+p.halfD]));
      const kinds = new Set(plan.map(p => p.art));
      for (const kind of kinds) seen.add(kind);
      expect(kinds.has('woven-bed')).toBe(profile.biome === 'wetland');
      expect(kinds.has('reed-bed')).toBe(profile.biome === 'wetland');
      if (profile.biome === 'wetland') expect([...kinds]).toEqual(expect.arrayContaining(
        ['orchard-gold','orchard-red','orchard-bloom','stilt-root','river-willow']));
      if (profile.biome === 'desert') expect([...kinds]).toEqual(expect.arrayContaining(
        ['wind-thorn','termite-spire','boulders','thorn-scrub']));
      expect(plan.filter(p => !p.shadow).every(p => {
        const key = Math.floor(p.x)+','+Math.floor(p.d);
        return !layout.road.has(key) && !layout.trails!.has(key) &&
          !footprintsOverlap(layout.campSite!.area,{...p,halfX:.23,halfD:.17},.45);
      })).toBe(true);
    }
  }
  expect([...seen]).toEqual(expect.arrayContaining(Object.keys(atlas.frames)));
});
