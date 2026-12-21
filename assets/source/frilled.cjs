// Side-on adult, facing left. The near feet bear weight while the far pair
// advances. The raised orange frill echoes the eyespots of the diary plate.
const width=160,height=32;
function paint(){
 const pixels=Buffer.alloc(width*height*4);
 const inks='30282a 514333 736345 968259 b9aa77 e3cf9b 8b412d bf6338 e99552 ffd48b 211d22'.split(' ').map(s=>Buffer.from(s+'ff','hex'));
 for(let f=0;f<4;f++){
  const p=(x,y,c)=>{if(x>=0&&y>=0&&x<40&&y<32)inks[c].copy(pixels,(40*f+y*width+x)*4)};
  const bob=f===1||f===3?1:0;
  const leg=(x,far,step)=>{
   for(let y=21;y<31;y++){
    const j=x+Math.round((y-21)*step/8);
    for(let u=-2;u<=2;u++)if(Math.abs(u)<=(y<25||y===30?2:1))
      p(j+u,y,Math.abs(u)===(y<25||y===30?2:1)||y===30?0:far?1:u===-1?4:2);
   }
  };
  const stride=[0,-2,0,2][f];
  leg(18,true,-stride);leg(28,true,stride);
  for(let x=7;x<40;x++){
   const r=(x-22)/10, h=Math.sqrt(Math.max(0,1-r*r));
   const top=Math.round(x<14?10+(x-7)*.48:x<30?17-6*h:14+(x-30)*.72);
   const base=Math.round(x<14?16+(x-7)*.8:x<30?20+5*h:22+Math.sin((x-30)*.62));
   for(let y=top;y<=base;y++)p(x,y+bob,y===base||y===top?0:y===top+1?4:y>base-3?1:y>top+4?2:3);
   if(x>14&&x<30&&x%4<2)for(let y=1;y<4;y++)p(x+y-2,top+y+bob,2);
  }
  leg(15,false,stride);leg(25,false,-stride);
  const face=[
   '         ##  ##   #',
   '        #57##78###8#',
   '     # #57787887877#',
   '     #5#7867887876#',
   '  #  #45#798797877##',
   '  #5#354#7167176788#',
   '   #45433#86786776#',
   '  ##443223#676766##',
   ' #4535a5223#866678#',
   '#44333221332#5766#',
   '#2a2232221233#76#',
   ' #33211122233##',
   '  ######12334#',
   '        #1233#'];
  face.forEach((line,y)=>[...line].forEach((s,x)=>{
    if(s===' ')return;
    const flare=f===2&&x>10&&y<5;
    p(x,y+4+bob-(flare?1:0),s==='#'?0:parseInt(s,16));
    if(flare&&y===4)p(x,y+4,7);
  }));
 }
 return pixels;
}
module.exports={paint,width,height};
