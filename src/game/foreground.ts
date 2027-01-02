import { GRID, depthFor, ROW_SLOT } from './frames';

type Foreground = {
  depth: number; x: number; y: number; displayWidth: number; displayHeight: number;
  alpha: number; setAlpha(value: number): unknown;
};

// Called on arrival. Leave fog visibility and independent shadows untouched.
const nativeAlpha = new WeakMap<Foreground, number>();
export function revealForeground(foreground: readonly Foreground[], party: readonly {x:number; y:number}[], local = false) {
  for (const sprite of foreground) {
    const covers = party.some(({x,y}) => sprite.depth > depthFor(y, ROW_SLOT.walker) &&
      Math.abs(sprite.x - (x + .5) * GRID) < sprite.displayWidth * .46 &&
      sprite.y - .94 * sprite.displayHeight < (y + .85) * GRID &&
      (!local || sprite.y > (y + .22) * GRID));
    const original = nativeAlpha.get(sprite);
    if (covers && original === undefined) {
      nativeAlpha.set(sprite, sprite.alpha);
      sprite.setAlpha(sprite.alpha * .55);
    } else if (!covers && original !== undefined) {
      sprite.setAlpha(original);
      nativeAlpha.delete(sprite);
    }
  }
}
