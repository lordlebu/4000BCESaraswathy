import type Phaser from 'phaser';

type Surface = {
  depth: number; x: number; y: number; displayWidth: number; displayHeight: number;
  originX: number; originY: number; flipX?: boolean; frame?: Phaser.Textures.Frame;
};
type Foreground = Surface & { alpha: number; setAlpha(value: number): unknown };

// Read each intersecting source frame once. The mask follows the frame, including
// animated actors and recoloured sheets, and never changes the source texture.
const masks = new WeakMap<Phaser.Textures.Frame, Uint8Array>();
function mask(frame: Phaser.Textures.Frame) {
  const cached = masks.get(frame);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = frame.cutWidth;
  canvas.height = frame.cutHeight;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY,
    canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const alpha = new Uint8Array(canvas.width * canvas.height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[i * 4 + 3]!;
  masks.set(frame, alpha);
  return alpha;
}

function bounds(s: Surface) {
  const left = s.x - s.originX * s.displayWidth;
  const top = s.y - s.originY * s.displayHeight;
  return {s, left, top, right: left + s.displayWidth, bottom: top + s.displayHeight};
}
type Bounds = ReturnType<typeof bounds>;

function painted({s, left, top}: Bounds) {
  const frame = s.frame;
  if (!frame) return () => true;
  const alpha = mask(frame);
  const sx = frame.realWidth / s.displayWidth, sy = frame.realHeight / s.displayHeight;
  return (x: number, y: number) => {
    const col = Math.floor((x - left) * sx);
    const u = (s.flipX ? frame.realWidth - 1 - col : col) - frame.x;
    const v = Math.floor((y - top) * sy) - frame.y;
    return u >= 0 && v >= 0 && u < frame.cutWidth && v < frame.cutHeight &&
      alpha[v * frame.cutWidth + u]! > 0;
  };
}

function covers(front: Bounds, actor: Bounds) {
  if (front.s.depth <= actor.s.depth) return false;
  const left = Math.max(front.left, actor.left), top = Math.max(front.top, actor.top);
  const right = Math.min(front.right, actor.right), bottom = Math.min(front.bottom, actor.bottom);
  if (left >= right || top >= bottom) return false;
  const roof = painted(front), body = painted(actor);
  for (let y = Math.ceil(top - .5) + .5; y < bottom; y++)
    for (let x = Math.ceil(left - .5) + .5; x < right; x++)
      if (body(x,y) && roof(x,y)) return true;
  return false;
}

// Preserve fog visibility and independent shadows. Restore after the last walker leaves.
const nativeAlpha = new WeakMap<Foreground, number>();
export function revealForeground(foreground: readonly Foreground[], party: readonly Surface[]) {
  const actors = party.map(bounds);
  for (const sprite of foreground) {
    const front = bounds(sprite);
    const overlap = actors.some(actor => covers(front, actor));
    const original = nativeAlpha.get(sprite);
    if (overlap && original === undefined) {
      nativeAlpha.set(sprite, sprite.alpha);
      sprite.setAlpha(sprite.alpha * .55);
    } else if (!overlap && original !== undefined) {
      sprite.setAlpha(original);
      nativeAlpha.delete(sprite);
    }
  }
}
