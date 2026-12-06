import type { RailAnchor } from '../content/railJourneyState';
import { MERU_BASE_CAMP, MERU_MAP } from '../content/meru';
import type { FieldMapWorld } from './fieldMap';
import { isWalkable } from './generate';
import { MERU_STATION_RESERVE } from './meruFoothills';
import { meruEdgeAllowed } from './meruTraversal';
import type { Point } from './types';

/** Resolve on the loaded bake. Station scenes can use this without re-placing overworld POIs. */
export function railStationLanding(station: RailAnchor, built: FieldMapWorld): Point | undefined {
  if (station.map !== built.fieldMap.id) return;
  const placed = built.placed.find(({ poi }) => poi.id === station.poi);
  if (!placed) return;
  const tile = (at: Point) => built.world.tiles[at.y]?.[at.x];
  const ground = tile(placed.at);
  if (!ground || ground.track || !isWalkable(ground)) return;
  if (station.map !== MERU_MAP || station.poi !== MERU_BASE_CAMP) return placed.at;

  const { approach, north } = MERU_STATION_RESERVE;
  const entrance = { x: approach.x, y: north };
  const gate = tile(entrance);
  const path = tile(approach);
  if (gate?.biome === 'plains' && path?.biome === 'plains' && !gate.track && !path.track &&
    Math.abs(placed.at.x - approach.x) + Math.abs(placed.at.y - approach.y) === 1 &&
    !built.placed.some(({ at }) => at.x === approach.x && (at.y === approach.y || at.y === entrance.y)) &&
    meruEdgeAllowed(ground, path) && meruEdgeAllowed(path, gate)) return entrance;
}
