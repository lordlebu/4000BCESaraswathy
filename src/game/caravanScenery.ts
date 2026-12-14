import type atlas from '../../assets/caravan-flora.json';
import { footprintsOverlap, type ExpeditionLayout, type TravelScenery } from '../world/expeditionLayout';
import { tileHash } from '../world/rng';
import type { BiomeId } from '../world/types';

export type RiverFrame = keyof typeof atlas.frames;
export type FieldArt = RiverFrame | 'boulders' | 'shade-tree' | 'verge' | 'shelter' |
  'well' | 'shade' | 'scrub-a' | 'scrub-b' | 'grass' | 'pebbles';
export interface FieldSprite {
  x: number;
  d: number;
  art: FieldArt;
  shadow: number;
}

const fruit = ['orchard-gold','orchard-red','orchard-bloom'] as const;
const distance = (a: TravelScenery, b: TravelScenery) => Math.hypot(a.x-b.x, a.d-b.d);

// Trunks, mounds and outcrops inherit the signed solid footprints. Only low,
// walkable litter and ground cover extend beyond them. No changes to the
// navigation grid, turn reservations, party slots or campsite work stations.
export function caravanScenery(layout: ExpeditionLayout, habitat: BiomeId): FieldSprite[] {
  const { terrain, scenery, layBy, road, trails } = layout;
  const result: FieldSprite[] = [];
  const delta = habitat === 'wetland';
  const dry = habitat === 'desert';
  const tileAt = (x: number, d: number) => terrain.tiles[Math.floor(d)]?.[Math.floor(x)];
  const hash = (p: TravelScenery, salt: string) => tileHash(terrain.seed, Math.round(p.x*10), Math.round(p.d*10), salt);
  const anchors = scenery.filter(p => p.kind === 'tree' || p.kind === 'shrub' || p.kind === 'stone');
  const plants = new Map<TravelScenery,FieldArt>();
  const area = layBy?.area;
  // Pick the nearest suitable shade on the verge of the clearing.
  if (area) {
    const near = anchors.filter(p => Math.hypot(p.x-area.x,p.d-area.d) < 5 && p.d < area.d+.5)
      .sort((a,b) => Math.abs(a.d-area.d)-Math.abs(b.d-area.d));
    if (near[0]) plants.set(near[0], dry ? 'flat-thorn' : 'banyan');
  }

  // Choose a compact group on the higher ground beside the delta road.
  // The boundary is a low planted bed, tucked against the outermost row.
  if (delta) {
    const arable = anchors.filter(p => !plants.has(p) && tileAt(p.x,p.d)?.biome === 'plains');
    // Prefer plots visible together from a single road bend.
    const plots = arable.map(p => {
      const group = arable.filter(q => Math.abs(p.x-q.x)<3.4 && Math.abs(p.d-q.d)<2.65);
      const visible = Math.max(...layout.checkpoints.map(at => group.filter(q =>
        Math.abs(at.x-q.x)<5.25 && q.d-at.d > -1.4 && q.d-at.d < 3.65).length));
      return { group, score: visible*10 + Math.min(group.length,8) };
    });
    const plot = plots.filter(p => p.group.length>=4).sort((a,b) => b.score-a.score)[0]?.group;
    if (plot) {
      plot.sort((a,b) => a.d-b.d || a.x-b.x);
      const offset = hash(plot[0]!, 'harvest') % fruit.length;
      plot.forEach((p,i) => plants.set(p, fruit[(i+offset)%fruit.length]!));
      plants.set(plot.at(-1)!, 'woven-bed');
    }
  }
  const shore = (x: number, d: number) => {
    for (let i=-2; i<=2; i++) for (let j=-2; j<=2; j++) {
      const t = tileAt(x+i,d+j);
      if (t?.biome === 'river' || t?.biome === 'wetland') return true;
    }
    return false;
  };
  const free = anchors.filter(p => !plants.has(p));
  for (const p of free) {
    if (plants.has(p)) continue;
    const t = tileAt(p.x,p.d)!;
    const roll = hash(p, 'copse');
    const wet = delta && shore(p.x,p.d);
    const companions = free.filter(q => q !== p && !plants.has(q) && distance(p,q)<2.45)
      .sort((a,b) => distance(a,p)-distance(b,p));
    const grove: FieldArt[] = wet ? [roll%2 ? 'stilt-root' : 'river-willow','reed-bed','sapling','stilt-root']
      : t.biome === 'hills' ? ['boulders','boulders','thorn-scrub']
      : dry ? [
        (['wind-thorn','termite-spire','flat-thorn','boulders','thorn-scrub','snag'] as const)[roll%6]!,
        'thorn-scrub', roll%2 ? 'termite-spire' : 'root-stump','boulders']
      : delta ? [(['river-willow','shade-tree','sapling','banyan'] as const)[roll%4]!,
        roll%2 ? 'sapling' : 'scrub-a','shade-tree','scrub-b']
      : roll%3 === 0 ? ['snag','root-stump','thorn-scrub','boulders']
      : [roll%2 ? 'flat-thorn' : 'shade-tree','sapling','scrub-b','root-stump'];
    plants.set(p,grove[0]!);
    companions.slice(0,grove.length-1).forEach((other,i) => plants.set(other,grove[i+1]!));
  }

  const addCover = (art: FieldArt, x: number, d: number) => {
    const tile = tileAt(x,d);
    if (!tile || tile.biome === 'river') return;
    const key = tile.x+','+tile.y;
    if (road.has(key) || trails?.has(key)) return;
    // Keep the whole tuft off both wheel tracks, even on a bend.
    for (const dx of [-.3,.3]) for (const dy of [-.22,.22]) {
      const corner = Math.floor(x+dx)+','+Math.floor(d+dy);
      if (road.has(corner) || trails?.has(corner)) return;
    }
    const patch = {x,d,halfX:.23,halfD:.17};
    if (area && footprintsOverlap(area,patch,.45)) return;
    if (result.some(other => Math.abs(other.x-x)<.48 && Math.abs(other.d-d)<.32)) return;
    result.push({x,d,art,shadow:0});
  };
  for (const p of scenery) {
    if (!p.solid) continue;
    const art = plants.get(p) ?? (p.kind === 'well' ? 'well' : dry ? 'shelter' : 'shade');
    result.push({x:p.x, d:p.d+p.halfD, art, shadow:p.halfX*2});
  }
  for (const p of anchors) {
    const art = plants.get(p)!;
    const r = hash(p,'litter');
    const side = r%2 ? 1 : -1;
    if (art === 'boulders' || art === 'termite-spire') {
      addCover('pebbles',p.x+side*.49,p.d+.35);
      addCover('verge',p.x-side*.55,p.d+.22);
    } else if (art === 'snag' || art === 'root-stump' || art === 'banyan') {
      addCover('fallen-limb',p.x+side*.65,p.d+.34);
    } else if (art === 'thorn-scrub' || art.startsWith('scrub')) {
      addCover(r%3 ? 'scrub-b' : 'scrub-a',p.x+side*.55,p.d+.26);
    } else if (!dry) addCover('verge',p.x-side*.54,p.d+.38);
    if (dry && r%3 === 0) continue;
    // Small fans of foliage around the canopy drip line and the foot of outcrops.
    const radius = art === 'banyan' ? .9 : .67;
    for (let i=0; i<(dry ? 3 : 5); i++) {
      const a = (r%19)*.33 + i*1.21;
      const x = p.x + Math.cos(a)*(radius + i*.11);
      const d = p.d + Math.sin(a)*(.52+i*.08);
      const kind = i === 0 && !dry ? 'scrub-a' : i%2 ? 'verge' : 'grass';
      addCover(kind,x,d);
    }
  }
  // Broken bands of reeds along the bank, including the shallow marsh.
  if (delta) for (const row of terrain.tiles) for (const tile of row) {
    if (tile.biome !== 'wetland' && !(tile.biome === 'plains' && shore(tile.x,tile.y))) continue;
    const r = tileHash(terrain.seed,tile.x,tile.y,'reeds');
    if (r%5 > (tile.biome === 'wetland' ? 2 : 0)) continue;
    const x = tile.x+.26 + (r%43)/100;
    const d = tile.y+.27 + ((r>>>8)%50)/100;
    addCover('reed-bed',x,d);
    if (r%3) addCover('reed-bed',x+.52,d+.18);
    addCover('verge',x-.45,d+.4);
  }
  for (const p of scenery) if (!p.solid) addCover(p.variant === 1 ? 'verge' : 'grass',p.x,p.d);
  return result;
}
