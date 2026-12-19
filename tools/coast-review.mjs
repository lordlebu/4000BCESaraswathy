// Optional offline preview. NODE_PATH can point at a temporary installation of @napi-rs/canvas.
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
const require = createRequire(import.meta.url);
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const output = 'dump/twin-city-art-review';
mkdirSync(output, { recursive: true });
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true }, appType: 'custom' });
try {
  const load = path => vite.ssrLoadModule('/src/' + path + '.ts');
  const { approvedSizes } = await load('world/saltAndSilt');
  const { fieldMap } = await load('content/places');
  const { bakeWorld, restoreWorld } = await load('world/bake');
  const { buildFieldMap } = await load('world/fieldMap');
  const { replacedLayer } = await load('game/coastPlan');
  const { bakeCoast } = await load('game/coastTerrain');
  const { planScene } = await load('game/scenePlan');
  const atlas = await loadImage('assets/meru/foothills.png');
  const frames = require('../assets/meru/foothills.json').frames;
  globalThis.document = { createElement: () => createCanvas(32, 32) };
  // Exercise the actual bake against a single-slot texture manager across scene entries.
  let canvas, active, uploads;
  const scene = { game: { renderer: {} }, textures: {
    createCanvas(key, w, h) {
      assert(!active, 'Leaked texture from last entry');
      active = key;
      uploads = 0;
      canvas = createCanvas(w, h);
      const context = canvas.getContext('2d');
      return { getContext: () => context, add() {}, refresh() { uploads++; } };
    },
    remove(key) { assert.equal(active, key); active = null; },
    getFrame(_, name) {
      const { x, y } = frames[name].frame;
      return { source: { image: atlas }, cutX: x, cutY: y };
    }
  } };
  const sheet = createCanvas(1200, 1410);
  const page = sheet.getContext('2d');
  page.imageSmoothingEnabled = false;
  page.fillStyle = '#f8f2e4';
  page.fillRect(0, 0, sheet.width, sheet.height);
  const label = (text, x, y, size = 18) => {
    page.font = size + 'px DejaVu Sans';
    page.fillStyle = '#303635';
    page.fillText(text, x, y);
  };
  label('Salt & Silt   /   Layout and ground studies', 30, 49, 32);
  label('jambhudweepa-evening    •    Terrain bake only    •    Phaser actors, POI sprites, bridges, fog and lighting omitted', 30, 82);
  for (const [region, name] of ['lothal','dwarka'].entries()) {
    const row = 126 + region * 632;
    const map = fieldMap('field_map_' + name);
    label(region ? 'North Dwarka' : 'Lothal', 30, row, 24);
    for (const [index, coast] of ['compact','expanded'].entries()) {
      const built = buildFieldMap(map, { seed: 'jambhudweepa-evening', coast });
      const { width, height } = built.world;
      const start = performance.now();
      const terrain = bakeCoast(scene, built);
      const { plan } = terrain;
      assert.equal(uploads, 1);
      console.log(name, coast, Math.round(performance.now() - start), 'ms CPU', planScene(built).filter(p => !replacedLayer(plan[p.y][p.x], p.sheet, !region)).length, 'placements');
      const selected = coast === approvedSizes[map.id];
      const fresh = selected && Buffer.from(canvas.data());
      const left = 30 + index * 578;
      const scale = 352 / height;
      page.drawImage(canvas, left, row + 40, width * scale, 352);
      if (selected) {
        const views = region ? [[20,20,'Market & court'],[14,24,'Basalt'],[32,31,'Seawalls'],[42,37,'Second gate'],[10,28,'Caravan ground']] :
          [[19,21,'Kilns'],[36,15,'Rice belt'],[26,36,'Dockyard'],[36,21,'Eastern Field'],[36,21,'After sowing']];
        for (const [i,[x,y,title]] of views.entries()) {
          const offset = (width - 48) / 2;
          if (!region && i === 4) terrain.restore();
          page.drawImage(canvas, (x+offset)*32-96, y*32-64, 224,160,30+229*i,row+420,224,160);
          label(title, 30+229*i, row+605, 16);
        }
      }
      const result = selected && Buffer.from(canvas.data());
      terrain.dispose();
      terrain.dispose();
      if (selected) {
        const reload = bakeCoast(scene, restoreWorld(bakeWorld(built), map));
        assert(fresh.equals(canvas.data()), 'Reload changed ground pixels');
        if (!region) {
          assert(!fresh.equals(result), 'Sowing had no visible effect');
          reload.restore();
          reload.restore();
          assert.equal(uploads, 2);
          assert(result.equals(canvas.data()), 'Reload changed restored field');
        }
        reload.dispose();
      }
      label(width + ' × ' + height + (selected ? '    /    Approved layout' : ''), left, row + 28);
      for (const [i, { poi, at }] of built.placed.entries()) {
        const x = left + (at.x + .5) * scale, y = row + 40 + (at.y + .5) * scale;
        page.fillStyle = '#fff8dd';
        page.beginPath(); page.arc(x,y,9,0,2*Math.PI); page.fill();
        label(String(i+1), x - (i >= 9 ? 8 : 4), y + 5, 13);
        if (!index) label((i+1) + '  ' + poi.name, left + 366, row + 61 + i * 28, 14);
      }
    }
  }
  writeFileSync(output + '/salt-and-silt.png', sheet.toBuffer('image/png'));
} finally { await vite.close(); }
