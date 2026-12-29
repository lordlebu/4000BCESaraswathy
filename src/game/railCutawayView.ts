import Phaser from 'phaser';
import { MERU_COACH_A, MERU_COACH_B, type MeruCoachId } from '../content/railJourneyState';
import { COACH_HEIGHT, COACH_WIDTH } from '../world/railCoachLayout';
import type { RailPreviewFrame } from '../world/railPreview';
import { drawExteriorScenery, railLandscapeArt, railPreviewLight, railSceneryDistance } from './railExteriorScenery';
import { railWheelPhase } from './railRollingStock';
import { stationPixel } from '../world/railStationLayout';
import type { Point } from '../world/types';
import perimeterArt from '../../assets/railway/cutaway-perimeter.webp?no-inline';
import steamArt from '../../assets/railway/steam.webp?no-inline';

export const RAIL_CUTAWAY_ZOOM = 3;
const COUPLING_GAP = 8;
const COACH_STRIDE = COACH_WIDTH + COUPLING_GAP;
const WHEEL_Y = COACH_HEIGHT + 27;
const TRACK_CONTACT_ROW = 13;
const ENGINE_WIDTH = 144;
const REAR_WALL_TOP = -30;
const ART = 'cutaway-perimeter';
// Atlas rows in tools/railway_cutaway_art.py, all at native size.
const rearWall = { row: 0, width: COACH_WIDTH, height: 43 };
const closedBody = { row: 43, width: COACH_WIDTH, height: 70 };
const gear = { row: 113, width: COACH_WIDTH, height: 24 };
const engine = { row: 137, width: ENGINE_WIDTH, height: 92 };
const wheelRow = 229;
const coupling = { row: 254, width: 24, height: 14 };
const track = { row: 268, width: 96, height: 26 };
const assets = {
  'cutaway-landscapes': railLandscapeArt,
  [ART]: perimeterArt,
  'cutaway-steam': steamArt
} as const;

export function coachSceneryX(coach: MeruCoachId) {
  return coach === MERU_COACH_B ? COACH_STRIDE : 0;
}

export function loadRailCutaway(scene: Phaser.Scene) {
  for (const [key, art] of Object.entries(assets)) scene.load.image(key, art);
}

export function attachRailCutaway(scene: Phaser.Scene, coach: MeruCoachId, frameAt: () => RailPreviewFrame,
  host: HTMLElement, markers: readonly { id: string; at: Point }[]) {
  const ready = Object.keys(assets).every(key => scene.textures.exists(key));
  if (!ready) return false;
  const source = (key: keyof typeof assets) => scene.textures.get(key).getSourceImage() as HTMLImageElement;
  const landscape = source('cutaway-landscapes');
  const perimeter = source(ART);
  // Draw over the old crown and under the original window frames, fittings and passengers.
  scene.textures.get(ART).add('rear-wall', 0, 0, rearWall.row, rearWall.width, rearWall.height);
  scene.add.image(0, REAR_WALL_TOP, ART, 'rear-wall').setOrigin(0).setDepth(.5);
  const steam = source('cutaway-steam');
  const world = document.createElement('canvas').getContext('2d')!;
  const blend = document.createElement('canvas').getContext('2d')!;
  const output = scene.sys.context;
  const camera = scene.cameras.main;
  const openX = coachSceneryX(coach);
  let lastFrame = '';

  function fitCamera() {
    const { displayWidth, displayHeight } = camera;
    // Centre the full carriage on a wide screen. On a narrow screen follow the
    // walker, with enough room past the end posts to reveal the adjacent stock.
    const side = displayWidth >= COACH_WIDTH ? (displayWidth - COACH_WIDTH) / 2 : Math.min(48, displayWidth / 3);
    const height = Math.max(COACH_HEIGHT, displayHeight);
    camera.setBounds(-side, (COACH_HEIGHT - height) / 2, COACH_WIDTH + 2 * side, height);
  }

  const labels = markers.map(({ id, at }) => {
    const element = host.querySelector<HTMLElement>(`[data-door-label="${id}"]`)!;
    const pixel = stationPixel(at);
    const anchor = id === 'platform' ? { x: 128, y: COACH_HEIGHT - 3 } : pixel;
    return { element, anchor, steps: id === 'platform', side: coach === MERU_COACH_A ? 1 : -1 };
  });

  function positionLabels() {
    const { worldView, zoom, width, height } = camera;
    for (const { element, anchor, steps, side } of labels) {
      const x = Math.round((anchor.x - worldView.x) * zoom);
      const y = Math.round((anchor.y - worldView.y) * zoom);
      const visible = x >= 0 && x <= width && y >= 0 && y <= height;
      if (element.hidden === visible) element.hidden = !visible;
      if (!visible) continue;
      const halfWidth = 50;
      const halfHeight = 22;
      const offset = steps ? 0 : 69 * side;
      const preferredX = x + offset;
      const centerX = Math.max(halfWidth, Math.min(width - halfWidth,
        preferredX < halfWidth || preferredX > width - halfWidth ? x - offset : preferredX));
      const centerY = Math.max(halfHeight, Math.min(height - halfHeight, y + (steps ? 56 : 0)));
      const left = centerX - x;
      const top = centerY - y;
      const position = `--door-x:${x}px;--door-y:${y}px;--label-x:${left}px;--label-y:${top}px;--leader-length:${Math.hypot(left, top)}px;--leader-angle:${Math.atan2(top, left)}rad`;
      if (element.getAttribute('style') !== position) element.setAttribute('style', position);
    }
  }

  function drawPart({ row, width, height }: typeof rearWall, x: number, y: number) {
    world.drawImage(perimeter, 0, row, width, height, x, y, width, height);
  }

  function drawWheel(x: number, rail: number, phase: number, size = 25) {
    world.drawImage(perimeter, phase * 25, wheelRow, 25, 25,
      x - Math.floor(size / 2), rail - size + 1, size, size);
  }

  function drawTrain(left: number, top: number, frame: RailPreviewFrame, distance: number) {
    const rail = WHEEL_Y - top;
    const trackOffset = ((distance + left) % track.width + track.width) % track.width;
    for (let x = -trackOffset; x < world.canvas.width; x += track.width) {
      drawPart(track, x, rail - TRACK_CONTACT_ROW);
    }
    const phase = railWheelPhase(frame, distance);
    const engineX = -left - COUPLING_GAP - ENGINE_WIDTH;
    const engineTop = rail - 102;
    if (!frame.reduced && frame.phase !== 'Parked' && frame.phase !== 'Station stop' && frame.phase !== 'Arrived') {
      for (let i = 0; i < 5; i++) {
        const age = ((frame.direction * distance / 63 + i / 5) % 1 + 1) % 1;
        const width = Math.round(11 + age * 22);
        world.globalAlpha = .9 * (1 - age);
        world.drawImage(steam, engineX + 17 + Math.round(57 * age * age),
          engineTop + 12 - Math.round(41 * age) - width / 2, width, Math.round(width * .72));
      }
      world.globalAlpha = 1;
    }
    drawPart(engine, engineX, engineTop);
    drawWheel(engineX + 25, rail, phase, 17);
    for (const x of [54, 86, 118]) drawWheel(engineX + x, rail, phase);
    world.fillStyle = '#312723';
    world.fillRect(engineX + 53, rail - 14, 66, 5);
    world.fillStyle = '#b28d70';
    world.fillRect(engineX + 54, rail - 13, 65, 2);
    for (const x of [54, 86, 118]) world.fillRect(engineX + x - 2, rail - 14, 4, 4);

    for (const x of [0, COACH_STRIDE]) {
      const bodyX = x - left;
      drawPart(coupling, bodyX - 16, rail - 30);
      for (const center of [39, 88, 176, 225]) drawWheel(bodyX + center, rail, phase);
      drawPart(gear, bodyX, rail - 31);
      if (x !== openX) drawPart(closedBody, bodyX, rail - 99);
    }
  }

  function paint() {
    const view = camera.worldView;
    const left = Math.floor(view.x) + openX;
    const top = Math.floor(view.y);
    const width = Math.ceil(view.right) + openX - left;
    const height = Math.ceil(view.bottom) - top;
    if (!width || !height) return;
    const frame = frameAt();
    const distance = railSceneryDistance(frame);
    const signature = `${left}:${top}:${width}:${height}:${distance}:${frame.minute}:${frame.route}:${frame.phase}:${frame.direction}:${frame.reduced}`;
    if (signature !== lastFrame) {
      lastFrame = signature;
      if (world.canvas.width !== width || world.canvas.height !== height) {
        world.canvas.width = width;
        world.canvas.height = height;
      }
      world.imageSmoothingEnabled = false;
      const { dark, sky, colour } = railPreviewLight(frame.minute);
      world.fillStyle = dark > .5 ? '#302b38' : '#cdac86';
      world.fillRect(0, 0, width, height);
      blend.clearRect(0, 0, blend.canvas.width, blend.canvas.height);
      drawExteriorScenery(world, blend, landscape, frame, distance, dark, undefined,
        [[-164 - top, 214], [-111 - top, 340], [50 - top, 172]], left);
      drawTrain(left, top, frame, distance);
      world.globalAlpha = Math.max(sky.alpha, dark * .32);
      world.fillStyle = colour;
      world.fillRect(0, 0, width, height);
      world.globalAlpha = 1;
    }
    output.save();
    output.imageSmoothingEnabled = false;
    output.drawImage(world.canvas, Math.round((left - openX - view.x) * camera.zoom),
      Math.round((top - view.y) * camera.zoom), width * camera.zoom, height * camera.zoom);
    output.restore();
    positionLabels();
    if (host.dataset.cutaway !== coach) host.dataset.cutaway = coach;
  }

  fitCamera();
  scene.scale.on(Phaser.Scale.Events.RESIZE, fitCamera);
  camera.on(Phaser.Cameras.Scene2D.Events.PRE_RENDER, paint);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, fitCamera);
    camera.off(Phaser.Cameras.Scene2D.Events.PRE_RENDER, paint);
    delete host.dataset.cutaway;
  });
  return true;
}
