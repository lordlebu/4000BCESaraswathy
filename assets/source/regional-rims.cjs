// Native 32px pixel masters. Each cross section lists the widths of the
// exposed facets, the silhouette above the seam and the rock cleavage.
const families = [
  // shadow, deep, face, plane, lip, glint, moss shade, foliage, leaf tip
  ['372e29 554334 735039 896248 ac805a c79d71 535e34 73854b a5ad68',[7,10,6,9],[0,1,1,0,-1,-1,0,0],6,'silt'],
  ['282d32 34383c 474e52 606662 81847a b9ab91 606345 92906a c9b883',[5,4,8,6,4,5],[0,2,1,-1,-1,2,0,0],10,'basalt'],
  ['48311f 694b37 86543a 996947 b68c62 d3b687 646035 858b57 b4b676',[11,7,9,5],[0,0,-1,0,1,1,0,0],8,'ochre'],
  ['303644 434a51 58616d 727b84 959b9b c6cfcd 59634e 77836c a0ab91',[8,5,3,7,9],[0,1,2,1,-1,0,1,0],12,'frost'],
  ['273332 3d4940 485549 596652 7c8068 92976d 36492d 526c43 879553',[6,9,5,12],[0,1,1,0,-1,1,0,0],10,'forest'],
  ['303942 4e565d 626a71 767e80 a5a7a0 c1bdaa 555b49 75836d b7b68b',[9,4,11,8],[0,-1,0,1,0,-1,0,0],9,'shingle']
];
const width=28*32, height=families.length*64;
function paint(){
  const out=Buffer.alloc(width*height*4);
  families.forEach(([colours,facets,profile,rise,kind],region)=>{
    const ink=colours.split(' ').map(hex=>Buffer.from(hex+'ff','hex'));
    for(let f=0;f<56;f++){
      const i=f%28, v=i%4, tall=f>=28;
      function pixel(x,y,c,alpha=255){
        if(x<0||x>=32||y<0||y>=32)return;
        const at=((region*64+(tall?32:0)+y)*width+i*32+x)*4;
        ink[c].copy(out,at);out[at+3]=alpha;
      }
      function band(edge,start,end,left=false,right=false) {
        const south=edge===2, side=edge%2;
        const depth=south?rise+(tall?4:0):side?6:4;
        function p(x,y,c,a){
          if(x<start||x>end)return;
          if(edge===2)pixel(x,31-y,c,a);
          if(edge===0)pixel(x,y,c,a);
          if(edge===1)pixel(31-y,x,c,a);
          if(edge===3)pixel(y,x,c,a);
        }
        const top=x=>depth+2+profile[Math.floor(x/4)]+(x<3||x>28?0:((x+v*3)%11<5?1:0))+(x>3&&x<28?(v===1?1:v===2?-1:0):0)
          -Math.max(0,left?5-x:0,right?x-26:0);
        const layered=kind==='silt'||kind==='ochre';
        const slope=kind==='frost'?-1:kind==='shingle'||kind==='forest'?1:0;
        for(let x=start;x<=end;x++){
          let h=top(x), toe=2+(x>2&&x<29?((x*3+v)%7<2?1:0):0);
          const dist=Math.min(left?x:32,right?31-x:32);
          if(dist<1&&i===22)continue;
          if(dist<5)toe+=Math.floor((5-dist)/2);
          for(let y=toe-2;y<toe;y++)p(x,y,0,y===toe-1?130:64);
          for(let y=toe;y<=h;y++){
            let q=(x+32+slope*Math.floor(y/3)+v*5+(layered&&y<6?4:0))%32,k=0;
            while(q>=facets[k])q-=facets[k++];
            const joint=q===0&&(!layered||y>=h-3||y<5);
            let c=y===toe?0:y===h?4:y===h-1?3:joint?1:q<=2?3:k%2?2:1;
            if(layered&&y<h-1&&(y+(x>15?1:0))%4===0)c=1;
            if(!layered&&y>toe&&y<h-1){
              const seam=(k%3)+3+(q>>2);
              if(y===seam)c=1;
              if(y===seam+1&&q<4)c=3;
              if(kind==='basalt'&&y<seam)c=q<2?2:1;
            }
            if(kind==='basalt'&&y>=h-2)c=y===h?4:q===0?2:3;
            if(kind==='frost'&&y===h-3&&q>2)c=4;
            if(y===h&&q<3)c=5;
            if(y===h-2&&q===1)c=4;
            if(tall&&y===7&&q>1)c=4;
            if(edge===1&&c>1)c--;
            p(x,y,c);
          }
        }
        // Small disconnected pockets at the crest, in fissures and below it.
        if((v===1||v===3||i===16||i===22||i===20||i===10)&&end-start>14){
          const x=[5,11,18,24][v],y=top(x);
          const tuft=kind==='forest'?['  +  + ',' +o o+ ','  *oo*+','+o***o ',' ***   ']:
            kind==='silt'?['  +  + ','+ o +o ',' o* o +','  **o* ','  ***  ']:
            kind==='basalt'?[' +   + ','  o o  ','   *o+ ']:
            ['+  +   ',' o o + ','  **o  '];
          tuft.forEach((row,r)=>[...row].forEach((c,j)=>{if(c!==' ')p(x+j-3,y+tuft.length-r-1,'*o+'.indexOf(c)+6)}));
          if(south&&(kind==='forest'||kind==='silt')){
            for(let t=0;t<5;t++)p(x+Math.floor(t/3),y-t,kind==='forest'?6:1);
            p(x-1,y-2,6);p(x-2,y-3,7);
          }
          if(kind==='frost'||kind==='forest')for(const j of [2,3,5])p(x+j,y-3,7);
        }
        for(const x of [3+v*2,16-v,22+v*2]){
          p(x,1,1);p(x+1,1,2);p(x,2,kind==='basalt'?5:4);
          if(south&&x<10&&v!==0){
            p(x+3,0,1);p(x+4,0,2);p(x+4,1,4);
            p(x+6,1,6);p(x+7,2,7);p(x+5,2,7);
          }
        }
      }
      if(i<16)band(i>>2,0,31);
      else if(i<20||i===23){
        const east=i%2===0, inner=i===18||i===19;
        if(east||i===23)band(1,0,inner?25:20);
        if(!east||i===23)band(3,0,inner?25:20);
        band(2,0,31,!inner&&(!east||i===23),!inner&&(east||i===23));
      }else if(i<=22)band(2,0,31,i!==20,i!==21);
      else if(i<=25){band(i===24?1:3,3,31);band(0,0,31,i===25,i===24);}
      else { // Shallow, broken treads on the two shoulders of a path.
        for(let j=0;j<3;j++)for(let x=0;x<6-j;x++)for(const u of [x,31-x]){
          const y=20+4*j+(x>>2);
          if(i===26)pixel(u,y,4,180);else pixel(y,u,4,180);
        }
      }
    }
  });
  return out;
}
module.exports={paint,width,height};
