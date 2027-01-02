import type { Point } from './types';
export const ascentSites = {
  woodland: { x: 17, y: 65 }, halt: { x: 23, y: 58 }, alpine: { x: 12, y: 45 },
  ridge: { x: 21, y: 33 }, high_cave: { x: 13, y: 22 }, threshold: { x: 18, y: 15 },
  lake: { x: 15, y: 9 }, terrace: { x: 24, y: 6 }
} as const;

// Cross-sections of the same drainage. Pinches can be walked back down in any state.
const sections = [
  [2, 21, 4], [7, 19, 13], [11, 18, 10], [15, 18, 2], [18, 16, 1],
  [22, 13, 7], [26, 15, 2], [32, 21, 9], [38, 16, 1], [45, 12, 10],
  [51, 16, 2], [58, 22, 11], [63, 18, 12], [67, 16, 5]
] as const;
export function section(y: number) {
  const i = sections.findIndex(row => row[0] >= y);
  const [a, x, w] = sections[Math.max(0, i - 1)]!;
  const [b, end, width] = sections[Math.max(0, i)]!;
  const t = b === a ? 0 : (y - a) / (b - a);
  return { centre: Math.round(x + (end - x) * t), radius: w + (width - w) * t };
}
export const lakeRadius = (x: number, y: number) => ((x - 12) / 3.5) ** 2 + ((y - 7) / 2.5) ** 2;
export const lake = ({ x, y }: Point) => lakeRadius(x, y) < 1;

// The living beds are visible above the bank. Water itself is a walking surface.
export const protectedBed = ({ x, y }: Point) => (y === 7 && (x === 16 || x === 17)) || (x === 14 && y === 10);
export const forkDistance = (x: number, y: number) =>
  Math.max(Math.abs(y - 59 - .28 * Math.sin(x - 23)), Math.abs(x - 23) - 3);

export function onSlope({ x, y }: Point) {
  if (y < 2 || y > 67) return false;
  const { centre, radius } = section(y);
  return Math.abs(x - centre) <= radius + .78 * Math.sin(x * .87 + y) && !protectedBed({ x, y });
}
