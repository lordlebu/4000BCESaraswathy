import type Phaser from 'phaser';
import { MERU_COACH_B, type MeruCoachId } from '../content/railJourneyState';
import type { RailPreviewFrame } from '../world/railPreview';
import { COACH_WIDTH } from '../world/railCoachLayout';
import { hoursToPhase, skyAt } from './dayNight';

const ATLAS_WIDTH = 320;
const STRIP_TOP = 8;
const STRIP_HEIGHT = 10;
const SPEED = [.16, .46, 1];
const REGION_DISTANCE = 820;
const COACH_DISTANCE = 264;

const unit = (value: number) => Math.max(0, Math.min(1, value));

export function railPreviewLight(minute: number) {
  const hour = minute % 1440 / 60;
  const sky = skyAt(hoursToPhase(hour));
  const dark = hour < 6 ? unit((6 - hour) / 1.5) : unit((hour - 18.5) / 2.5);
  return { dark, sky, colour: `#${sky.colour.toString(16).padStart(6, '0')}` };
}

function canvasLayer(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  context.imageSmoothingEnabled = false;
  return { canvas, context };
}

export function attachRailWindowView(scene: Phaser.Scene, coach: MeruCoachId, frameAt: () => RailPreviewFrame) {
  if (!scene.textures.exists('rail-window-landscapes')) return () => {};
  const loadedAtlas = scene.textures.get('rail-window-landscapes').getSourceImage();
  const loadedMask = scene.textures.get('coach-window-mask').getSourceImage();
  if (!(loadedAtlas instanceof HTMLImageElement) || !(loadedMask instanceof HTMLImageElement)) return () => {};
  const atlas: HTMLImageElement = loadedAtlas;
  const mask: HTMLImageElement = loadedMask;
  const paneHeight = coach === MERU_COACH_B ? 9 : 7;
  const texture = scene.textures.createCanvas('rail-window-composite', COACH_WIDTH, paneHeight)!;
  const output = texture.getContext();
  output.imageSmoothingEnabled = false;
  const light = scene.textures.createCanvas('rail-lantern-light', 56, 32)!;
  const lantern = light.getContext();
  const glow = lantern.createRadialGradient(28, 10, 0, 28, 10, 27);
  glow.addColorStop(0, '#ffd58940');
  glow.addColorStop(.4, '#f9bd5e24');
  glow.addColorStop(1, '#f9bd5e00');
  lantern.fillStyle = glow;
  lantern.fillRect(0, 0, 56, 32);
  light.refresh();
  const lanterns = [60, 207].map(x => scene.add.image(x, 22, light.key).setOrigin(.5, 0).setDepth(2.1));
  scene.add.image(0, STRIP_TOP, texture.key).setOrigin(0).setDepth(1.5);
  const sample = canvasLayer(COACH_WIDTH, paneHeight);
  let lastFrame: RailPreviewFrame | undefined;

  function drawRegion(region: number, night: number, distance: number, opacity: number) {
    if (!opacity) return;
    for (let depth = 0; depth < SPEED.length; depth++) {
      const row = ((region * 2 + night) * 3 + depth) * STRIP_HEIGHT;
      const rounded = Math.round(distance * SPEED[depth]!);
      const offset = ((rounded % ATLAS_WIDTH) + ATLAS_WIDTH) % ATLAS_WIDTH;
      const first = Math.min(COACH_WIDTH, ATLAS_WIDTH - offset);
      sample.context.drawImage(atlas, offset, row, first, STRIP_HEIGHT, 0, 0, first, paneHeight);
      if (first < COACH_WIDTH) sample.context.drawImage(atlas, 0, row, COACH_WIDTH - first, STRIP_HEIGHT,
        first, 0, COACH_WIDTH - first, paneHeight);
    }
    output.globalAlpha = opacity;
    output.drawImage(sample.canvas, 0, 0);
  }

  function draw() {
    const frame = frameAt();
    if (lastFrame?.route === frame.route && lastFrame.minute === frame.minute && lastFrame.windowOffset === frame.windowOffset) return;
    lastFrame = frame;
    const region = Math.floor(frame.route);
    const blend = unit((frame.route - region - .32) / .36);
    const regionMix = blend * blend * (3 - 2 * blend);
    const coachOffset = coach === MERU_COACH_B ? -frame.direction * COACH_DISTANCE : 0;
    const distance = REGION_DISTANCE * frame.route + coachOffset + (frame.windowOffset ?? 0);
    const { dark, sky, colour } = railPreviewLight(frame.minute);
    output.clearRect(0, 0, COACH_WIDTH, paneHeight);
    // Each draw is opaque before mixing. The review assets keep the same shapes by day and night.
    drawRegion(region, 0, distance, 1);
    drawRegion(region, 1, distance, dark);
    if (regionMix) {
      // Mix the second region's day and night in their proper proportions.
      const nightOpacity = regionMix * dark;
      drawRegion(region + 1, 0, distance, nightOpacity < 1 ? regionMix * (1 - dark) / (1 - nightOpacity) : 0);
      drawRegion(region + 1, 1, distance, nightOpacity);
    }
    output.globalAlpha = sky.alpha * (1 - dark);
    output.fillStyle = colour;
    output.fillRect(0, 0, COACH_WIDTH, paneHeight);
    output.globalAlpha = 1;
    output.globalCompositeOperation = 'destination-in';
    output.drawImage(mask, 0, STRIP_TOP, COACH_WIDTH, paneHeight, 0, 0, COACH_WIDTH, paneHeight);
    output.globalCompositeOperation = 'source-over';
    for (const lamp of lanterns) lamp.setAlpha(dark * .8);
    texture.refresh();
  }
  draw();
  return draw;
}
