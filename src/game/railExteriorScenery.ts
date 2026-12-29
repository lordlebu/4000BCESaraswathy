import landscapeUrl from '../../assets/railway/exterior-landscapes.webp?no-inline';
import { hoursToPhase, skyAt } from './dayNight';
import { RAIL_SCENERY_REGION_WIDTH, type RailPreviewFrame } from '../world/railPreview';

const TILE = 600;
const HEIGHT = 150;
// Unequal repeat lengths keep ridge, fields and verge from repeating as one motif.
export const railParallaxSpeeds = [.09, .34, .76] as const;
export const railLandscapeArt = landscapeUrl;
const repeat = [539, TILE, 487];

// The same day/night atlas backs the station, open coach and exterior.
let terrain: HTMLImageElement | undefined;
export function railTerrain() {
  if (!terrain || (terrain.complete && !terrain.naturalWidth)) {
    terrain = new Image();
    terrain.src = landscapeUrl;
  }
  return terrain;
}
const exteriorBands = [[0, HEIGHT], [0, HEIGHT], [40, HEIGHT]] as const;
const walkingBands = [[0, HEIGHT], [0, 190], [40, HEIGHT]] as const;
// Bring the ridge above the carriage and fill the ground beneath it in narrow stages.
const portraitBands = [[-72, HEIGHT], [12, 178], [40, HEIGHT]] as const;

export function railSceneryDistance(frame: RailPreviewFrame, coachOffset = 0) {
  return Math.round((frame.sceneryPosition ?? frame.route * RAIL_SCENERY_REGION_WIDTH) + coachOffset);
}

export function railPreviewLight(minute: number) {
  const hour = minute % 1440 / 60;
  const sky = skyAt(hoursToPhase(hour));
  const darkness = hour < 6 ? (6 - hour) / 1.5 : (hour - 18.5) / 2.5;
  return { dark: Math.max(0, Math.min(1, darkness)), sky, colour: `#${sky.colour.toString(16).padStart(6, '0')}` };
}

export function regionBlend(route: number) {
  const position = Math.max(0, Math.min(2, route));
  const from = Math.floor(position);
  const t = Math.max(0, Math.min(1, (position - from - .22) / .56));
  return { from, to: Math.min(2, from + 1), mix: t * t * (3 - 2 * t) };
}

/** Composite complete regions, so transparent foreground pixels never expose a second skyline. */
export function drawExteriorScenery(ctx: CanvasRenderingContext2D, blend: CanvasRenderingContext2D,
  atlas: HTMLImageElement, frame: RailPreviewFrame, distance: number, dark: number,
  drawConsist?: (target: CanvasRenderingContext2D, frame: RailPreviewFrame, distance: number) => void,
  bands: readonly (readonly [top: number, height: number])[] = exteriorBands, viewX = 0) {
  const width = ctx.canvas.width;
  function paint(target: CanvasRenderingContext2D, region: number) {
    railParallaxSpeeds.forEach((speed, depth) => {
      const span = repeat[depth]!;
      const [top, height] = bands[depth]!;
      if (depth === 2) drawConsist?.(target, frame, distance);
      const offset = Math.floor(distance * speed) + 83 * region + 57 * depth + viewX;
      for (let tile = Math.floor(offset / span); tile * span - offset < width; tile++) {
        const mirror = tile % 2 !== 0;
        target.save();
        target.translate(tile * span - offset + (mirror ? span : 0), top);
        if (mirror) target.scale(-1, 1);
        const row = (region * 6 + depth) * HEIGHT;
        if (dark < 1) target.drawImage(atlas, 0, row, span, HEIGHT, 0, 0, span, height);
        if (dark > 0) {
          target.globalAlpha = dark;
          target.drawImage(atlas, 0, row + 3 * HEIGHT, span, HEIGHT, 0, 0, span, height);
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

/** Decorations occupy their own canvas behind the orthogonal walking surface. */
export function startRailSurroundings(canvas: HTMLCanvasElement, frameAt: () => RailPreviewFrame, still = false) {
  const target = canvas.getContext('2d')!;
  const blend = document.createElement('canvas').getContext('2d')!;
  const atlas = railTerrain();
  let width = 0;
  let portrait = false;
  function measure() {
    const { clientWidth: w, clientHeight: h } = canvas;
    width = Math.max(224, Math.min(960, Math.round(w / Math.max(1, h / 190))));
    portrait = w < h;
    if (still) draw();
  }
  const resize = new ResizeObserver(measure);
  resize.observe(canvas);
  let request = 0;
  let previous = '';
  function draw() {
    if (!still) request = requestAnimationFrame(draw);
    if (!atlas.naturalWidth) return;
    const frame = frameAt();
    const distance = railSceneryDistance(frame);
    const signature = `${width}:${portrait}:${frame.route}:${frame.minute}:${distance}`;
    if (signature === previous) return;
    previous = signature;
    if (canvas.width !== width) canvas.width = width;
    target.imageSmoothingEnabled = false;
    const { dark, sky, colour } = railPreviewLight(frame.minute);
    target.clearRect(0, 0, width, canvas.height);
    blend.clearRect(0, 0, blend.canvas.width, blend.canvas.height);
    drawExteriorScenery(target, blend, atlas, frame, distance, dark, undefined, portrait ? portraitBands : walkingBands);
    target.globalAlpha = Math.max(sky.alpha, dark * .32);
    target.fillStyle = colour;
    target.fillRect(0, 0, canvas.width, canvas.height);
    target.globalAlpha = 1;
  }
  if (still) atlas.addEventListener('load', draw);
  measure();
  if (!still) draw();
  return () => {
    resize.disconnect();
    atlas.removeEventListener('load', draw);
    cancelAnimationFrame(request);
  };
}
