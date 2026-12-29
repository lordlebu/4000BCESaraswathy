import { drawExteriorScenery, railTerrain, railPreviewLight, railSceneryDistance } from './railExteriorScenery';
import steamUrl from '../../assets/railway/steam.webp?no-inline';
import railHead from '../../assets/railway/rail-head-animation.webp?no-inline';
import plateau from '../../assets/railway/plateau-animation.webp?no-inline';
import foothills from '../../assets/railway/foothills-animation.webp?no-inline';
import { passengerTrainArt, stationArt } from './railStationArt';
import { drawRailTrack, RAIL_CONTACT_ROW, railWheelPhase } from './railRollingStock';
import { stationLayout, stationPixel, STATION_HEIGHT, STATION_WIDTH } from '../world/railStationLayout';
import type { RailPreviewFrame } from '../world/railPreview';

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
  const landscapes = railTerrain();
  const host = canvas.parentElement!;
  let travelWidth = 0;
  function measure() {
    const zoom = Math.max(1, Math.round(host.clientHeight / 190));
    travelWidth = Math.min(740, Math.max(224, Math.round(host.clientWidth / zoom)));
  }
  const resize = new ResizeObserver(measure);
  resize.observe(host);
  measure();
  const track = image(passengerTrainArt.groundTrack);
  const steam = image(steamUrl);
  const regionBuffer = document.createElement('canvas').getContext('2d')!;
  const spokes: HTMLCanvasElement[] = [];
  function spokePhase(phase: number) {
    if (spokes[phase]) return spokes[phase];
    const patch = document.createElement('canvas');
    patch.width = patch.height = 17;
    const wheel = patch.getContext('2d')!;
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
    wheel.rotate(phase * Math.PI / 16);
    wheel.drawImage(engine, -129, -74);
    spokes[phase] = patch;
    return patch;
  }
  const plates = new Map<string, { art: HTMLImageElement; foreground: HTMLImageElement; door: number }>();
  let request: number;
  let previous: RailPreviewFrame | undefined;
  const ready = ({ complete, naturalWidth }: HTMLImageElement) => complete && naturalWidth > 0;

  function drawConsist(target: CanvasRenderingContext2D, frame: RailPreviewFrame, distance: number) {
    const width = target.canvas.width;
    const trackTop = 150;
    drawRailTrack(target, track, trackTop, distance);
    target.save();
    // The near railhead is row 26 of the track tile. Both stock sprites end at the tyre.
    target.translate(frame.direction === 1 ? width : 0, trackTop + RAIL_CONTACT_ROW);
    target.scale(-frame.direction, 1);
    target.drawImage(engine, 0, -engine.height);
    if (!frame.reduced) {
      const phase = railWheelPhase(frame, -frame.direction * distance);
      if (phase) target.drawImage(spokePhase(phase), 121, 66 - engine.height);
      if (ready(steam)) {
        // Use the same visual distance as the wheels; no timers or particle simulation.
        for (let i = 0; i < 3; i++) {
          const t = ((frame.direction * distance / 48 + i / 3) % 1 + 1) % 1;
          const w = Math.round(4 + 13 * t);
          target.globalAlpha = .6 * (1 - t);
          target.drawImage(steam, 38 + Math.round(20*t*t), -engine.height - Math.round(14*t),
            w, Math.max(2, Math.round(w / 3)));
        }
        target.globalAlpha = 1;
      }
    }
    target.drawImage(coach, 215, -coach.height);
    target.drawImage(coach, 215 + COACH_STRIDE, -coach.height);
    target.restore();
  }

  function draw() {
    request = requestAnimationFrame(draw);
    const frame = frameAt();
    const travelling = frame.phase === 'Travelling';
    const width = travelling ? travelWidth : EXTERIOR_WIDTH;
    const height = travelling ? 190 : EXTERIOR_HEIGHT;
    const distance = railSceneryDistance(frame);
    if (canvas.width === width && canvas.height === height && previous?.route === frame.route &&
      previous.station === frame.station && previous.direction === frame.direction && previous.phase === frame.phase &&
      previous.platformOffset === frame.platformOffset && previous.minute === frame.minute &&
      previous.reduced === frame.reduced && previous.sceneryPosition === frame.sceneryPosition) return;
    let plate = plates.get(frame.station);
    if (!plate) {
      const layout = stationLayout(frame.station);
      if (!layout) return;
      const art = platforms[layout.asset];
      if (!art) return;
      plate = { art: image(art), foreground: image(stationArt[layout.asset as keyof typeof stationArt].foreground),
        door: stationPixel({ x: layout.boarding[0]!, y: layout.boarding[1]! }).x };
      plates.set(frame.station, plate);
    }
    if (!(ready(plate.art) && ready(plate.foreground) && ready(engine) && ready(coach))) return;
    if (travelling && !(ready(landscapes) && ready(track))) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      context.imageSmoothingEnabled = false;
    }
    previous = frame;
    const { dark, sky, colour } = railPreviewLight(frame.minute);
    if (travelling) {
      drawExteriorScenery(context, regionBuffer, landscapes, frame, distance, dark, drawConsist);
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
      // The portico roof overlaps the track in the Rail-Head projection.
      context.drawImage(plate.foreground, 0, HEADROOM);
    }
    context.globalAlpha = Math.max(sky.alpha, dark * .32);
    context.fillStyle = colour;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.globalAlpha = 1;
  }

  draw();
  return () => { resize.disconnect(); cancelAnimationFrame(request); };
}
