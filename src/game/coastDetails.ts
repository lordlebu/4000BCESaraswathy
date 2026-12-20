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
    case 'cottage': case 'upper': case 'repair': case 'potter':
    case 'house': case 'workshop': case 'court': case 'kiln': case 'yard': return 'brick';
    case 'gallery': case 'causeway': case 'platform': return 'ruins';
    case 'patched': case 'lodge': case 'stall':
    case 'masonry': case 'gate': case 'steps': case 'terrace': case 'arcade': return 'stone';
    case 'rampart': case 'wall': case 'breach': case 'buttress': return 'seawall';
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
    case 'debris': {
      // Follow the broken face of the heap. The light shell seam sits
      // between darker deposits, with a fish spine and potsherds above.
      const skew = variant % 4;
      for (let i = 0; i < 9; i++) {
        const u = 2 + 3 * i, v = 14 + skew + (i < 4 ? i : 7 - i);
        dot('#775341', u, v, 3, 6);
        dot('#d69c67', u, v + 3, 3, 1);
        dot('#ac7851', u, v - 2, 3, 3);
        if (i % 3 !== 1) dot('#f4d9ae', u, v + 1, 2, 1);
      }
      dot('#6a5145', 5, 11, 11, 2);
      dot('#f2dbb0', 4, 10, 11, 1);
      for (const u of [6, 9, 12]) dot('#eace9e', u, 8, 1, 5);
      dot('#853f30', 20, 9 + skew, 5, 4);
      dot('#e19155', 19, 8 + skew, 7, 2);
      dot('#9d5138', 9 + skew, 25, 4, 2);
      break;
    }
    case 'furrow':
      // Dry runnel with missing coping stones and salt-tolerant shoots.
      for (let v = 0; v < 32; v += 4) {
        const u = 10 + Math.min(v, 32 - v) / 4;
        dot('#775c4d94', u, v, 6, 4);
        dot('#f4dcbc', u + 3, v, 2, 4);
        if (variant >> (v / 4) & 1) dot('#917869', u - 3, v, 3, 3);
      }
      for (const u of [5, 9, 24]) {
        const v = (variant >> u & 15) + 10;
        dot('#56654b', u, v, 2, 5);
        dot('#8e9c54', u - 2, v + 1, 2, 2);
        dot('#acb372', u + 2, v - 1, 1, 3);
      }
      break;
    case 'trackway':
      // Toes point down the strand. Leave a stride between impressions.
      for (const [u, v] of [[11, 6], [18, 24]] as const) {
        dot('#493c3b', u - 2, v, 5, 4);
        for (let i = -1; i <= 1; i++) {
          dot('#493c3b', u + i * 3, v + 3, 2, 3);
          dot('#be9f79', u + i * 3, v + 5, 1, 1);
        }
      }
      break;
    case 'posts':
      for (const u of [6, 24]) {
        dot('#38283166', u, 21, 7, 2);
        dot('#573a32', u, 11, 3, 11);
        dot('#cf9b62', u, 10, 3, 2);
      }
      for (let i = 0; i < 16; i++) dot('#a67d50', 9 + i, 17 - Math.floor((8 - i) ** 2 / 16), 1, 1);
      break;
    case 'shingle':
      for (let i = 0; i < 7; i++) {
        const u = 3 + (variant >>> i * 3) % 21, v = 7 + i * 3;
        dot('#51403b8a', u, v, 5, 2);
        dot('#e2c19b', u, v - 1, 4, 2);
      }
      break;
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
    case 'shard':
      // Broken chips continue along the seam, below the standing glass.
      for (const u of [3, 7, 9, 19, 23, 26]) {
        dot('#284847', u, u, 3, 2);
        dot('#83a8a0', u, u, 1, 1);
      }
      break;
  }
}
