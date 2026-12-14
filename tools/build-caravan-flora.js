// Usage: node tools/build-caravan-flora.js [--check]
// Approved 14 December 2026. Source rows give frame, habitat, crop x/y/w/h
// and display width at world scale. Keep the exact sampled RGBA values.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { decodePng, encodePng } = require('./sprite-png');
const assets = path.resolve(__dirname, '../assets');
const crops = require('../assets/source/expedition/old-river-crops.json');
const source = decodePng(path.join(assets, 'source/expedition/old-river-approved.png'));
const size = 512;
const data = Buffer.alloc(size * size * 4);
const frames = {};
for (const [index, [id, habitat, x, y, w, h, width]] of crops.entries()) {
  assert(!frames[id] && x >= 0 && y >= 0 && x+w <= source.width && y+h <= source.height, id);
  const frame = { x: 2 + index%4*128, y: 2 + Math.floor(index/4)*128,
    w: Math.round(width/2), h: Math.round(width*h/w/2) };
  assert(frame.w <= 124 && frame.h <= 124 && frame.y + frame.h < size, id);
  let visible = 0;
  for (let row=0; row<frame.h; row++) for (let col=0; col<frame.w; col++) {
    const u = x + Math.floor((col+.5)*w/frame.w);
    const v = y + Math.floor((row+.5)*h/frame.h);
    const at = (u + v*source.width)*4;
    const into = (frame.x + col + (frame.y + row)*size)*4;
    source.data.copy(data, into, at, at+4);
    if (data[into+3] > 128) visible++;
  }
  assert(visible > frame.w*frame.h*.06, id);
  frames[id] = { frame, habitat };
}
for (const [ext, bytes] of [['png',encodePng(size,size,data)],
  ['json',Buffer.from(JSON.stringify({frames},null,2)+'\n')]]) {
  const file = path.join(assets, 'caravan-flora.'+ext);
  if (process.argv.includes('--check')) assert(fs.readFileSync(file).equals(bytes), 'Rebuild '+file);
  else fs.writeFileSync(file, bytes);
}
