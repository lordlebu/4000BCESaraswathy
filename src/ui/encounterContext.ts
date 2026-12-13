import type { GameToUi } from '../game/EventBus';

type Scene = GameToUi['world-ready'];
type Tile = GameToUi['tile-entered'];

// Map alone cannot distinguish two visits or a new walk on the same ground.
export function matchingTile(scene: Scene | null, tile: Tile | null): boolean {
  return !!scene && !!tile && scene.world === tile.world && scene.fieldMapId === tile.fieldMapId;
}

const reported = new Set<string>();
export function unexpectedEncounter(reason: string, map: string): void {
  if (!import.meta.env.DEV || import.meta.env.MODE === 'test' || reported.has(reason)) return;
  reported.add(reason);
  console.warn('[encounters]', reason, map);
}
