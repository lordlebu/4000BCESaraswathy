import Phaser from 'phaser';
import { MERU_COACH_A, MERU_COACH_B, type MeruCoachId } from '../content/railJourneyState';
import { COACH_HEIGHT, COACH_WIDTH } from '../world/railCoachLayout';
import type { RailPreviewFrame } from '../world/railPreview';
import { drawExteriorScenery, railLandscapeArt, railPreviewLight, railSceneryDistance } from './railExteriorScenery';
import { drawRailTrack, RAIL_CONTACT_ROW, railWheelPhase } from './railRollingStock';
import { passengerTrainArt } from './railStationArt';
import perimeterArt from '../../assets/railway/cutaway-perimeter.webp?no-inline';
import steamArt from '../../assets/railway/steam.webp?no-inline';

export const RAIL_CUTAWAY_ZOOM = 3;
const COUPLING_GAP = 8;
const COACH_STRIDE = COACH_WIDTH + COUPLING_GAP;
const WHEEL_Y = COACH_HEIGHT + 15;
const TRACK_TOP = WHEEL_Y - RAIL_CONTACT_ROW;
const ENGINE_SCALE = .66;
// Rows of cutaway-perimeter.webp. The artwork builder derives these from the approved plates.
const BODY_HEIGHT = 62;
const GEAR_ROW = 62;
const GEAR_HEIGHT = 21;
const COUPLING_ROW = 83;
const WALL_ROW = 96;
const WALL_HEIGHT = 32;
const assets = {
  'cutaway-landscapes': railLandscapeArt,
  'cutaway-track': passengerTrainArt.groundTrack,
  'cutaway-engine': passengerTrainArt.locomotive,
  'cutaway-perimeter': perimeterArt,
  'cutaway-steam': steamArt
} as const;

export function coachSceneryX(coach: MeruCoachId) {
  return coach === MERU_COACH_B ? COACH_STRIDE : 0;
}

export function loadRailCutaway(scene: Phaser.Scene) {
  for (const [key, art] of Object.entries(assets)) scene.load.image(key, art);
}

export function attachRailCutaway(scene: Phaser.Scene, coach: MeruCoachId, frameAt: () => RailPreviewFrame,
  host: HTMLElement) {
  const ready = Object.keys(assets).every(key => scene.textures.exists(key));
  if (!ready) return false;
  const source = (key: keyof typeof assets) => scene.textures.get(key).getSourceImage() as HTMLImageElement;
  const landscape = source('cutaway-landscapes');
  const track = source('cutaway-track');
  const engine = source('cutaway-engine');
  const perimeter = source('cutaway-perimeter');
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

  function drawWheel(image: HTMLImageElement, sourceX: number, sourceY: number,
    x: number, y: number, radius: number, phase: number) {
    if (!phase) return;
    world.save();
    world.translate(x, y);
    // Keep the tyre, axle and frame stationary. Rotate the visible spokes inside them.
    world.beginPath();
    world.arc(0, 0, radius, 0, Math.PI * 2);
    world.arc(0, 0, 2, 0, Math.PI * 2, true);
    world.clip('evenodd');
    world.beginPath();
    world.rect(-radius, 0, radius * 2, radius);
    world.clip();
    world.rotate(phase * Math.PI / 16);
    world.drawImage(image, -sourceX, -sourceY);
    world.restore();
  }

  function drawTrain(left: number, top: number, frame: RailPreviewFrame, distance: number) {
    drawRailTrack(world, track, TRACK_TOP - top, distance + left);
    const phase = railWheelPhase(frame, distance);
    const rail = WHEEL_Y - top;
    world.save();
    world.translate(-left - COUPLING_GAP - Math.round(engine.width * ENGINE_SCALE), rail);
    world.scale(ENGINE_SCALE, ENGINE_SCALE);
    if (!frame.reduced && frame.phase !== 'Parked' && frame.phase !== 'Station stop' && frame.phase !== 'Arrived') {
      for (let i = 0; i < 5; i++) {
        const age = ((distance / 63 + i / 5) % 1 + 1) % 1;
        const width = Math.round(14 + age * 23);
        world.globalAlpha = .87 * (1 - age);
        world.drawImage(steam, 35 + Math.round(62 * age * age), -engine.height - 6 - Math.round(44 * age), width, Math.round(width * .63));
      }
      world.globalAlpha = 1;
    }
    world.drawImage(engine, 0, -engine.height);
    drawWheel(engine, 129, 74, 129, 74 - engine.height, 7, phase);
    world.restore();

    for (const x of [0, COACH_STRIDE]) {
      const bodyX = x - left;
      if (x !== openX) world.drawImage(perimeter, 0, 0, COACH_WIDTH, BODY_HEIGHT,
        bodyX, rail - BODY_HEIGHT - GEAR_HEIGHT + 4, COACH_WIDTH, BODY_HEIGHT);
      world.drawImage(perimeter, 0, GEAR_ROW, COACH_WIDTH, GEAR_HEIGHT,
        bodyX, rail - GEAR_HEIGHT, COACH_WIDTH, GEAR_HEIGHT);
      for (const center of [38, 70, 194, 226]) {
        drawWheel(perimeter, center, GEAR_ROW + 11, bodyX + center, rail - GEAR_HEIGHT + 11, 7, phase);
      }
      world.drawImage(perimeter, 0, COUPLING_ROW, 13, 13, bodyX - 10, rail - 16, 13, 13);
    }
    const wall = WALL_ROW + (coach === MERU_COACH_A ? 0 : WALL_HEIGHT);
    world.drawImage(perimeter, 0, wall, COACH_WIDTH, WALL_HEIGHT,
      openX - left, -30 - top, COACH_WIDTH, WALL_HEIGHT);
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
    const signature = `${left}:${top}:${width}:${height}:${distance}:${frame.minute}:${frame.route}:${frame.phase}:${frame.reduced}`;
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
    const controls = `${Math.max(0, Math.min(camera.height - 48, Math.round((TRACK_TOP + 41 - view.y) * camera.zoom)))}px`;
    if (host.style.getPropertyValue('--rail-cutaway-controls') !== controls) {
      host.style.setProperty('--rail-cutaway-controls', controls);
    }
    if (host.dataset.cutaway !== coach) host.dataset.cutaway = coach;
  }

  fitCamera();
  scene.scale.on(Phaser.Scale.Events.RESIZE, fitCamera);
  camera.on(Phaser.Cameras.Scene2D.Events.PRE_RENDER, paint);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, fitCamera);
    camera.off(Phaser.Cameras.Scene2D.Events.PRE_RENDER, paint);
    delete host.dataset.cutaway;
    host.style.removeProperty('--rail-cutaway-controls');
  });
  return true;
}
