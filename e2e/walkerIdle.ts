export type WalkTile = { x: number; y: number };
export type WalkerState = WalkTile & { biome: string | null; moving: boolean; queued: number; pending: boolean };
export type WalkingWindow = Window & { __walker?: () => WalkerState };

/** Scene-owned movement state, usable as a browser-side wait predicate. */
export function walkerIdle(target?: WalkTile): boolean {
  const walker = (window as WalkingWindow).__walker?.();
  return Boolean(walker && !walker.moving && !walker.pending && walker.queued === 0 &&
    (!target || walker.x === target.x && walker.y === target.y));
}
