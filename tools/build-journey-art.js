// Approved source sheets. Coordinates are measured in source pixels, left/top inclusive.
// Run from the repository root with --check to compare every published frame.
const { decodePng, encodePng } = require('./sprite-png');
const fs = require('node:fs');
const input = name => decodePng('assets/source/journeys/' + name + '.png');
const bird = input('elephantbird'), stations = input('stations');
const canvas = (width,height) => ({ width,height,data:Buffer.alloc(width*height*4) });
function write(path, {width,height,data}) {
  const bytes = encodePng(width,height,data);
  if (process.argv.includes('--check')) {
    if (!fs.readFileSync(path).equals(bytes)) throw Error('Rebuild ' + path);
  } else fs.writeFileSync(path, bytes);
}
function crop(source, [x,y,w,h], width=w, height=h) {
  const out = canvas(width,height);
  for (let j=0;j<height;j++) for (let i=0;i<width;i++) {
    const k = ((y+Math.floor((j+.5)*h/height))*source.width + x+Math.floor((i+.5)*w/width))*4;
    source.data.copy(out.data,4*(j*width+i),k,k+4);
  }
  return out;
}
function paste(target, sprite, x,y) {
  for (let j=0;j<sprite.height;j++) for (let i=0;i<sprite.width;i++) {
    const k=(j*sprite.width+i)*4;
    if (sprite.data[k+3]) sprite.data.copy(target.data,4*((j+y)*target.width+x+i),k,k+4);
  }
}
// Reuse the cart, shafts, cargo and wheels. The bird replaces only the draft animal.
// Each 80 x 64 cell has the same (40,40) pivot and foot line as the existing rig.
const vehicle = decodePng('assets/expedition-vehicle.png');
const columns = [[110,166],[450,168],[770,252],[1145,250]];
for (const [row,y] of [40,389,741].entries()) for (const [dir,[x,w]] of columns.entries()) {
  const width = dir < 2 ? 25 : 38;
  const frame = crop(bird,[x,y,w,296],width,45);
  for (let j=0;j<64;j++) vehicle.data.fill(0,((64*(row+1)+j)*320+dir*80)*4,((64*(row+1)+j)*320+dir*80+80)*4);
  paste(vehicle,frame,80*dir+40-Math.floor(width/2),64*(row+1)+3);
}
write('assets/elephantbird-cart.png',vehicle);

const sites = [
  ['aravali_rail_head', [200,10,420,345], [78,488,598,232], 201],
  ['narmada_plateau', [857,10,457,345], [786,488,596,232], 874],
  ['meru_foothills', [1553,10,460,345], [1490,488,606,232], 1566]
];
const atlas = canvas(3*164,90);
for (const [i,[id,portrait,plate,x]] of sites.entries()) {
  write('src/ui/portraits/station-'+id.replaceAll('_','-')+'-painted.png',crop(stations,portrait,228,Math.round(228*portrait[3]/portrait[2])));
  write('src/ui/places/poi_station_'+id+'-painted.png',crop(stations,plate));
  // The full plate belongs in the folio. On the field keep the rail, shelter and
  // apron, tapering the turf into the surrounding map with a transparent edge.
  const prop = crop(stations,[plate[0]+55,517,482,188],164,64);
  for (let y=0;y<64;y++) for (let x=0;x<164;x++) {
    const edge = Math.min(x,163-x,y,63-y,13-((x-82)/24)**2-((y-30)/10)**2);
    prop.data[(y*164+x)*4+3] *= Math.max(0,Math.min(1,edge/5));
  }
  paste(atlas,prop,164*i,12);
  const keeper = crop(stations,[x,381,52,84],20,32);
  for (let k=0;k<keeper.data.length;k+=4) if (keeper.data[k]>223 &&
    keeper.data[k+1]>216 && keeper.data[k+2]>201) keeper.data[k+3]=0;
  paste(atlas,keeper,164*i+99,44);
}
write('assets/passenger-stations.png',atlas);
