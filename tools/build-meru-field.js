// Repack the original terrain and new Meru sprites without changing source RGBA.
// Run from the project root. Roof and base rectangles share one copy of the pixels.
const fs = require('node:fs');
const { decodePng, encodePng } = require('./sprite-png');
const ground = decodePng('assets/meru/foothills.png');
const kit = decodePng('assets/source/meru-clearing-kit.png');
const rail = decodePng('assets/source/meru-rail-plants.png');
const verges = decodePng('assets/source/meru-verges.png');
const { frames } = require('../assets/meru/foothills.json');
const width = ground.width;
let cursor = 1;
let y = ground.height + 1;
const height = y + 184;
const data = Buffer.alloc(width * height * 4);
ground.data.copy(data);

function sprite(source, name, left, top, w, h, targetWidth, targetHeight, split) {
  if (left + w > source.width || top + h > source.height ||
      cursor + targetWidth > width || y + targetHeight > height) throw Error(name);
  const x = cursor;
  for (let j = 0; j < targetHeight; j++) {
    const row = top + Math.floor((j + .5) * h / targetHeight);
    for (let i = 0; i < targetWidth; i++) {
      const col = left + Math.floor((i + .5) * w / targetWidth);
      const at = (row * source.width + col) * 4;
      source.data.copy(data, ((y + j) * width + x + i) * 4, at, at + 4);
    }
  }
  const frame = { x, y, w: targetWidth, h: targetHeight };
  frames[name] = { frame };
  if (split) {
    frames[name + '-top'] = { frame: { ...frame, h: split } };
    frames[name + '-base'] = { frame: { ...frame, y: y + split, h: targetHeight - split } };
  }
  cursor += targetWidth + 1;
}

sprite(kit, 'lodge', 12, 59, 407, 346, 120, 102, 54);
sprite(kit, 'kitchen', 435, 61, 387, 344, 90, 80, 42);
sprite(kit, 'canvas', 870, 124, 355, 256, 78, 56, 32);
sprite(kit, 'pine', 22, 448, 388, 363, 78, 73, 58);
sprite(kit, 'fir', 488, 439, 280, 372, 56, 74, 64);
sprite(kit, 'moss-rock', 862, 525, 364, 259, 46, 33);
sprite(kit, 'fern', 46, 927, 341, 249, 32, 23);
sprite(kit, 'fire', 496, 926, 261, 241, 35, 32);
sprite(kit, 'tread', 929, 865, 209, 348, 33, 55);

sprite(rail, 'station', 300, 42, 656, 460, 122, 86, 54);
sprite(rail, 'lotus', 190, 925, 316, 260, 38, 31);
sprite(rail, 'bracts', 732, 900, 284, 284, 27, 27);

cursor = 1;
y += 105;
sprite(verges, 'storehouse', 72, 88, 305, 309, 70, 71, 47);
sprite(verges, 'counter', 477, 110, 301, 277, 61, 56, 27);
sprite(verges, 'log', 881, 188, 305, 143, 46, 22);
sprite(verges, 'fronds', 45, 568, 332, 160, 41, 20);
sprite(verges, 'pink', 502, 556, 257, 172, 28, 19);
sprite(verges, 'pebbles', 937, 575, 211, 136, 27, 17);
sprite(verges, 'shelf', 33, 935, 373, 225, 88, 53);
sprite(verges, 'shards', 499, 930, 260, 215, 49, 41);
sprite(verges, 'stairs', 911, 927, 257, 231, 51, 46);

fs.writeFileSync('assets/meru/field.png', encodePng(width, height, data));
fs.writeFileSync('assets/meru/field.json', JSON.stringify({ frames }, null, 2) + '\n');
