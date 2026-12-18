import type { CoastCell } from './coastPlan';

// Native 32px field details. Keep every mark in its own fog cell.
function brush(ctx: CanvasRenderingContext2D, x: number, y: number) {
  return (ink: string, u: number, v: number, w: number, h: number) => {
    ctx.fillStyle = ink;
    ctx.fillRect(x * 32 + u, y * 32 + v, w, h);
  };
}
type Brush = ReturnType<typeof brush>;

function rice(dot: Brush, seed: number, stage: number) {
  for (let i = 0; i < 18; i++) {
    const u = 4 + i % 6 * 4 + ((seed >> i) & 1);
    const v = 9 + Math.floor(i / 6) * 8 + ((seed >> (20 - i)) & 3);
    dot('#526746', u, v, 2, 1);
    dot(stage === 2 ? '#ae8841' : '#759339', u, v - stage - 1, 1, stage + 1);
    if (stage) dot(stage === 2 ? '#f3cc6d' : '#c0cf6d', u - 1, v - stage - 2, 2, 2);
  }
}

export function sow(ctx: CanvasRenderingContext2D, plan: CoastCell[][]) {
  for (const [y, row] of plan.entries()) for (const [x, cell] of row.entries()) {
    if (cell.district === 'saline' && !cell.road) rice(brush(ctx, x, y), cell.variant, 1);
  }
}

// Join adjacent foundations before the depth-sorted buildings are raised.
// The material on either side of a lane stops at its own curb.
function baseOf(kind: CoastCell['district']) {
  switch (kind) {
    case 'house': case 'workshop': case 'court': case 'kiln': case 'yard': return 'brick';
    case 'gallery': case 'causeway': case 'platform': return 'ruins';
    case 'masonry': case 'gate': case 'steps': case 'terrace': case 'arcade': return 'stone';
    case 'wall': case 'breach': case 'buttress': return 'seawall';
    case 'quay': case 'dock': return 'wharf';
    default: return null;
  }
}

function foundation(dot: Brush, plan: CoastCell[][], x: number, y: number, cell: CoastCell) {
  const base = baseOf(cell.district);
  if (!base) return;
  const same = (i: number, j: number) => baseOf(plan[j]?.[i]?.district ?? null) === base;
  const stone = base === 'stone' || base === 'seawall';
  const narrow = base === 'ruins' || base === 'wharf';
  const inset = narrow ? 6 : 2;
  const left = same(x - 1, y) ? 0 : inset;
  const right = same(x + 1, y) ? 32 : 32 - inset;
  const top = same(x, y - 1) ? 0 : inset;
  const lower = !same(x, y + 1);
  const bottom = lower ? 26 : 32;
  const width = right - left;
  const edge = stone ? '#776561' : '#8e513c';
  const lip = stone ? '#dfc9a6' : '#e6b278';
  dot(stone ? '#c1aa9499' : narrow ? '#9c6850ac' : '#cb8d5c93', left, top, width, bottom - top);
  if (top) {
    dot(edge, left, top, width, 2);
    dot(lip, left, top, width, 1);
  }
  if (left) dot(lip, left, top, 1, bottom - top);
  if (right < 32) dot(edge, right - 2, top, 2, bottom - top);
  if (lower) {
    dot('#39263869', left, bottom + 3, width, 3);
    dot(edge, left, bottom, width, 4);
    dot(lip, left, bottom, width, 1);
    for (let u = left + 3; u < right; u += stone ? 9 : 6) dot('#442e35a8', u, bottom + 1, 1, 3);
    if (base === 'stone') {
      dot(edge, left, bottom - 4, width, 2);
      dot(lip, left, bottom - 4, width, 1);
    }
  }
  if (cell.district === 'yard') {
    // Rows of drying bricks leave a clear firing lane between the kilns.
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
      const u = 4 + i * 6, v = 6 + j * 4;
      if ((cell.variant >> (i + j * 4) & 7) === 0) continue;
      dot('#934b32', u, v, 5, 3);
      dot('#e89e60', u, v, 5, 1);
    }
  }
}

// Submerged marks and crops belong to the ground. Buildings live in coastArt.
export function paintDistrict(ctx: CanvasRenderingContext2D, x: number, y: number, plan: CoastCell[][]) {
  const cell = plan[y]![x]!;
  const { district, variant } = cell;
  const dot = brush(ctx, x, y);
  foundation(dot, plan, x, y, cell);
  switch (district) {
    case 'basin':
      dot('#93cec4a3', variant % 17, 13, 12, 1);
      break;
    case 'ghost':
    case 'gallery':
      dot('#27493758', 5, 23, 23, 5);
      dot('#a2c48293', 2, 29, 11, 1);
      break;
    case 'paddy':
      if (plan[y]?.[x - 1]?.district !== 'paddy' || plan[y - 1]?.[x]?.district !== 'paddy') {
        for (let i = 0; i < 6; i++) {
          const u = (variant >> i & 3) + 1, v = 5 * i + 4;
          dot('#435937', u, v - 4, 1, 6);
          dot('#b0b754', u + 1, v - 3, 1, 4);
        }
      }
      if (x % 3 === 0) { dot('#765e3d', 0, 0, 3, 32); dot('#b6ac61', 1, 0, 2, 32); }
      if (y % 2 === 0) { dot('#526e59', 0, 0, 32, 4); dot('#bfa864', 0, 1, 32, 2); }
      rice(dot, variant, (Math.floor(x / 3) + Math.floor(y / 2)) % 3);
      break;
    case 'quay':
      dot('#bdd3bdaa', variant % 20, 24, 9, 1);
      break;
    case 'glass':
      for (let i = 0; i < 30; i++) dot('#284847', i, i, 3, 2);
      break;
  }
}
