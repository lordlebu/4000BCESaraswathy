import landscapeUrl from '../../assets/railway/exterior-landscapes.webp?no-inline';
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
  const landscapes = image(landscapeUrl);
  const track = image(passengerTrainArt.groundTrack);
  const wheelPhase = document.createElement('canvas');
  wheelPhase.width = wheelPhase.height = 17;
  function prepareSpokes() {
    const wheel = wheelPhase.getContext('2d')!;
    wheel.imageSmoothingEnabled = false;
    wheel.translate(8, 8);
    wheel.beginPath();
    wheel.arc(0, 0, 7, 0, 2 * Math.PI);
    wheel.arc(0, 0, 3, 0, 2 * Math.PI, true);
    wheel.clip('evenodd');
    // Preserve the connecting rod on the left, the hub, tyre and the rail contact.
    wheel.beginPath();
    wheel.rect(0, -8, 8, 16);
    wheel.rect(-8, -8, 8, 5);
    wheel.clip();
    wheel.rotate(Math.PI / 8);
    wheel.drawImage(engine, -129, -74);
  }
  let spokesReady = false;
  const plates = new Map<string, { art: HTMLImageElement; door: number }>();
  let request: number;
  let previous: RailPreviewFrame | undefined;
  const ready = ({ complete, naturalWidth }: HTMLImageElement) => complete && naturalWidth > 0;

  function draw() {
    request = requestAnimationFrame(draw);
    const frame = frameAt();
    const travelling = frame.phase === 'Travelling';
    const wide = canvas.parentElement!.clientWidth > 650;
    const width = travelling ? (wide ? 740 : 320) : EXTERIOR_WIDTH;
    const height = travelling ? 138 : EXTERIOR_HEIGHT;
    const distance = Math.round(frame.route * 1800 + (frame.windowOffset ?? 0));
    if (canvas.width === width && previous?.route === frame.route && previous.minute === frame.minute &&
      previous.reduced === frame.reduced && previous.windowOffset === frame.windowOffset) return;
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
    if (travelling && !(ready(landscapes) && ready(track))) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      context.imageSmoothingEnabled = false;
    }
    previous = frame;
    const { dark, sky, colour } = railPreviewLight(frame.minute);
    if (travelling) {
      const region = Math.max(0, Math.min(2, Math.round(frame.route)));
      const offset = frame.reduced ? 0 : Math.floor(distance / 5);
      // Mirror alternate panels so each scrolling edge meets its own source edge.
      for (let i = Math.floor(offset / 400); i * 400 - offset < width; i++) {
        context.save();
        context.translate(i * 400 - offset + (i % 2 ? 400 : 0), 0);
        if (i % 2) context.scale(-1, 1);
        for (const night of [0, 1]) {
          context.globalAlpha = night ? dark : 1;
          context.drawImage(landscapes, 0, (region * 2 + night) * 100, 400, 100, 0, 0, 400, 100);
        }
        context.restore();
      }
      const trackTop = 98;
      for (let x = -((distance % track.width + track.width) % track.width); x < width; x += track.width)
        context.drawImage(track, x, trackTop);
      context.save();
      // The near railhead is row 26 of the track tile. Both stock sprites end at the tyre.
      context.translate(frame.direction === 1 ? width : 0, trackTop + 26);
      context.scale(-frame.direction, 1);
      context.drawImage(engine, 0, -engine.height);
      if (!frame.reduced && (Math.floor(distance / 3) & 1)) {
        if (!spokesReady) { prepareSpokes(); spokesReady = true; }
        context.drawImage(wheelPhase, 121, 66 - engine.height);
      }
      context.drawImage(coach, 215, -coach.height);
      context.drawImage(coach, 215 + COACH_STRIDE, -coach.height);
      context.restore();
    } else {
      context.drawImage(plate.art, 0, 0);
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
    context.globalAlpha = Math.max(sky.alpha, dark * .32);
    context.fillStyle = colour;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.globalAlpha = 1;
  }

  draw();
  return () => cancelAnimationFrame(request);
}
