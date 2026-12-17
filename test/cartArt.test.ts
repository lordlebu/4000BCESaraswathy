import { createRequire } from 'node:module';
import { expect, it } from 'vitest';
import { CartWheels, expeditionVehicleArt } from '../src/game/expeditionVehicleArt';

const { decodePng } = createRequire(import.meta.url)('../tools/sprite-png.js') as {
  decodePng: (path: string) => { width: number; height: number; data: Buffer };
};

it('advances wheels by distance, including partial steps, and holds the last pose at rest', () => {
  const wheels = new CartWheels();
  wheels.advance(-3, 4);
  wheels.advance(0, -6);
  expect(wheels.phase).toBe(0);
  wheels.advance(1, 0);
  expect(wheels.phase).toBe(1);
  wheels.advance(0, 0);
  expect(wheels.phase).toBe(1);
  wheels.advance(-24, 0);
  expect(wheels.phase).toBe(3);
  wheels.advance(0, 12);
  expect(wheels.phase).toBe(0);
});

for (const vehicle of ['vehicle_ox_cart', 'vehicle_elephantbird_cart']) {
  const art = expeditionVehicleArt(vehicle);
  const atlas = decodePng('assets/' + art.texture + '.png');
  for (const [facing, dir] of Object.entries(art.directions)) {
    it(vehicle + ' keeps the load above the wheels and below the rails facing ' + facing, () => {
      const bed = art.parts.find(part => part.row === 0)!;
      const load = art.parts.find(part => part.cargo)!;
      const edge = art.parts.find(part => part.wheelRows)!;
      expect(load.depth).toBeGreaterThan(bed.depth);
      expect(load.depth).toBeLessThan(edge.depth);
      expect([atlas.width, atlas.height]).toEqual([320, 704]);
      const pixel = (row: number, x: number, y: number) =>
        atlas.data.readUInt32BE(4 * ((row * 64 + y) * atlas.width + dir * 80 + x));
      const rows = edge.wheelRows!;
      const changes = [0, 0, 0, 0];
      let visible = 0;
      for (let y = 0; y < 64; y++) for (let x = 0; x < 80; x++) {
        const cargo = pixel(load.row, x, y) & 255;
        const rail = pixel(edge.row, x, y) & 255;
        if (cargo && !rail) visible++;
        for (const [i, row] of rows.entries()) {
          if (pixel(row, x, y) === pixel(rows[(i + 1) % 4], x, y)) continue;
          changes[i]++;
          expect(cargo).toBe(0);
          expect(y).toBeGreaterThanOrEqual(32);
          expect(pixel(row, x, y) & 255).toBe(rail);
        }
      }
      expect(visible).toBeGreaterThan(100);
      expect(Math.min(...changes)).toBeGreaterThan(40);
    });
  }
}
