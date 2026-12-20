import type Phaser from 'phaser';
import { offsetTravel, type TravelFacing } from '../world/expeditionLayout';
import type { CartWheels, ExpeditionVehicleArt } from './expeditionVehicleArt';
import { depthFor, ROW_SLOT, GRID as TILE_SIZE } from './frames';
import { figureScale } from './player';

type Image = Phaser.GameObjects.Image;

export function createRig(scene: Phaser.Scene, { parts, texture, origin }: ExpeditionVehicleArt) {
  const scale = Math.max(1, figureScale(TILE_SIZE) - 1);
  return parts.map(() => scene.add.image(0, 0, texture).setOrigin(origin.x, origin.y).setScale(scale));
}

export function drawRig(art: ExpeditionVehicleArt, images: Image[], shadows: Map<string, Image>,
  wheels: CartWheels, { cart, cartFacing, cargo, moving, strideTime, along }: {
    cart: { x: number; d: number };
    cartFacing: TravelFacing;
    cargo: Readonly<Record<string, number>>;
    moving: boolean;
    strideTime: number;
    along: (name: string) => number;
  }) {
  const footDepth = (d: number) => depthFor(Math.floor(d), ROW_SLOT.walker) + (d % 1) * 2;
  const anchorAt = (name: string) => offsetTravel(cart, cartFacing, along(name));
  const depths: Record<string, number> = {};
  for (const [name, anchor] of Object.entries(art.anchors)) {
    const at = anchorAt(name);
    const depth = footDepth(at.d + anchor.depth);
    depths[name] = depth;
    const shadow = shadows.get(name);
    shadow?.setPosition(at.x * TILE_SIZE, at.d * TILE_SIZE);
    if (shadow && shadow.depth !== depth - .08) shadow.setDepth(depth - .08);
  }
  const lowDepth = Math.min(...Object.values(depths));
  const stride = Math.floor(strideTime / art.strideMs) % 2;
  const facing = art.directions[cartFacing];
  const hasCargo = Object.values(cargo).some(quantity => quantity > 0);
  for (const [index, part] of art.parts.entries()) {
    const at = anchorAt(part.anchor);
    const row = part.wheelRows?.[wheels.phase] ??
      (moving ? part.movingRows?.[stride] ?? part.row : part.row);
    const depth = (part.betweenAnchors ? lowDepth : depths[part.anchor]!) + part.depth;
    const image = images[index]!;
    image.setPosition(Math.round(at.x * TILE_SIZE), Math.round(at.d * TILE_SIZE));
    const frame = row * 4 + facing;
    if (Number(image.frame.name) !== frame) image.setFrame(frame);
    if (image.depth !== depth) image.setDepth(depth);
    image.setVisible(!part.cargo || hasCargo);
  }
}
