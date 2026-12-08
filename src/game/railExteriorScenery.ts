import type { RailPreviewFrame } from '../world/railPreview';

const TILE = 600;
const HEIGHT = 150;
// Unequal repeat lengths keep ridge, fields and verge from repeating as one motif.
const planes = [{ speed: .09, span: 539 }, { speed: .34, span: TILE }, { speed: .76, span: 487 }];

export function regionBlend(route: number) {
  const position = Math.max(0, Math.min(2, route));
  const from = Math.floor(position);
  const t = Math.max(0, Math.min(1, (position - from - .22) / .56));
  return { from, to: Math.min(2, from + 1), mix: t * t * (3 - 2 * t) };
}

/** Composite complete regions, so transparent foreground pixels never expose a second skyline. */
export function drawExteriorScenery(ctx: CanvasRenderingContext2D, blend: CanvasRenderingContext2D,
  atlas: HTMLImageElement, frame: RailPreviewFrame, distance: number, dark: number,
  drawConsist: (target: CanvasRenderingContext2D, frame: RailPreviewFrame, distance: number) => void) {
  const width = ctx.canvas.width;
  function paint(target: CanvasRenderingContext2D, region: number) {
    planes.forEach(({ speed, span }, depth) => {
      if (depth === 2) drawConsist(target, frame, distance);
      const offset = Math.floor(distance * speed) + 83 * region + 57 * depth;
      for (let tile = Math.floor(offset / span); tile * span - offset < width; tile++) {
        const mirror = tile % 2 !== 0;
        target.save();
        target.translate(tile * span - offset + (mirror ? span : 0), depth === 2 ? 40 : 0);
        if (mirror) target.scale(-1, 1);
        const row = (region * 6 + depth) * HEIGHT;
        if (dark < 1) target.drawImage(atlas, 0, row, span, HEIGHT, 0, 0, span, HEIGHT);
        if (dark > 0) {
          target.globalAlpha = dark;
          target.drawImage(atlas, 0, row + 3 * HEIGHT, span, HEIGHT, 0, 0, span, HEIGHT);
        }
        target.restore();
      }
    });
  }
  const { from, to, mix } = regionBlend(frame.route);
  paint(ctx, mix === 1 ? to : from);
  if (mix > 0 && mix < 1) {
    if (blend.canvas.width !== width || blend.canvas.height !== ctx.canvas.height) {
      blend.canvas.width = width;
      blend.canvas.height = ctx.canvas.height;
      blend.imageSmoothingEnabled = false;
    }
    paint(blend, to);
    ctx.globalAlpha = mix;
    ctx.drawImage(blend.canvas, 0, 0);
    ctx.globalAlpha = 1;
  }
}
