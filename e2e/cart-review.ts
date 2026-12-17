// Production-art build only. Exercise the real Phaser sprites without changing a save.
import Phaser from 'phaser';
import { CartWheels, expeditionVehicleArt } from '../src/game/expeditionVehicleArt';
import { createRig, drawRig } from '../src/game/cartRenderer';
import { travelAxis, type TravelFacing } from '../src/world/expeditionLayout';
import { GRID } from '../src/game/frames';

const rigs = ['vehicle_ox_cart', 'vehicle_elephantbird_cart'].map(expeditionVehicleArt);
const directions: TravelFacing[] = ['down', 'up', 'right', 'left'];
const frames = [0, 0, 12, 24, 36, 48, 48, 48];
const width = 448;

class CartReview extends Phaser.Scene {
  preload() {
    for (const art of rigs) this.load.spritesheet(art.texture, art.url, art);
  }

  create() {
    const sprites = rigs.map(art => {
      this.textures.get(art.texture).setFilter(Phaser.Textures.FilterMode.NEAREST);
      return createRig(this, art);
    });
    let wheels = new CartWheels();
    let sample = 0;
    const capture = () => {
      const step = sample % frames.length;
      const row = Math.floor(sample / frames.length);
      const rig = Math.floor(row / 8);
      const loaded = row % 8 >= 4;
      const cartFacing = directions[row % 4];
      const axis = travelAxis[cartFacing];
      const offset = frames[step];
      const delta = offset - (frames[step - 1] ?? 0);
      if (!step) wheels = new CartWheels();
      wheels.advance(axis.x * delta, axis.d * delta);
      const x = width / 2 + axis.x * (offset - 96);
      const y = width / 2 + axis.d * (offset - 96);
      for (const image of sprites[1 - rig]) image.setVisible(false);
      drawRig(rigs[rig], sprites[rig], new Map(), wheels, {
        cart: { x: x / GRID, d: y / GRID }, cartFacing, moving: delta > 0,
        cargo: { food: loaded ? 2 : 0 }, strideTime: step * 145,
        along: name => name === 'cart' ? 0 : name === 'yoke' ? .61 : 1.12
      });
      this.game.events.once(Phaser.Core.Events.POST_RENDER, () => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = width;
        canvas.dataset.pivot = [x, y].join(',');
        canvas.getContext('2d')!.drawImage(this.game.canvas, 0, 0);
        document.body.append(canvas);
        if (++sample < 16 * frames.length) this.events.once(Phaser.Scenes.Events.UPDATE, capture);
        else this.game.loop.sleep();
      });
    };
    capture();
  }
}

new Phaser.Game({ type: Phaser.WEBGL, width, height: width, pixelArt: true,
  backgroundColor: '#cbaf83', render: { preserveDrawingBuffer: true }, scene: CartReview });
