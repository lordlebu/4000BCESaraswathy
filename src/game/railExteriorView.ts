import railHead from '../../assets/railway/rail-head-animation.webp?no-inline';
import plateau from '../../assets/railway/plateau-animation.webp?no-inline';
import foothills from '../../assets/railway/foothills-animation.webp?no-inline';
import { passengerTrainArt } from './railStationArt';
import { stationLayout, stationPixel, STATION_HEIGHT, STATION_WIDTH } from '../world/railStationLayout';
import type { RailPreviewFrame } from '../world/railPreview';
import { railPreviewLight } from './railWindowView';

const platforms: Readonly<Partial<Record<string, string>>> = { 'rail-head': railHead, plateau, foothills };
const HEADROOM = 26;
const COACH_DOOR = 128;
const COACH_STRIDE = 263;
const WHEEL_Y = HEADROOM + 67;
export const EXTERIOR_HEIGHT = STATION_HEIGHT + HEADROOM;
export const EXTERIOR_WIDTH = STATION_WIDTH;

function image(url: string) {
  const source = new Image();
  source.src = url;
  return source;
}

export function startRailExterior(canvas: HTMLCanvasElement, frameAt: () => RailPreviewFrame) {
  const context = canvas.getContext('2d')!;
  context.imageSmoothingEnabled = false;
  const engine = image(passengerTrainArt.locomotive);
  const coach = image(passengerTrainArt.coach);
  const plates = new Map<string, { art: HTMLImageElement; door: number }>();
  let request: number;
  let previous: RailPreviewFrame | undefined;
  const ready = ({ complete, naturalWidth }: HTMLImageElement) => complete && naturalWidth > 0;

  function draw() {
    request = requestAnimationFrame(draw);
    const frame = frameAt();
    if (previous?.route === frame.route && previous.minute === frame.minute && previous.reduced === frame.reduced) return;
    let plate = plates.get(frame.station);
    if (!plate) {
      const layout = stationLayout(frame.station);
      if (!layout) return;
      const art = platforms[layout.asset];
      if (!art) return;
      plate = { art: image(art), door: stationPixel({ x: layout.boarding[0]!, y: layout.boarding[1]! }).x };
      plates.set(frame.station, plate);
    }
    if (!(ready(plate.art) && ready(engine) && ready(coach))) return;
    previous = frame;
    context.drawImage(plate.art, 0, 0);
    if (frame.phase !== 'Travelling') {
      const offset = frame.reduced ? 0 : Math.round(frame.platformOffset * 865);
      // The source locomotive faces west. Mirroring the consist retains the same
      // coach-door anchor in either direction.
      context.save();
      context.translate(plate.door + offset, WHEEL_Y);
      context.scale(-frame.direction, 1);
      context.drawImage(coach, -COACH_DOOR, -coach.height);
      context.drawImage(engine, -COACH_DOOR - engine.width + 2, -engine.height);
      context.drawImage(coach, -COACH_DOOR + COACH_STRIDE, -coach.height);
      context.restore();
    }
    const { dark, sky, colour } = railPreviewLight(frame.minute);
    context.globalAlpha = Math.max(sky.alpha, dark * .32);
    context.fillStyle = colour;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.globalAlpha = 1;
  }

  draw();
  return () => cancelAnimationFrame(request);
}
