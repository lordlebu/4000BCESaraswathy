import type { CoastCell } from './coastPlan';

// Native 32px review studies, baked into the ground. Keep every mark in its own fog cell.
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

function facade(dot: Brush, stone: boolean, ruined: boolean, seed: number) {
  const dark = stone ? '#433f49' : '#603d32';
  const face = stone ? '#837a76' : '#ab6040';
  const cap = stone ? '#c4b49c' : '#e8ab71';
  dot('#30283355', 4, 15, 27, 15);
  dot(dark, 2, 12, 26, 15);
  for (let i = 0; i < 3; i++) {
    const y = 13 + i * 4;
    const split = 8 + ((seed >> (i * 3)) & 7);
    dot(face, 3, y, split, 3);
    dot(face, 4 + split, y, 23 - split, 3);
    dot(cap, 4, y, split - 2, 1);
    dot(stone ? '#a59a8b' : '#cd7c50', 5 + split, y, 20 - split, 1);
    if (!stone) dot(dark, 20 + (i % 2) * 3, y, 1, 3);
  }
  dot(cap, 2, 25, 26, 1);
  if (!ruined) {
    dot(dark, 2, 4, 26, 10);
    dot(cap, 3, 4, 24, 9);
    dot(face, 5, 6, 20, 5);
    dot(dark, 6, 6, 18, 1);
    dot(cap, 11, 15, 9, 2);
    dot(dark, 13, 17, 5, 9);
    if (stone) dot(dark, 12, 21, 7, 5);
    else if (seed % 2) {
      dot('#864532', 20, 2, 5, 7);
      dot('#edb273', 19, 2, 7, 2);
      dot('#432f2e', 21, 2, 3, 1);
    }
  } else {
    dot(cap, 2, 12, 26, 1);
    dot(face, 3, 6, 5, 6);
    dot(cap, 2, 5, 7, 2);
    dot(face, 21, 9, 4, 4);
    dot('#a59772', 13, 23, 12, 4);
    dot(cap, 19, 27, 5, 2);
  }
}

export function paintDistrict(ctx: CanvasRenderingContext2D, x: number, y: number, cell: CoastCell) {
  const { district, variant } = cell;
  const dot = brush(ctx, x, y);
  switch (district) {
    case 'joints':
      for (let row = 0; row < 4; row++) for (let n = 0; n < 2; n++) {
        const x0 = n * 16 + (row % 2) * 8, y0 = row * 8;
        const seam = (variant >> (n + row)) & 1 ? '#39344166' : '#37324144';
        dot(seam, x0, y0 + 2, 1, 5);
        for (let j = 0; j < 4; j++) {
          dot(seam, (x0 + j * 2) % 32, y0 + 6 + (j >> 1), 2, 1);
          dot(seam, (x0 + 8 + j * 2) % 32, y0 + 7 - (j >> 1), 2, 1);
        }
        dot('#d1c2aa55', x0 + 1, y0 + 3, 1, 3);
      }
      break;
    case 'gate': case 'brokenGate': case 'arcade':
      for (let i = 0; i < 3; i++) {
        dot('#494049', 0, 22 + i * 3, 32, 3);
        dot('#c4b49c', 0, 22 + i * 3, 32, 1);
      }
      for (const u of [2, 21]) {
        const h = district === 'brokenGate' && u === 21 ? 9 : 18;
        dot('#473d45', u, 23 - h, 10, h);
        for (let i = 0; i < h; i += 3) {
          dot('#917e70', u, 20 - i, 8, 3); dot('#b9a893', u, 20 - i, 7, 1);
        }
      }
      if (district !== 'brokenGate') {
        dot('#554d50', 0, 4, 32, 5); dot('#c1b299', 0, 3, 32, 3);
        dot('#a28b73', 3, 1, 26, 2);
        if (district === 'arcade') for (let i = 0; i < 6; i++) dot(i % 2 ? '#b96c47' : '#e1b273', 1 + i * 5, 9, 5, 5);
      }
      break;
    case 'house':
      facade(dot, false, false, variant & ~1);
      dot('#77513d', 2, 20, 27, 1);
      dot('#ecdca5', 6, 20, 5, 5); dot('#847e62', 20, 20, 6, 3);
      break;
    case 'kiln': case 'gallery': case 'masonry': case 'ruin':
      facade(dot, district === 'masonry' || district === 'ruin', district === 'gallery' || district === 'ruin', variant);
      break;
    case 'paddy':
      dot('#52888180', 0, 0, 32, 32);
      if (x % 3 === 0) { dot('#765e3d', 0, 0, 3, 32); dot('#b6ac61', 1, 0, 2, 32); }
      if (y % 2 === 0) { dot('#526e59', 0, 0, 32, 4); dot('#bfa864', 0, 1, 32, 2); }
      rice(dot, variant, (Math.floor(x / 3) + Math.floor(y / 2)) % 3);
      break;
    case 'ghost': case 'orchard':
      dot('#604c47', 14, 9, 3, 16);
      for (let i = 0; i < 6; i++) {
        dot('#5d5046', 13 - i, 13 - i, 2, 3);
        dot('#695344', 16 + i, 10 - i, 2, 3);
        dot('#71634d', 10 + i, 27 - i, 2, 2);
        dot('#988461', 16 + i, 22 + i, 2, 2);
      }
      if (district === 'ghost' || variant % 4 === 0) {
        dot('#71876c', 4, 6, 12, 6); dot('#a9b992', 5, 5, 9, 3);
        dot('#bbbf98', 16, 3, 11, 5); dot('#d1d4ac', 18, 2, 7, 3);
      }
      break;
    case 'quay': case 'wall': case 'steps':
      for (let i = 0; i < (district === 'wall' ? 2 : 5); i++) {
        if (district === 'quay' && i > variant % 5) break;
        dot('#625657', 0, 9 + i * 4, 32, 4);
        dot(district === 'quay' ? '#aa775b' : '#c1b4a2', 0, 9 + i * 4, 32, 2);
        dot('#796b5c', i % 2 * 8 + 4, 9 + i * 4, 1, 3);
      }
      if (district === 'quay') {
        dot('#62989788', 0, 14, 32, 18);
        dot('#bdd3bdaa', variant % 20, 18, 9, 1); dot('#bdd3bdaa', 12, 24, 6, 1);
      }
      break;
    case 'tent': case 'shelter':
      dot('#53423a', 6, 12, 19, 15);
      for (let i = 0; i < 11; i++) {
        dot('#d1a269', 13 - i, 5 + i, 7 + i * 2, 1);
        dot('#a16a49', 18, 5 + i, i, 1);
      }
      dot('#986344', 7, 16, 5, 10); dot('#b87e4d', 18, 16, 6, 10);
      break;
    case 'glass':
      for (let i = 0; i < 30; i++) dot('#284847', i, i, 3, 2);
      break;
  }
}
