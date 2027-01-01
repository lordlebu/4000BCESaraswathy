// Historical settlement identities and geometry for existing journeys.
import homes from '../../data/settlements.json';
export const homesteads = homes as Homestead[];
export type Homestead = Omit<typeof homes[number], 'grounds'> & { grounds: Ground[] };

import type { Point, World } from '../world/types';
import { isWalkable } from '../world/generate';
import { band } from '../world/classify';
export function homesteadOn(fieldMapId: string): Homestead | null {
  return homesteads.find((h) => h.fieldMapId === fieldMapId) ?? null;
}

const prefix = (fieldMapId: string) => `homestead:${fieldMapId}:`;

export interface HomesteadState {
  /** The ground chosen, once a holder has agreed -- or the one being talked about before that. */
  ground: string | null;
  eased: string[];
  built: string[];
  settled: boolean;
}

export function stateOf(fieldMapId: string, flags: readonly string[]): HomesteadState {
  const p = prefix(fieldMapId);
  const mine = flags.filter((f) => f.startsWith(p)).map((f) => f.slice(p.length));
  const of = (kind: string) => mine.filter((f) => f.startsWith(`${kind}:`)).map((f) => f.slice(kind.length + 1));
  return {
    ground: of('ground')[0] ?? null,
    eased: of('eased'),
    built: of('built'),
    settled: mine.includes('settled')
  };
}
export function agreed(ground: Ground, state: HomesteadState): boolean {
  return state.ground === ground.id && ground.worries.every((w) => state.eased.includes(w.id));
}
export function stagesBuilt(homestead: Homestead, state: HomesteadState): number {
  return homestead.stages.filter((s) => state.built.includes(s.id)).length;
}
export const BUILDABLE = new Set(['plains', 'settlement', 'desert', 'hills']);

/**
 * How far from its place a homestead may stand, in tiles.
 *
 * Measured on 40 Lothal seeds, the nearest two buildable tiles are one or two tiles from the ground
 * on most, and three to eight on the wet ones -- Lothal is a delta. Six covers 39 of 40 for the
 * Eastern Field and 38 of 40 for the granary. Where nothing dry is that close, the ground says so and
 * cannot be built on; the rule about swamp is not bent to fit.
 */
export const BUILD_RADIUS = 6;

/**
 * Whether a building can stand on this tile.
 *
 * Buildable ground, no road, ford, bridge or line, and **no cliff**: a cliff is drawn where a tile
 * stands a height band above a dry neighbour (`cliffAt` in `game/frames.ts`), so a tile whose dry
 * neighbours are all at its own band has no rock face on either side of it.
 */
export function buildable(world: World, at: Point): boolean {
  const tile = world.tiles[at.y]?.[at.x];
  if (!tile || !BUILDABLE.has(tile.biome) || !isWalkable(tile)) return false;
  if (tile.road || tile.ford || tile.bridge || tile.track) return false;
  const mine = band(tile.elevation);
  for (const d of [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }]) {
    const next = world.tiles[at.y + d.y]?.[at.x + d.x];
    if (!next || WATER_GROUND.has(next.biome)) continue;
    if (band(next.elevation) !== mine) return false;
  }
  return true;
}

/** Ground a cliff never draws against. The same set `cliffAt` refuses. */
const WATER_GROUND = new Set(['sea', 'river', 'coast', 'wetland', 'sky_water']);

/**
 * The tiles the mill and the greenhouse stand on, near the ground's place.
 *
 * **Near it, not on it**: the place's own marker is on its tile. The nearest buildable tile takes
 * the mill and the next the greenhouse, which is two tiles wide and so is kept off the mill's own
 * row beside it. Tiles are tried nearest first in a fixed order, so the answer is the same on every
 * machine for the same map. Null when nothing within `BUILD_RADIUS` will do.
 */
export function buildingTiles(world: World, at: Point, placed: readonly Point[]): { mill: Point; greenhouse: Point } | null {
  const taken = new Set(placed.map((p) => `${p.x},${p.y}`));
  const ring: Point[] = [];
  for (let r = 1; r <= BUILD_RADIUS; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        ring.push({ x: at.x + dx, y: at.y + dy });
      }
    }
  }
  const fits = ring.filter((p) => !taken.has(`${p.x},${p.y}`) && buildable(world, p));
  const mill = fits[0];
  if (!mill) return null;
  const greenhouse = fits.find((p) => p !== mill && !(p.y === mill.y && Math.abs(p.x - mill.x) < 2));
  return greenhouse ? { mill, greenhouse } : null;
}
import { discovery, offeredAt } from './knowledge';
import { fieldMap, npc, poi } from './places';
import { STANDINGS, type Standing } from './standing';

export type ApproachKind = 'listen' | 'tongue' | 'show' | 'vouch' | 'offer';

export interface Answer {
  approach: Exclude<ApproachKind, 'listen'>;
  word: string | null;
  discovery: string | null;
  person: string | null;

}

export interface Worry {
  id: string;
  says: string;
  hint: string;
  notThat: string;
  eased: string;
  metBy: Answer[];
}

export interface Ground {
  id: string;
  at: string;
  name: string;
  heldBy: string;
  prose: string;
  worries: Worry[];
  agrees: string;
}

function withFlag(flags: readonly string[], flag: string): string[] {
  return flags.includes(flag) ? [...flags] : [...flags, flag];
}

// ------------------------------------------------------------------------------------------------
// Asking.

/** How well a map must know you before a holder will hear you out. */
export const ASK_FROM: Standing = 'known';

/**
 * Whether the player may ask to build on this ground now, or why not.
 *
 * Refused while the map does not know you -- a holder hears out somebody the place vouches for --
 * and on a second ground once another has been agreed: one homestead a map.
 */
export function mayAsk(
  homestead: Homestead,
  ground: Ground,
  state: HomesteadState,
  standing: Standing
): { ok: true } | { ok: false; why: string } {
  const holder = npc(ground.heldBy)?.name ?? 'The holder';
  const other = state.ground && state.ground !== ground.id ? homestead.grounds.find((g) => g.id === state.ground) : null;
  if (other && agreed(other, state)) return { ok: false, why: `You are building at ${other.name} already.` };
  if (STANDINGS.indexOf(standing) < STANDINGS.indexOf(ASK_FROM)) {
    return { ok: false, why: `${holder} would hear you out once people here know you.` };
  }
  return { ok: true };
}

/** The worry the holder is on, or null once every one is answered. */
export function currentWorry(ground: Ground, state: HomesteadState): Worry | null {
  const onThisGround = state.ground === ground.id ? state.eased : [];
  return ground.worries.find((w) => !onThisGround.includes(w.id)) ?? null;
}

export interface Holdings {
  /** Word ids known. */
  words: readonly string[];
  /** Discovery ids finished. */
  finished: readonly string[];
  /** People helped, anywhere. */
  helped: readonly string[];
}

/** Something the player can say or do in answer, as the card offers it. */
export interface Option {
  kind: ApproachKind;
  /** The discovery, person, word or thing, or null for listening and for a tongue in general. */
  id: string | null;
  label: string;
}

/** The discoveries a map offers, once each -- what can be shown on its grounds. */
function mapDiscoveries(fieldMapId: string): Set<string> {
  const ids = new Set<string>();
  for (const p of fieldMap(fieldMapId)?.pointsOfInterest ?? []) {
    for (const d of offeredAt(p, poi(p)?.discoveries ?? [])) ids.add(d);
  }
  return ids;
}
export function optionsFor(homestead: Homestead, ground: Ground, holdings: Holdings, peopleHere: readonly string[]): Option[] {
  const holder = npc(ground.heldBy);
  const tongue = holder?.language ?? '';
  const out: Option[] = [{ kind: 'listen', id: null, label: 'Listen' }];
  if (tongue && holdings.words.some((w) => w.startsWith(`word_${tongue}_`))) {
    out.push({ kind: 'tongue', id: null, label: `Answer in ${tongue[0]!.toUpperCase()}${tongue.slice(1)}` });
  }
  const named = new Set(ground.worries.flatMap((w) => w.metBy.map((m) => m.discovery).filter((d): d is string => !!d)));
  const onMap = mapDiscoveries(homestead.fieldMapId);
  for (const d of holdings.finished) {
    if (!onMap.has(d) && !named.has(d)) continue;
    out.push({ kind: 'show', id: d, label: `Show: ${discovery(d)?.name ?? d}` });
  }
  for (const who of holdings.helped) {
    if (!peopleHere.includes(who) || who === ground.heldBy) continue;
    out.push({ kind: 'vouch', id: who, label: `Vouch: ${npc(who)?.name ?? who} speaks for you` });
  }
  if (ground.worries.some(w => w.metBy.some(m => m.approach === 'offer'))) {
    out.push({ kind: 'offer', id: null, label: 'Offer help' });
  }
  return out;
}
/** Whether this option answers this worry. */
export function answers(worry: Worry, option: Option, holderTongue: string): boolean {
  return worry.metBy.some((m) => {
    if (m.approach !== option.kind) return false;
    // Any word of their tongue, or the one named: a general "answer in Kia" meets the first only.
    if (m.approach === 'tongue') return m.word === null || m.word === option.id;
    if (m.approach === 'show') return m.discovery === option.id;
    if (m.approach === 'vouch') return m.person === option.id;
    if (m.approach === 'offer') return true;
    return false;
  }) && (option.kind !== 'tongue' || holderTongue.length > 0);
}

export interface Reply {
  /** What the holder says back. */
  says: string;
  /** The flags after it, with the worry eased when it was answered. */
  flags: string[];
  /** Whether that answered the worry. */
  eased: boolean;
  /** Whether every worry is answered now. */
  agreed: boolean;
}

/**
 * Say or do something in answer to the worry the holder is on.
 *
 * Listening draws out the hint. An answer that meets the worry eases it, and the holder's line says
 * so; one that misses gets their `not_that`. Nothing is spent here: an offered thing is shown, not
 * handed over -- the building is what things are spent on.
 */
export function respond(homestead: Homestead, ground: Ground, flags: readonly string[], option: Option): Reply {
  const p = prefix(homestead.fieldMapId);
  let next = [...flags];
  // Talking about a ground makes it the one being talked about, until another is agreed.
  const state = stateOf(homestead.fieldMapId, next);
  if (state.ground !== ground.id && !(state.ground && agreedOn(homestead, state))) {
    next = next.filter((f) => !f.startsWith(`${p}ground:`) && !f.startsWith(`${p}eased:`));
    next = withFlag(next, `${p}ground:${ground.id}`);
  }
  const worry = currentWorry(ground, stateOf(homestead.fieldMapId, next));
  if (!worry) return { says: ground.agrees, flags: next, eased: false, agreed: true };
  if (option.kind === 'listen') return { says: worry.hint, flags: next, eased: false, agreed: false };
  if (!answers(worry, option, npc(ground.heldBy)?.language ?? '')) {
    return { says: worry.notThat, flags: next, eased: false, agreed: false };
  }
  next = withFlag(next, `${p}eased:${worry.id}`);
  const done = agreed(ground, stateOf(homestead.fieldMapId, next));
  return { says: done ? `${worry.eased} -- ${ground.agrees}` : worry.eased, flags: next, eased: true, agreed: done };
}

function agreedOn(homestead: Homestead, state: HomesteadState): boolean {
  const g = homestead.grounds.find((x) => x.id === state.ground);
  return g ? agreed(g, state) : false;
}
