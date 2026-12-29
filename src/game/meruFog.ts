import Phaser from 'phaser';
import { band } from '../world/classify';
import { tileHash } from '../world/rng';
import type { Point, World } from '../world/types';

const PIXELS = 8;
const UNKNOWN = Math.round(.6 * 255);
const REMEMBERED = Math.round(.2 * 255);
const TEXTURE = 'meru:fog';
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

/** Irregular contours darken the current tile within its existing visibility state. */
function meruFogAlpha(floor: number, fromUnknown: number, fromMemory: number, fromPlayer: number, contour: number): number {
  const memory = UNKNOWN - (UNKNOWN - REMEMBERED) * smooth(fromUnknown / (.68 + contour));
  // The two shading fields meet at the same value on both sides of a discovery boundary.
  // Vary the falloff width, so the terrain breaks up the contour without exposing unseen ground.
  const light = (1 - smooth((fromPlayer + contour - 1.38) / .82)) * smooth(fromMemory / (.46 + contour));
  return Math.min(UNKNOWN, Math.max(floor, Math.round((memory - REMEMBERED * light) / 4) * 4));
}

function distanceFromShade(x: number, y: number, neighbours: readonly Point[]): number {
  let distanceSquared = 1.3 ** 2;
  for (const cell of neighbours) {
    const dx = Math.max(0, Math.abs(x - cell.x) - .5);
    const dy = Math.max(0, Math.abs(y - cell.y) - .5);
    distanceSquared = Math.min(distanceSquared, dx * dx + dy * dy);
  }
  return Math.sqrt(distanceSquared);
}

/** One scene-sized mask. Only changed cells and their borders are repainted on arrival. */
export function createMeruFog(scene: Phaser.Scene, world: World, tileSize: number, depth: number, conceal = false) {
  const { width, height } = world;
  const texture = scene.textures.createCanvas(TEXTURE, width * PIXELS, height * PIXELS)!;
  const context = texture.getContext();
  const image = context.createImageData(width * PIXELS, height * PIXELS);
  const shades = new Uint8Array(width * height).fill(UNKNOWN);
  const dirty = new Set<number>();
  const phase = (tileHash(world.seed, 0, 0, 'meru-shade') % 100) / 12;
  let lastAt: Point | undefined;
  const veil = conceal ? 255 : UNKNOWN;
  // Opaque banks of mist vary independently of the hidden ground. Keep the
  // coast palette and sampling unchanged. Only opacity changes while walking.
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
    const i = (y * image.width + x) * 4;
    const drift = conceal ? 11 * Math.sin(x / 19 + y / 8 + phase) + 8 * Math.cos(x / 10 - y / 14) : 0;
    image.data.set(conceal ? [76 + drift, 83 + drift, 89 + drift, veil] : [36, 26, 38, veil], i);
  }
  texture.setFilter(conceal ? Phaser.Textures.FilterMode.LINEAR : Phaser.Textures.FilterMode.NEAREST);
  context.putImageData(image, 0, 0);
  texture.refresh();
  scene.add.image(0, 0, TEXTURE).setOrigin(0).setDisplaySize(width * tileSize, height * tileSize).setDepth(depth);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.textures.remove(TEXTURE));

  function invalidate(x: number, y: number, radius: number) {
    for (let ny = Math.max(0, y - radius); ny <= Math.min(height - 1, y + radius); ny++) {
      for (let nx = Math.max(0, x - radius); nx <= Math.min(width - 1, x + radius); nx++) dirty.add(ny * width + nx);
    }
  }

  return {
    set(x: number, y: number, alpha: number) {
      if (x < 0 || x >= width || y < 0 || y >= height || !Number.isInteger(x) || !Number.isInteger(y)) return;
      const index = y * width + x;
      const shade = Math.round(alpha * 255);
      if (shades[index] === shade) return;
      shades[index] = shade;
      invalidate(x, y, 1);
    },
    flush(at: Point) {
      if (!lastAt || lastAt.x !== at.x || lastAt.y !== at.y) {
        if (lastAt) invalidate(lastAt.x, lastAt.y, 3);
        invalidate(at.x, at.y, 3);
        lastAt = { ...at };
      }
      if (!dirty.size) return;
      for (const index of dirty) {
        const x = index % width, y = Math.floor(index / width);
        const own = shades[index]!;
        const rising = band(world.tiles[y]![x]!.elevation);
        const unknown: Point[] = [], memory: Point[] = [];
        if (own !== UNKNOWN) {
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
            const shade = shades[ny * width + nx]!;
            if (shade === UNKNOWN) unknown.push({ x: nx + .5, y: ny + .5 });
            else if (shade === REMEMBERED && own < shade) memory.push({ x: nx + .5, y: ny + .5 });
          }
        }
        for (let py = 0; py < PIXELS; py++) for (let px = 0; px < PIXELS; px++) {
          const pixel = (y * PIXELS + py) * image.width + x * PIXELS + px;
          if (own === UNKNOWN) {
            image.data[pixel * 4 + 3] = veil;
            continue;
          }
          const wx = x + (px + .5) / PIXELS, wy = y + (py + .5) / PIXELS;
          const fromUnknown = distanceFromShade(wx, wy, unknown);
          const fromMemory = own === 0 ? Math.min(fromUnknown, distanceFromShade(wx, wy, memory)) : 0;
          const radial = Math.hypot((wx - at.x - .5) * .91, (wy - at.y - .62) * 1.06);
          const contour = Math.sin(wx * 2.6 + wy * 1.9 + phase) * .10
            + Math.cos(wx * 1.2 - wy * 3.7 + phase) * .065;
          if (!conceal) {
            image.data[pixel * 4 + 3] = meruFogAlpha(own, fromUnknown, fromMemory, radial + rising * .065, contour);
            continue;
          }
          // Feather inside the discovered edge. Keep narrow stretches of remembered trail legible.
          const fringe = world.tiles[y]![x]!.road ? .46 : 1.2 + contour;
          const haze = own === REMEMBERED ? REMEMBERED : REMEMBERED * smooth((radial - 2.1) / 2);
          image.data[pixel * 4 + 3] = veil - (veil - haze) * smooth(fromUnknown / fringe);
        }
        context.putImageData(image, 0, 0, x * PIXELS, y * PIXELS, PIXELS, PIXELS);
      }
      dirty.clear();
      texture.refresh();
    }
  };
}
