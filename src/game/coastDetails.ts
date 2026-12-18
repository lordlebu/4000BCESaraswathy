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

// Submerged marks and crops belong to the ground. Buildings live in coastArt.
export function paintDistrict(ctx: CanvasRenderingContext2D, x: number, y: number, cell: CoastCell) {
  const { district, variant } = cell;
  const dot = brush(ctx, x, y);
  switch (district) {
    case 'paddy':
      dot('#52888180', 0, 0, 32, 32);
      if (x % 3 === 0) { dot('#765e3d', 0, 0, 3, 32); dot('#b6ac61', 1, 0, 2, 32); }
      if (y % 2 === 0) { dot('#526e59', 0, 0, 32, 4); dot('#bfa864', 0, 1, 32, 2); }
      rice(dot, variant, (Math.floor(x / 3) + Math.floor(y / 2)) % 3);
      break;
    case 'quay':
      dot('#4e8e9899', 0, 21, 32, 11);
      dot('#bdd3bdaa', variant % 20, 24, 9, 1);
      break;
    case 'glass':
      for (let i = 0; i < 30; i++) dot('#284847', i, i, 3, 2);
      break;
  }
}
