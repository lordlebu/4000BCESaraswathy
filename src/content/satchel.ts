import { nameOf } from './making';
export type Satchel = Record<string, number>;

export const emptySatchel = (): Satchel => ({});

/** How many of something is held. Zero for anything never picked up. */
export function count(satchel: Satchel, id: string): number {
  return satchel[id] ?? 0;
}

export function holds(satchel: Satchel, id: string, n = 1): boolean {
  return count(satchel, id) >= n;
}

/** Add to the satchel. Returns a new Satchel; never mutates. */
export function add(satchel: Satchel, id: string, n = 1): Satchel {
  if (n <= 0) return satchel;
  return { ...satchel, [id]: count(satchel, id) + n };
}

/**
 * Take from the satchel, down to zero and no further.
 *
 * A stack that reaches zero is removed rather than left at 0, so `Object.keys` is the list of
 * what is actually carried and a panel does not have to filter. This also keeps the saved
 * payload from growing a permanent entry for everything ever touched.
 */
export function remove(satchel: Satchel, id: string, n = 1): Satchel {
  const left = count(satchel, id) - n;
  const next = { ...satchel };
  if (left > 0) next[id] = left;
  else delete next[id];
  return next;
}

/** Everything held, as ids, in a stable order so a panel does not reshuffle on every render. */
export function carried(satchel: Satchel): string[] {
  return Object.keys(satchel).sort();
}

/** A line a panel or the diary can print, e.g. "Reed fibre x4". */
export function describe(satchel: Satchel, id: string): string {
  const n = count(satchel, id);
  return n > 1 ? `${nameOf(id)} ×${n}` : nameOf(id);
}

/** How many separate things are carried. Not a limit — there is none — just a count. */
export function distinct(satchel: Satchel): number {
  return Object.keys(satchel).length;
}
