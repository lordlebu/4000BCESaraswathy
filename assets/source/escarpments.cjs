// Native pixels, high ground above a shaded continuous apron. Outward-facing
// cross sections use the same frame order as the original regional study.
const width=1024,height=768;
const profiles=[
 ['silt','3e332f 55463a 654e3d 795a43 936c4c a27e56 b49669 6d4931 495035 64704a 93a464',12],
 ['basalt','28252a 34383c 45494f 555b5d 777873 a59784 b9ab91 625043 655d44 92906a c4b677',24],
 ['ochre','503527 694b37 795035 947052 a87c55 b68c62 c9ab7d 78563d 54583c 828958 abac77',19],
 ['frost','303641 434a51 515e67 69737a 868e8c 959b9b c6cfcd 53565e 586449 77836c aab49b',22],
 ['forest','28332e 3d4940 47564b 596652 6c795e 7c8068 959676 57422d 354a35 55744a 829954',17],
 ['shingle','373c43 4e565d 606971 767e80 8e9492 a5a7a0 c1bdaa 696056 57614a 828a5b b7b878',16]
];
function paint(){
 const pixels=Buffer.alloc(width*height*4);
 profiles.forEach(([kind,inks,rise],region)=>{
  const bank=kind==='silt', layers=bank||kind==='ochre', damp=bank||kind==='forest';
  const palette=inks.split(' ').map(c=>Buffer.from(c+'ff','hex'));
  for(let f=0;f<64;f++){
   const i=f%32,tall=f>=32,v=i%4;
   function dot(x,y,c,a=255){
    if(x<0||x>=32||y< -28||y>=36)return;
    const k=4*((region*128+(tall?64:0)+28+y)*width+i*32+x);
    palette[c].copy(pixels,k);pixels[k+3]=a;
   }
   function face(e,left=false,right=false){
    const south=e===2,side=e%2===1;
    function p(x,y,c,a){
     if(e===0)dot(x,y,c,a);
     if(e===1)dot(31-y,x,c,a);
     if(e===2){
      // A rising neighbour shares the same crest. Begin the turn on
      // this tile rather than stacking a vertical seam on its last pixel.
      const rise=i>=28?Math.max(0,(i===28||i===30?x:31-x)-4):0;
      const tilt=i>=28?Math.round(32*(rise/27)**1.4):0;
      dot(x,31-y-tilt,c,a);
     }
     if(e===3)dot(y,x,c,a);
    }
    const shape=[[0,2,1,1,-2,-1,0,0],[0,0,-2,-1,1,3,2,0],[0,-1,2,2,1,0,-2,0],[0,0,-1,1,2,-1,0,0]][v];
    const crest=x=>(south?rise+(tall?5:0):side?Math.min(15,rise-2):7)+shape[x>>2]
      -Math.max(0,left?6-x:0,right?x-25:0);
    const joints=[[-2,10,16,29,35],[-5,5,19,27,36],[-3,8,20,25,37],[-4,4,13,24,37]][v];
    for(let x=0;x<32;x++){
      const h=crest(x),foot=2+(x>1&&x<30?Math.round(1.7*Math.sin((x+v*3)*.43)):0);
      if(h<=foot)continue;
      for(let y=-4;y<=0;y++)p(x,y,7,30+6*y);
      for(let y=0;y<foot;y++)p(x,y,0,32+32*y);
      for(let y=foot;y<h;y++){
        const z=h-y;
        const split=joints.findIndex(j=>x<j+Math.floor((z+2)/8)+(z>8&&z<12?1:0));
        const d=x-joints[split-1]-Math.floor((z+2)/8)-(z>8&&z<12?1:0);
        const cap=z<3+(x+v)%9/6;
        let c=cap?(z===1?6:z===2?5:4):d===0?0:d<3?4:d<6?3:2;
        if(!cap&&split===2&&d>3)c=2;
        if(!cap&&y<foot+3)c=Math.max(0,c-2);
        if(!cap&&e===1)c=Math.max(1,c-1);
        if(!cap&&(z===9+(x>>3)%2||z===16)&&split!==3)c=1;
        if(!cap&&z===10&&x>10&&x<15)c=4;
        if(south&&z>6&&y>foot+3){
          const seam=10+Math.round(x/8)+v;
          if(y===seam&&x>2&&x<21)c=0;
          if(y===seam-1&&x>5&&x<18)c=4;
        }
        if(layers && !cap){
          // Cut banks have exposed sediment beds, with hanging roots
          // through them. The ochre shelves have longer weathered lips.
          const bed=(y+(x>>4)+v)%(bank?4:7);
          c=bed===0?1:bed===1?4:bed===2?3:2;
          if(y<foot+3)c=1;
          if((bank&&z>4&&z<11&&(x===7+(z>>2)||x===11-(z>>2)))||
            (!bank&&d===0&&bed>2))c=0;
        }
        if(kind==='frost'&&!cap){
          const cut=(x+(y>>1)+v*4)%14;
          c=cut<2?1:cut<5?4:cut<10?3:2;
          if(cut===0||y<foot+2)c=0;
          if(cut===2&&z<8)c=5;
        }
        if(kind==='shingle'&&!cap){
          const wave=(x+Math.floor(y/3)+v)%13;
          c=wave<2?1:wave<6?3:2;
          if(y<foot+3)c=1;
          if(y===foot+3||wave===2)c=4;
        }
        if(damp && (x+v*5)%15<6 && z<3+x%3)c=z===1?10:9;
        if(kind==='forest' && x===16+(z>>2)&&y>5)c=7;
        if(kind==='frost' && z>4 && z<8 && x%17<3)c=8;
        if(y===foot)c=0;
        p(x,y,c);
      }
      if((x+v*7)%17<6)p(x,h,5,190);
      if(x>1&&x<30&&x%13<3)p(x,h+1,6,125);
    }
    function tuft(x,y,n){
      for(let d=-n;d<=n;d++){
        const h=n-Math.abs(d)+((d+5)%2);
        for(let j=0;j<=h;j++)p(x+d+Math.sign(d)*(j>>1),y+j,j===h?10:j===0?8:9);
      }
    }
    for(const x of [4+3*v,23-v]){
      for(let j=-2;j<=3;j++)p(x+j,1,1,140);
      for(let j=-2;j<=2;j++)p(x+j,2,2);
      for(let j=-1;j<=1;j++)p(x+j,3,4);
      p(x-1,4,5);p(x,4,4);p(x+4,1,5);
    }
    if(v!==1 && i!==16 && i!==17){
      const x=6+v*5,y=crest(x)-1;
      tuft(x,y,2);tuft(x+4,y,1);
      if(v===0){
        for(let j=0;j<6;j++){p(x+1+(j>>2),y+j,7);p(x-j+1,y+j,7);}
        tuft(x-3,y+4,2);tuft(x+2,y+5,2);
      }
    }
    if(v%2)tuft(26-v,1,2);
    if(south && v!==2){
      const a=[16,5,12,22][v];
      if(bank||kind==='shingle'){
        for(let j=0;j<6;j++){
          const x=a+j;
          const h=bank?4+(j*3)%5:2+j%3;
          for(let k=0;k<h;k++)p(x+(k>>2),k-1,k>h-3?10:9);
          if(bank&&j%2===0)p(x+1,h-1,7);
        }
      }else if(v===3||damp){
        tuft(a,-2,3);tuft(a-5,-1,2);tuft(a+3,1,2);
      }
      if(kind==='shingle')for(let x=1;x<29;x+=4){p(x,-1,5);p(x+1,-1,3);p(x+2,-2,1);}
    }
    if(south && (v===1||v===3) && !bank){
      const x=v===1?10:19;
      for(let a=-6;a<8;a++){
        const height=5-Math.abs(a+1)+Math.floor((a+1)/4);
        if(height<0)continue;
        for(let b=-2;b<height;b++)p(x+a,b,b===height-1?4:a<0?3:1);
        if(a===-2||a===1)p(x+a,-3,5);
      }
      if(v===1){tuft(26,-1,3);tuft(22,-1,1);}
    }
   }
   if(i>=28)face(2);
   else if(i<16)face(i>>2);
   else if(i<20||i===23){
     const east=i%2===0,inside=i===18||i===19;
     if(east||i===23)face(1);
     if(!east||i===23)face(3);
     face(2,!inside&&(!east||i===23),!inside&&(east||i===23));
   }else if(i<=22)face(2,i!==20,i!==21);
   else if(i<=25){face(i===24?1:3);face(0,i===25,i===24);}
   else for(let j=0;j<3;j++)for(let x=0;x<6-j;x++)for(const a of [x,31-x]){
    const y=20+j*4+(x>>2);
    if(i===26)dot(a,y,5,178);else dot(y,a,5,178);
   }
  }
 });
 return pixels;
}
module.exports={width,height,paint};
