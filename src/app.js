'use strict';
const $=id=>document.getElementById(id);
// Snapshot only static layout, before any camera, album or light controls are used.
const originalPage='<!doctype html>\n<html lang="vi"><head><!--aurora-start-->'+document.documentElement.outerHTML.split('<!--aurora-start-->')[1].split('<!--aurora-layout-end-->')[0]+'<!--aurora-layout-end-->';
const TAU=Math.PI*2, mix=(a,b,t)=>a+(b-a)*t, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
let seed=25122026;
function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const between=(a,b)=>mix(a,b,random());

// ─── Trạng thái giao diện và tọa độ khung hình ───
const world=$('world');
let scene=$('scene');
let W=0,H=0,S=0,CX=0,BY=0,dpr=1,mobile=false;
let elapsed=0,angle=.38,dragYaw=0,handYaw=0,yaw=.38,spin=0;
let spread=0,spreadTarget=0,spreadSpeed=0,previous=0,raf=0,focusMix=0;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
function smooth(low,high,value){
  const t=clamp((value-low)/(high-low));return t*t*(3-2*t);
}

// ─── Tạo họa tiết và đóng gói ảnh vào một atlas ───
function surface(w,h=w){
  const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')];
}
const [atlas,ink]=surface(2048);
let penX=4,penY=4,rowHeight=0;
function pack(c){
  if(penX+c.width+4>atlas.width){penX=4;penY+=rowHeight+8;rowHeight=0}
  if(penY+c.height>atlas.height)throw Error('Texture atlas overflow');
  const region={x:penX,y:penY,w:c.width,h:c.height};
  ink.drawImage(c,penX,penY);
  penX+=c.width+8;rowHeight=Math.max(rowHeight,c.height);
  return region;
}
function stops(g,colors){
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g;
}
function oval(g,x,y,rx,ry,fill,theta=0){
  g.fillStyle=fill;g.beginPath();g.ellipse(x,y,rx,ry,theta,0,TAU);g.fill();
}
function line(g,x,y,u,v,color,width){
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
}
function polygon(g,pts,fill){
  g.fillStyle=fill;g.beginPath();g.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)g.lineTo(...pts[i]);g.closePath();g.fill();
}
function glow(rgb,core=.06){
  const [canvas,g]=surface(96);
  const grad=g.createRadialGradient(48,48,0,48,48,48);
  for(const [radius,alpha] of [[0,1],[core,.96],[core+.09,.58],[.36,.21],[.65,.055],[1,0]]){
    grad.addColorStop(radius,'rgba('+rgb+','+alpha+')');
  }
  g.fillStyle=grad;g.fillRect(0,0,96,96);return pack(canvas);
}
const honey=glow('255,172,56'),warm=glow('255,226,151'),pearl=glow('243,253,255');
const iceGlow=glow('127,218,255'),jade=glow('83,255,189'),ruby=glow('255,79,54');
const softBlack=glow('0,8,20',.14),fog=glow('208,237,255',.23);
function dot(color){
  const [canvas,g]=surface(24);oval(g,12,12,10.5,10.5,color);return pack(canvas);
}
const white=dot('#fffef2'),cream=dot('#ffe697'),gold=dot('#ffb243'),mint=dot('#88ffd0');
const blue=dot('#c1edff'),scarlet=dot('#ff6648'),pine=dot('#3ccd91'),bronze=dot('#cd8657');
function makeFlare(){
  const [canvas,g]=surface(128);
  g.translate(64,64);
  for(let i=0;i<4;i++){
    const length=i%2?43:62;
    const gradient=g.createLinearGradient(0,0,0,-length);
    gradient.addColorStop(0,'#fffde5');gradient.addColorStop(.33,'#ffeeb394');gradient.addColorStop(1,'#fff4bb00');
    polygon(g,[[-4.1,0],[-1.5,-9],[0,-length],[1.5,-9],[4.1,0]],gradient);
    g.rotate(Math.PI/2);
  }
  return pack(canvas);
}
const flare=makeFlare(),velvetPink=glow('255,155,224');
function starTexture(){
  const [canvas,g]=surface(220);g.translate(110,110);
  const points=Array.from({length:10},(_,i)=>{
    const a=i*Math.PI/5-Math.PI/2,r=i%2?41:104;return [r*Math.cos(a),r*Math.sin(a)];
  });
  for(let i=0;i<10;i++){
    const a=points[i],b=points[(i+1)%10],to=i%2?b:a;
    const gradient=stops(g.createLinearGradient(0,0,...to),i%2?['#fff3b3','#eeaf36','#ffea79']:['#ffe7a8','#fffde7','#fff4bf']);
    polygon(g,[[0,0],a,b],gradient);
    line(g,0,0,...to,'#fff8d1',1.4);line(g,...a,...b,'#ffefaa',2.4);
  }
  return pack(canvas);
}
const star=starTexture();

// Ba cành nhỏ ở gốc được vẽ sẵn từ cùng hạt giống với cây gốc.
const baseSprigArt=new Image();
const footSprigs=Array.from({length:3},()=>pack(surface(272,176)[0]));
baseSprigArt.onload=()=>{
  footSprigs.forEach((tile,i)=>ink.drawImage(baseSprigArt,0,i*176,272,176,tile.x,tile.y,tile.w,tile.h));
  painter.refresh?.();
};
seed=446766372;
const wraps=[
  ['#ff6350','#bf1b32','#640c1b'],['#77d9a4','#08835f','#034136'],
  ['#ffdc83','#df8e29','#8c420d'],['#88cce3','#257798','#112f51'],
  ['#fff7df','#efe0bb','#b8986a'],['#fd697f','#c7153a','#631027']
];
function giftTexture(i){
  const [canvas,g]=surface(128);
  const [light,mid,dark]=wraps[i];
  const ribbon=i===4?['#a1071f','#fa4b3a','#cc132c','#780b19']:['#bd6417','#ffec9d','#fffbd3','#d8912e','#fedd79'];
  g.lineJoin='round';g.lineCap='round';
  const grad=(x,y,X,Y,p)=>stops(g.createLinearGradient(x,y,X,Y),p);
  // Three lit faces, satin bands and a separate overhanging lid.
  polygon(g,[[14,50],[76,57],[76,122],[14,109]],grad(14,54,70,120,[mid,light,mid,dark]));
  polygon(g,[[76,57],[114,43],[114,103],[76,122]],grad(78,50,120,120,[mid,dark,mid]));
  for(let j=0;j<4;j++)for(let k=0;k<3;k++){
    const x=21+j*14,y=76+11*k+j*2.5;
    oval(g,x,y,1.4,1.6,'#fff3b4a1');
  }
  polygon(g,[[10,40],[46,29],[118,36],[76,52]],grad(12,37,110,41,[mid,light,mid]));
  polygon(g,[[10,40],[76,52],[76,69],[10,56]],grad(10,40,73,57,[mid,light,mid]));
  polygon(g,[[76,52],[118,36],[118,51],[76,69]],grad(76,59,118,51,[mid,dark]));
  line(g,11,57,75,70,dark,2);line(g,76,70,117,52,dark,2);
  polygon(g,[[36,45],[51,47],[51,117],[36,114]],grad(35,0,52,0,ribbon));
  polygon(g,[[90,47],[100,43],[100,110],[90,115]],grad(90,0,101,0,ribbon));
  polygon(g,[[36,45],[74,31],[88,33],[51,48]],grad(43,36,76,38,ribbon));
  polygon(g,[[29,34],[42,30],[101,43],[90,47]],grad(54,32,70,48,ribbon));
  for(const flip of [-1,1]){
    g.save();g.translate(62,34);g.scale(flip,1);
    g.beginPath();g.moveTo(0,0);g.bezierCurveTo(25,-46,50,-19,31,-9);g.bezierCurveTo(24,-5,16,-2,0,0);
    g.lineWidth=9;g.strokeStyle=grad(0,-25,0,0,ribbon);g.stroke();
    g.lineWidth=1.2;g.strokeStyle=ribbon[1];g.stroke();
    g.restore();
  }
  oval(g,62,33,9,7,grad(55,30,70,32,ribbon));
  return pack(canvas);
}
const boxes=wraps.map((_,i)=>giftTexture(i));
function ornament(i){
  const [canvas,g]=surface(96,108);
  const [light,mid,dark]=wraps[i];
  g.strokeStyle='#ffe5a3';g.lineWidth=2;g.beginPath();g.arc(48,8,5,0,TAU);g.stroke();
  g.fillStyle=stops(g.createLinearGradient(39,0,56,0),['#9e5313','#ffe681','#fff5cf','#b76b24']);g.fillRect(39,10,18,12);
  const glass=stops(g.createRadialGradient(29,35,1,47,60,47),['#fffce0',light,mid,dark,dark,mid]);
  oval(g,48,61,42,42,glass);
  g.save();g.clip();
  oval(g,48,43,38,18,'#ffedbb2e',-.16);oval(g,29,35,8,4,'#fffce8',-.62);
  if(i%2===1){
    g.strokeStyle='#ffe29b';g.lineWidth=2;
    for(let j=0;j<2;j++){g.beginPath();g.ellipse(48,53+j*8,48,12,-.2,0,Math.PI);g.stroke()}
  }
  for(let j=0;j<15;j++){
    const a=between(0,TAU);oval(g,48+32*Math.cos(a),60+32*Math.sin(a),between(.7,2.6),1.4,'#ffeaaeab');
  }
  g.restore();return pack(canvas);
}
const baubles=wraps.map((_,i)=>ornament(i));
function barkTexture(){
  const [canvas,g]=surface(240,342);
  g.lineCap='round';g.save();
  const edge=stops(g.createLinearGradient(60,0,180,0),['#32191a','#6e3522','#cf8749','#a86435','#703b25','#271922']);
  g.beginPath();g.moveTo(78,0);g.lineTo(158,0);
  g.bezierCurveTo(152,69,165,162,172,247);
  g.bezierCurveTo(176,280,212,289,228,312);
  g.quadraticCurveTo(172,303,147,321);
  g.quadraticCurveTo(90,308,16,314);
  g.bezierCurveTo(62,287,64,269,71,201);
  g.bezierCurveTo(73,114,80,86,78,0);g.fillStyle=edge;g.fill();g.clip();
  for(let i=0;i<140;i++){
    const x=between(-50,50),y=between(0,314);
    g.strokeStyle=i%3?'#170a124f':'#ffd09052';g.lineWidth=between(.6,4);g.beginPath();g.moveTo(120+x,y);
    g.quadraticCurveTo(120+x+between(-10,10),y+26,120+x*(y>211?1.63:1.045),y+between(37,110));g.stroke();
  }
  for(let i=0;i<10;i++){
    const x=76+10*i;
    g.strokeStyle=i%2?'#2d110d77':'#6c371cb8';g.lineWidth=3;
    g.beginPath();g.moveTo(x,170+i%3*19);
    g.bezierCurveTo(x+4,229,x-8,263,120+(x-119)*2.1,311);
    g.stroke();
  }
  g.fillStyle=stops(g.createLinearGradient(0,0,0,316),['#061215','#06101ce3','#1c100f29','#ba75370a']);g.fillRect(0,0,240,342);
  g.restore();
  return pack(canvas);
}
const trunk=barkTexture();

// Draw the halo, colored bulb and filament together so each lamp needs just one sprite.
function fairyBulb(hue){
  const [c,g]=surface(128);
  function layer(tile,diameter,opacity){
    g.globalAlpha=opacity;
    g.drawImage(atlas,tile.x,tile.y,tile.w,tile.h,(128-diameter)/2,(128-diameter)/2,diameter,diameter);
  }
  const vivid=hue===ruby||hue===iceGlow||hue===jade;
  layer(hue,128,vivid?.7:.39);layer(hue,82,vivid?.84:.52);layer(hue,51,.95);
  layer(warm,26,.67);layer(white,10,.96);
  return pack(c);
}
const bulbTextures=new Map([honey,warm,jade,iceGlow,pearl,ruby].map(hue=>[hue,fairyBulb(hue)]));

function treeSkirt(){
  const [c,g]=surface(480,84);
  const satin=stops(g.createLinearGradient(0,10,0,81),['#56182f','#ad273c','#57152a','#300e22']);
  oval(g,240,46,222,35,'#240918');
  oval(g,240,43,219,34,'#b97835');
  oval(g,240,41,217,33,satin);
  for(let i=0;i<84;i++){
    const t=i*TAU/84;g.globalAlpha=.13;
    if(i%2===0)line(g,240,36,240+211*Math.cos(t),41+31*Math.sin(t),'#ffc58c',1+2*Math.sin(t)**2);
    g.globalAlpha=.98;oval(g,240+207*Math.cos(t),41+30*Math.sin(t),i%3?1.4:2.6,1.4,i%3?'#eea558':'#ffe3a0');
  }
  return pack(c);
}
const bank=treeSkirt();
// Each 224 px square is taken directly from the supplied Pha Lê & Cực Quang tree.
const crystalArt=new Image(),crystalTiles=[];
let artRevision=0;
for(let i=0;i<21;i++)crystalTiles.push(pack(surface(224)[0]));
const silk=Array.from({length:6},(_,i)=>{
  const [c,g]=surface(32,64),u=i/5;
  const fabric='rgb('+Math.round(166+69*u)+','+Math.round(97+84*u)+','+Math.round(113+39*u)+')';
  g.fillStyle=stops(g.createLinearGradient(0,0,0,64),
    ['#fff0c1','#ffdbbc',fabric,fabric,'#ffdaba',fabric,fabric,'#ffe2b3','#fff6d3']);
  g.fillRect(0,0,32,64);return pack(c);
});
// Reuse the crystal boughs' fine transparent needles. Bake the deep-green
// shadows, emerald midtones and mint highlights once when the art decodes.
const pineTiles=Array.from({length:6},()=>pack(surface(176)[0]));
function makePineTiles(){
  const [c,g]=surface(176);
  const stops=[[2,16,18],[3,42,35],[3,85,55],[8,138,74],[39,186,104],[119,233,167],[220,255,217]];
  const ramp=Array.from({length:256},(_,i)=>{
    const t=i*(stops.length-1)/255,j=Math.min(stops.length-2,Math.floor(t));
    return stops[j].map((n,k)=>mix(n,stops[j+1][k],t-j));
  });
  g.imageSmoothingQuality='high';
  pineTiles.forEach((tile,i)=>{
    g.clearRect(0,0,c.width,c.height);
    g.drawImage(crystalArt,i*224,0,224,224,0,0,c.width,c.height);
    const image=g.getImageData(0,0,c.width,c.height),p=image.data;
    for(let j=0;j<p.length;j+=4){
      if(!p[j+3])continue;
      const y=Math.round((p[j]*3+p[j+1]*5+p[j+2]*2)*.10),rgb=ramp[y];
      p[j]=rgb[0];p[j+1]=rgb[1];p[j+2]=rgb[2];
      p[j+3]*=1.10;
    }
    ink.putImageData(image,tile.x,tile.y);
  });
}
// One full rotation passes through rose, amethyst and evergreen. Both renderers
// look up the same angle, including the partial turns between the three faces.
const colorWheel=(()=>{
  const scales=[
    ['#ff3c91','#fa76b7','#ff9dbd','#ffd7e7','#ff5683','#ffb8d3','#ff4f97'],
    ['#915bff','#bc83ff','#938fff','#efe2ff','#d265ff','#c0acff','#ac73ff'],
    ['#0ad775','#58fb99','#43efac','#c1ffe0','#2dce74','#8ef8cf','#24ee88']
  ].map(row=>row.map(hex=>[1,3,5].map(j=>parseInt(hex.slice(j,j+2),16))));
  const families=scales.length;
  const loop=n=>n-Math.floor(n);
  function weights(w,turn){
    const u=loop(turn)*families,i=Math.floor(u)%families,j=(i+1)%families;
    const t=smooth(.042,.958,u-Math.floor(u));
    w[0]=w[1]=w[2]=0;w[i]=1-t;w[j]=t;
  }
  // One white mask per lamp. The GPU tints those masks with seven exact RGB
  // values per frame. In Canvas 2D only this tiny private strip is repainted.
  const [sheet,ctx]=surface(80,60);
  const rgb=new Float32Array(21);
  const last=new Uint8ClampedArray(21);
  const color=i=>'rgb('+last[i*3]+','+last[i*3+1]+','+last[i*3+2]+')';
  function paintSwatches(mask){
    ctx.clearRect(0,0,80,60);
    for(let j=0;j<6;j++){
      const x=10+20*(j%2),y=10+20*Math.floor(j/2);
      oval(ctx,x,y,5.45,5.45,mask?'white':color(j));
    }
    const hue=mask?'255,255,255':last[18]+','+last[19]+','+last[20];
    const halo=ctx.createRadialGradient(60,30,0,60,30,16);
    for(const [r,a] of [[0,1],[.12,.9],[.26,.53],[.5,.18],[.78,.046],[1,0]]){
      halo.addColorStop(r,'rgba('+hue+','+a+')');
    }
    ctx.fillStyle=halo;ctx.fillRect(44,14,32,32);
  }
  paintSwatches(true);
  const origin=pack(sheet);
  function tile(slot,sx,sy,size){
    return {slot,sx,sy,sheet,x:origin.x+sx,y:origin.y+sy,w:size,h:size};
  }
  const dots=Array.from({length:6},(_,i)=>tile(i,4+20*(i%2),4+20*Math.floor(i/2),12));
  const current={weights:[1,0,0],frame:{dots,glow:tile(6,44,14,32)},rgb,
    update(rotation){
      weights(this.weights,rotation/TAU);
      const [r,v,g]=this.weights;
      let repaint=false;
      for(let i=0;i<7;i++)for(let k=0;k<3;k++){
        const u=3*i+k;
        const c=Math.sqrt(r*scales[0][i][k]**2+v*scales[1][i][k]**2+g*scales[2][i][k]**2);
        rgb[u]=c/255;
        if(painter.foliage&&last[u]!==Math.round(c)){last[u]=Math.round(c);repaint=true}
      }
      if(repaint)paintSwatches(false);
    }
  };
  return current;
})();
crystalArt.onload=()=>{
  crystalTiles.forEach((tile,i)=>{
    ink.drawImage(crystalArt,i%6*224,Math.floor(i/6)*224,224,224,tile.x,tile.y,tile.w,tile.h);
  });
  makePineTiles();
  artRevision++;painter.refresh?.();
};


// The two canopy palettes share one atlas with the original scene.
// Các lớp hình dùng chung bộ biên dịch và kiểm tra shader.
function linkProgram(gl,vertex,fragment){
  const program=gl.createProgram();
  try{
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
      const errors=gl.getAttachedShaders(program).map(s=>gl.getShaderInfoLog(s)).join('\n');
      throw new Error(gl.getProgramInfoLog(program)+'\n'+errors);
    }
    return program;
  }catch(error){
    gl.deleteProgram(program);
    throw error;
  }
}

const particleFragment=`#version 300 es
    precision highp float;
    uniform sampler2D sheet;
    in vec2 uv;
    flat in vec4 pigment;
    out vec4 outColor;
    void main(){outColor=pigment*texture(sheet,uv).a;}`;
// Các mảnh quà dùng chung tâm của hộp quà. Mỗi khung chỉ cập nhật x, y,
// độ tỏa và chiều sâu của từng cụm thay vì tải lại 2.799 hình chữ nhật.
function createFleckPass(gl,items){
  const centers=new Float32Array(items.length*4);
  const vertex=`#version 300 es
    precision highp float;
    layout(location=0) in vec4 seed;
    layout(location=1) in vec2 key;
    uniform vec4 cluster[__COUNT__];
    uniform vec4 frame, tile;
    uniform vec3 swatches[7];
    uniform float opacity;
    out vec2 uv;
    flat out vec4 pigment;
    void main(){
      vec4 p=cluster[int(key.x)];
      if(p.z<=0.){gl_Position=vec4(2.,2.,0.,1.);uv=vec2(0.);pigment=vec4(0.);return;}
      float wave=sin(frame.z+seed.w);
      vec2 leap=vec2(wave*.19,cos(frame.z*.84+seed.w)*.20);
      float size=seed.z*frame.w*(1.+.29*p.w);
      vec2 corner=vec2(float(gl_VertexID & 1),float(gl_VertexID >> 1));
      vec2 xy=p.xy+(seed.xy+leap)*p.z+(corner-.5)*size;
      gl_Position=vec4(xy*frame.xy+vec2(-1.,1.),0.,1.);
      uv=(tile.xy+corner*tile.zw)/2048.;
      pigment=vec4(swatches[int(key.y)],1.)*clamp(opacity*(.72+.21*p.w+.18*wave),0.,1.);
    }`.replace('__COUNT__',String(items.length));
  const program=linkProgram(gl,vertex,particleFragment);
  const count=items.reduce((n,o)=>n+o.pieces.length,0);
  const data=new Float32Array(6*count);
  let k=0;
  items.forEach((o,i)=>{
    o.clusterOffset=i*4;
    for(const f of o.pieces){
      data[k++]=f.dx;data[k++]=f.dy;data[k++]=f.size;data[k++]=f.phase;
      data[k++]=i;data[k++]=(o.color+Math.floor(f.phase))%6;
    }
  });
  const vao=gl.createVertexArray(),buffer=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  for(let i=0;i<2;i++){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,i?2:4,gl.FLOAT,false,24,16*i);
    gl.vertexAttribDivisor(i,1);
  }
  gl.bindVertexArray(null);
  const loc=name=>gl.getUniformLocation(program,name);
  const group=loc('cluster[0]'),frame=loc('frame'),colors=loc('swatches[0]'),fade=loc('opacity');
  const {x,y,w,h}=colorWheel.frame.dots[0];
  gl.useProgram(program);
  gl.uniform4f(loc('tile'),x,y,w,h);
  return {
    centers,
    draw(dust){
      gl.useProgram(program);gl.bindVertexArray(vao);
      gl.uniform4fv(group,centers);
      gl.uniform4f(frame,2/W,-2/H,elapsed,clamp(orbRadius*.0051,.93,2.5));
      gl.uniform3fv(colors,colorWheel.rgb);
      gl.uniform1f(fade,dust);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count);
      gl.bindVertexArray(null);
    }
  };
}

// Dữ liệu bất biến của quả cầu. Mỗi điểm mang cả vị trí trên cây lẫn vị trí
// trong quả cầu. Khi xoay chỉ cần gửi ma trận, góc, thời gian và bảng màu.
function createGlobePass(gl,particles){
  const vertex=`#version 300 es
    precision highp float;
    layout(location=0) in vec4 branch;
    layout(location=1) in vec4 globe;
    layout(location=2) in vec4 shape;
    uniform mat3 ball;
    uniform vec4 screen;
    uniform vec4 origin;
    uniform vec4 camera;
    uniform vec4 state;
    uniform vec4 hazeTile,dotTile,starTile;
    uniform vec3 swatches[7];
    out vec2 uv;
    flat out vec4 pigment;
    void main(){
      float t=state.x;
      vec3 rotated=ball*globe.xyz;
      vec2 target=origin.xy+rotated.xy*origin.z;
      vec3 p=vec3(target,rotated.z);
      if(t<1.){
        float d=branch.z*camera.x-branch.x*camera.y;
        vec2 trunk=vec2(origin.x,origin.w)+camera.z*vec2(
            branch.x*camera.x+branch.z*camera.y,branch.y+d*camera.w);
        float k=smoothstep(branch.w,1.,t);
        float arc=4.*k*(1.-k)*origin.z;
        p=mix(vec3(trunk,d),p,k);
        p.xy+=arc*vec2(globe.w*(1.-abs(rotated.x)),-.1-globe.w);
      }
      float wave=.5+.5*cos(state.z*1.27+shape.y*3.);
      vec2 unit=(p.xy-origin.xy)/origin.z;
      float edge=t*smoothstep(.764,.975,dot(unit,unit));
      float size=max(1.,camera.z*shape.x)*(1.+.53*p.z)*(.89+.51*wave);
      int tone=int(shape.z);
      float alpha=state.y*(tone==1?state.w:1.)*(.58+.42*wave)*(.95+.24*p.z+.38*edge);
      int kind=int(shape.w);
      vec4 area=dotTile;
      vec3 rgb=swatches[tone];
      if(kind<2){
        area=hazeTile;
        rgb=swatches[6];
        if(kind==0){alpha*=.56;size*=6.6;}
        else {alpha*=edge>.1?.52*edge:0.;size*=7.3;}
      }else{
        size*=1.+.43*edge;
        if(kind==3){area=starTile;rgb=vec3(1.,.996,.949);}
      }
      vec2 corner=vec2(float(gl_VertexID & 1),float(gl_VertexID >> 1));
      vec2 pixel=p.xy+(corner-.5)*size;
      gl_Position=alpha<=.004?vec4(2.,2.,0.,1.):vec4(pixel*screen.xy+vec2(-1.,1.),0.,1.);
      uv=(area.xy+corner*area.zw)/2048.;
      pigment=vec4(rgb,1.)*min(1.,alpha);
    }`;
  const program=linkProgram(gl,vertex,particleFragment);
  let count=0;
  for(const o of particles)count+=1+Number(o.tone===0||o.tone===2)+Number(o.tone%2===0);
  const data=new Float32Array(count*12);
  let cursor=0;
  function add(o,kind){
    data[cursor++]=o.x;data[cursor++]=o.y;data[cursor++]=o.z;data[cursor++]=o.delay;
    data[cursor++]=o.cl.x;data[cursor++]=o.cl.y;data[cursor++]=o.cl.z;data[cursor++]=o.curl;
    data[cursor++]=o.size;data[cursor++]=o.phase;data[cursor++]=o.tone;data[cursor++]=kind;
  }
  for(const o of particles){
    if(o.tone===0||o.tone===2)add(o,0);
    if(o.tone%2===0)add(o,1);
    add(o,o.kind==='star'&&o.tone===3?3:2);
  }
  const vao=gl.createVertexArray(),buffer=gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  for(let i=0;i<3;i++){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,i*16);
    gl.vertexAttribDivisor(i,1);
  }
  gl.bindVertexArray(null);
  const loc=name=>gl.getUniformLocation(program,name);
  const screen=loc('screen'),origin=loc('origin'),camera=loc('camera'),state=loc('state');
  const ball=loc('ball'),colors=loc('swatches[0]');
  const rotation=new Float32Array(9);
  gl.useProgram(program);
  function region(name,tile){gl.uniform4f(loc(name),tile.x,tile.y,tile.w,tile.h)}
  region('hazeTile',colorWheel.frame.glow);
  region('dotTile',colorWheel.frame.dots[0]);
  region('starTile',white);
  return opacity=>{
    gl.useProgram(program);gl.bindVertexArray(vao);
    gl.uniform4f(screen,2/W,-2/H,0,0);
    gl.uniform4f(origin,CX,orbY,orbRadius,BY);
    gl.uniform4f(camera,cYaw,sYaw,S,pitch);
    gl.uniform4f(state,spread,opacity,elapsed,particleDetail);
    gl.uniform3fv(colors,colorWheel.rgb);
    // Ma trận của thao tác vuốt dùng hàng, GLSL đọc theo cột.
    for(let j=0;j<3;j++)for(let k=0;k<3;k++)rotation[j*3+k]=matrix[k*3+j];
    gl.uniformMatrix3fv(ball,false,rotation);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count);
    gl.bindVertexArray(null);
  };
}

function gpuPainter(gl){
  const vertex=`#version 300 es
    precision highp float;
    layout(location=0) in vec4 rect;
    layout(location=1) in vec4 tile;
    layout(location=2) in vec4 style;
    uniform vec2 screenSize;
    uniform vec3 swatches[7];
    out vec2 uv;
    out vec3 light;
    flat out vec3 lampColor;
    void main() {
      vec2 pos=vec2(float(gl_VertexID & 1),float(gl_VertexID >> 1));
      float c=cos(style.x),s=sin(style.x);
      vec2 px=rect.xy+mat2(c,s,-s,c)*((pos-.5)*rect.zw);
      gl_Position=vec4((px/screenSize-.5)*vec2(2.,-2.),0.,1.);
      uv=(tile.xy+pos*tile.zw)/2048.;
      light=style.yzw;
      lampColor=style.w<0.?swatches[clamp(int(-style.w)-1,0,6)]:vec3(1.);
    }`;
  const fragment=`#version 300 es
    precision highp float;
    uniform sampler2D sheet;
    in vec2 uv;
    in vec3 light;
    flat in vec3 lampColor;
    out vec4 color;
    void main() {
      vec4 texel=texture(sheet,uv);
      float heat=max(0.,light.z);
      vec3 tint=vec3(1.+heat*.32,1.,1.-heat*.35);
      if(light.z<0.)texel.rgb=lampColor*texel.a;
      color=vec4(texel.rgb*tint*light.y,texel.a)*light.x;
    }`;
  const program=linkProgram(gl,vertex,fragment);
  gl.useProgram(program);
  const viewport=gl.getUniformLocation(program,'screenSize');
  const palette=gl.getUniformLocation(program,'swatches[0]');
  const instance=new Float32Array(16384*12);
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,instance.byteLength,gl.DYNAMIC_DRAW);
  for(let i=0;i<3;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,i*16);gl.vertexAttribDivisor(i,1);
  }
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,3);gl.generateMipmap(gl.TEXTURE_2D);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  let offset=0,uploadPending=false,drawGlobe=null,flecks=null;
  function resumeSprites(){
    gl.bindVertexArray(null);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  }
  function flush(){
    if(!offset)return;
    gl.bufferSubData(gl.ARRAY_BUFFER,0,instance,0,offset);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,offset/12);offset=0;
  }
  return {
    prepareGlobe(){
      if(drawGlobe!==null)return;
      try{drawGlobe=createGlobePass(gl,treeDust)}
      catch(error){drawGlobe=false;console.warn('Dùng bộ vẽ hạt dự phòng',error)}
      finally{resumeSprites()}
      try{flecks=createFleckPass(gl,decorations)}
      catch(error){console.warn('Dùng bộ vẽ quà dự phòng',error)}
      finally{resumeSprites()}
    },
    startFlecks(){
      this.prepareGlobe();
      if(!flecks)return null;
      flecks.centers.fill(0);
      return flecks.centers;
    },
    finishFlecks(dust){
      flush();flecks.draw(dust);resumeSprites();
    },
    scatter(opacity){
      this.prepareGlobe();
      if(!drawGlobe)return false;
      flush();
      drawGlobe(opacity);
      resumeSprites();
      return true;
    },
    shimmer(data){
      const paint=glintPipeline(gl,data);
      gl.bindBuffer(gl.ARRAY_BUFFER,buf);
      return view=>{
        flush();paint(view);resumeSprites();
      };
    },
    stars(data){return starPipeline(gl,data)},
    resumeStars:resumeSprites,
    begin(){
      // Gộp các ảnh vừa tải vào một lượt cập nhật cho mỗi khung hình.
      if(uploadPending){
        gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
        gl.generateMipmap(gl.TEXTURE_2D);
        uploadPending=false;
      }
      gl.viewport(0,0,scene.width,scene.height);gl.uniform2f(viewport,W,H);
      gl.uniform3fv(palette,colorWheel.rgb);
      gl.clear(gl.COLOR_BUFFER_BIT);offset=0;
    },
    stamp(tile,x,y,w,h=w,rotation=0,alpha=1,value=1,heat=0){
      if(alpha<=.004)return;
      if(offset>=instance.length)flush();
      instance[offset++]=x;instance[offset++]=y;instance[offset++]=w;instance[offset++]=h;
      instance[offset++]=tile.x;instance[offset++]=tile.y;instance[offset++]=tile.w;instance[offset++]=tile.h;
      instance[offset++]=rotation;instance[offset++]=clamp(alpha);instance[offset++]=value;instance[offset++]=tile.slot===undefined?heat:-1-tile.slot;
    },
    refresh(){uploadPending=true},
    finish:flush
  };
}
function canvasPainter(){
  const ctx=scene.getContext('2d',{alpha:true});
  const [layer,buffer]=surface(1);
  let lastAngle=Infinity,lastPitch=Infinity;
  let revision=-1;
  let direct=false;
  function stampOn(target,tile,x,y,w,h=w,rotation=0,alpha=1,value=1){
    if(alpha<=.004)return;
    let left=-w*.5,top=-h*.5;
    if(target===ctx&&rotation===0){
      if(!direct)ctx.setTransform(dpr,0,0,dpr,0,0);
      direct=true;left+=x;top+=y;
    }else{
      if(target===ctx)direct=false;
      const c=Math.cos(rotation)*dpr,s=Math.sin(rotation)*dpr;
      target.setTransform(c,s,-s,c,x*dpr,y*dpr);
    }
    target.globalAlpha=clamp(alpha*Math.min(1,value+.11));
    if(tile.sheet)target.drawImage(tile.sheet,tile.sx,tile.sy,tile.w,tile.h,left,top,w,h);
    else target.drawImage(atlas,tile.x,tile.y,tile.w,tile.h,left,top,w,h);
  }
  const brush={stamp(tile,x,y,w,h,angle,opacity,level){
    stampOn(buffer,tile,x-CX+S*.46,y-BY+S*1.09,w,h,angle,opacity,level);
  }};
  return {
    shimmer(data){return view=>glintSoftware(ctx,data,view)},
    stars(data){return starSoftware(ctx,data)},
    begin(){direct=true;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H)},
    stamp(tile,x,y,w,h,rotation,alpha,value){stampOn(ctx,tile,x,y,w,h,rotation,alpha,value)},
    foliage(){
      // A still tree reuses its foliage surface. Lights, gifts and floating lights remain live.
      const w=Math.ceil(S*dpr*.92),h=Math.ceil(S*dpr*1.16);
      const changed=layer.width!==w||layer.height!==h;
      if(changed||revision!==artRevision||Math.abs(lastPitch-pitch)>.0006||Math.abs(lastAngle-angle)>.00135){
        if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h}
        buffer.setTransform(1,0,0,1,0,0);buffer.clearRect(0,0,w,h);
        renderSprays(1,brush);
        lastAngle=angle;lastPitch=pitch;revision=artRevision;
      }
      direct=false;
      ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;
      ctx.drawImage(layer,(CX-S*.46)*dpr,(BY-S*1.09)*dpr);
    },
    finish(){ctx.globalAlpha=1}
  };
}
function useCanvas(){
  const fresh=scene.cloneNode(false);scene.replaceWith(fresh);scene=fresh;
  return canvasPainter();
}

// ─── Chọn WebGL 2 hoặc Canvas 2D ───
function createPainter(){
  try{
    const gl=scene.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true});
    if(!gl)return canvasPainter();
    scene.addEventListener('webglcontextlost',e=>{e.preventDefault();if(e.target===scene)painter=useCanvas()},{once:true});
    return gpuPainter(gl);
  }catch{return useCanvas()}
}
let painter=createPainter();
function strand(a,b,x,y,width,tile,alpha){
  const dx=x-a,dy=y-b;
  painter.stamp(tile,(a+x)*.5,(b+y)*.5,Math.sqrt(dx*dx+dy*dy)*1.34,width,Math.atan2(dy,dx),alpha);
}

const gifts=[],ornaments=[],lamps=[],beads=[],flakes=[],treeDust=[];

function polar(radius,bearing,y){
  return {x:radius*Math.cos(bearing),z:radius*Math.sin(bearing),y};
}
function cloud(loose=false){
  const y=between(-1,1),azimuth=between(0,TAU),shell=random()<.66,t=random();
  const radius=loose?.79*Math.cbrt(.16+.84*t):shell?.895+.1*t:.91*Math.cbrt(t);
  return polar(Math.sqrt(1-y*y)*radius,azimuth,y*radius);
}
function floating(point,loose=false){
  return {...point,cl:cloud(loose),phase:between(0,TAU),curl:between(-.15,.15),delay:random()*.19};
}
function dust(point,kind,size){
  treeDust.push({...floating(point),kind,size,tone:Math.floor(random()*6)});
}
function makeFragments(gift){
  return Array.from({length:gift?26:9},(_,i)=>{
    const a=between(0,TAU),r=Math.sqrt(random())*(i%7===0?between(1.6,3.5):1.08);
    return {dx:r*Math.cos(a),dy:r*Math.sin(a),phase:between(0,TAU),size:between(.74,1.67)};
  });
}
function radiusAt(t){return .015+.343*t**.91}
function branchAt(t,bearing,radius,y,inner){
  const len=Math.min(radius*.94,.064+.107*t)*between(.88,1.16);
  const start=polar(Math.max(.001,radius-len),bearing+between(-.09,.09),y-(.036+.059*t)*between(.64,1.32));
  const tip=polar(radius,bearing,y);
  // Preserve the rest of the seeded lights and globe after the four old branch variations.
  for(let n=0;n<4;n++)random();
  for(let i=0;i<6;i++){
    const k=between(.06,1.1);
    dust({x:mix(start.x,tip.x,k)+between(-.029,.029),y:mix(start.y,y,k)+between(-.03,.02),z:mix(start.z,tip.z,k)+between(-.02,.02)},'leaf',between(.0012,.0042));
  }
  return tip;
}
function hang(tip,t,bearing,level){
  const id=gifts.length;
  const size=between(.032,.048)*(.87+.21*t);
  const drop=between(.016,.026)+size*.49;
  const anchor={x:tip.x*.963,y:tip.y-.017,z:tip.z*.963};
  const o=floating({...anchor,y:anchor.y+drop},true);
  gifts.push({...o,id,anchor,drop,size,color:[0,2,4,1,5,0,3,4,2,0,1][(id*7+level*3)%11],
    gift:true,bearing,pieces:makeFragments(true)});
}
const rowCounts=[0,0,1,1,2,2,3,3,3,4,4,4,5,5,6,6,7,7,9];
for(let level=0;level<rowCounts.length;level++){
  const t=(level+.5)/rowCounts.length;
  const tier=level%3/2;
  const y=-.976+.837*t+.0075*(tier-.5);
  const count=8+Math.round(21*t);
  const phase=level*2.39996+.32*Math.sin(level*1.59);
  const giftCount=rowCounts[level],giftStep=count/giftCount;
  const hooks=new Set(Array.from({length:giftCount},(_,j)=>Math.floor((j+.3)*giftStep)));
  for(let j=0;j<count;j++){
    const a=phase+TAU*j/count+between(-.053,.053);
    const radius=radiusAt(t)*between(.95,1.044)*(.89+.175*tier);
    const tip=branchAt(t,a,radius,y+between(-.014,.012)+.009*Math.sin(a*3),false);
    if(hooks.has(j))hang(tip,t,a,level);
    if(j%2===0&&level>1)branchAt(t,a+.077,radius*.65,y-.019,true);
    if(j%3===0&&!hooks.has(j)){
      const pos=polar(radius*.96,a,y+between(-.025,.014));
      ornaments.push({...floating(pos,true),color:[0,2,4,5,2,0,3,1][(j+level)%8],size:between(.018,.039)*(.7+.38*t),pieces:makeFragments(false)});
    }
    if(random()<.87)lamps.push({...floating(polar(radius*between(.81,1.04),a,y+between(-.026,.015))),size:between(.0023,.0064),accent:j%5===0});
  }
}
// Garlands are attached to the moving boughs at several points, with slack between each support.
for(let row=0;row<6;row++){
  const count=42+row*18;
  for(let i=0;i<count;i++){
    const a=i/count*TAU+row*1.42;
    const t=.055+row*.157+.061*Math.sin(i/count*Math.PI*3)**2+.021*Math.sin(a+row);
    const p=polar(radiusAt(t)*1.013,a,-.989+.817*t);
    const size=between(.0028,.0049);
    beads.push({...floating(p),row,size,beacon:i%4===0});
  }
}
for(let i=0;i<160;i++)dust(polar(between(0,.031),between(0,TAU),between(-.151,.006)),'wood',between(.0016,.003));
for(let i=0;i<220;i++){
  const a=Math.floor(random()*10),r=a%2?.02:.048,k=between(.1,1);
  const pt=polar(r,a*Math.PI/5-Math.PI/2,0),next=polar(.068-r,(a+1)*Math.PI/5-Math.PI/2,0);
  const u=random();
  dust({x:k*mix(pt.x,next.x,u),y:-1.013+k*mix(pt.z,next.z,u),z:0},'star',between(.0016,.0041));
}
for(let i=0;i<255;i++){
  flakes.push({u:random(),v:random(),depth:random()**2,phase:between(0,TAU)});
}
for(const side of [-1,1])for(let i=0;i<130;i++){
  dust({x:side*.178+between(-.095,.095),y:between(-.108,.017),z:0},'parcel',between(.0018,.0042));
}
const decorations=[...ornaments,...gifts];
const hanging=gifts.slice();
let activeDecorations=hanging;
const makeHit=()=>({id:0,x:0,y:0,size:0,sin:0,cos:1});
for(const item of gifts)item.hit=makeHit();
const floorHits=[makeHit(),makeHit()];
let cYaw=1,sYaw=0,orbRadius=1,orbY=0;
let turnX=0,turnY=0,flyX=0,flyY=0,lastHandYaw=0;

// ─── Xoay tự do, quán tính và phép chiếu ───
const axis=[0,0,0,1],matrix=new Float32Array(9);
// Accumulate rotations about screen axes so a horizontal drag always feels horizontal.
let verticalTurn=false;
function turnBall(dx,dy){
  // Carry the visible rotation into the folded tree, even for vertical globe drags.
  // Apply the already smoothed movement to both the target and the actual angle.
  // A diagonal swipe should neither cancel itself nor double the color speed.
  if(Math.abs(dy)>1.25*Math.abs(dx))verticalTurn=true;
  else if(Math.abs(dx)>1.25*Math.abs(dy))verticalTurn=false;
  const delta=verticalTurn?dy:dx;
  dragYaw+=delta;yaw+=delta;
  const arc=Math.sqrt(dx*dx+dy*dy),f=arc?Math.sin(arc*.5)/arc:0;
  const a=-dy*f,b=dx*f,c=Math.cos(arc*.5);
  const [u,v,t,r]=axis;
  const x=c*u+a*r+b*t,y=c*v-a*t+b*r,z=c*t+a*v-b*u,w=c*r-a*u-b*v;
  const norm=Math.hypot(x,y,z,w);
  axis[0]=x/norm;axis[1]=y/norm;axis[2]=z/norm;axis[3]=w/norm;
  matrix[0]=1-2*(y*y+z*z);matrix[1]=2*(x*y-z*w);matrix[2]=2*(x*z+y*w);
  matrix[3]=2*(x*y+z*w);matrix[4]=1-2*(x*x+z*z);matrix[5]=2*(y*z-x*w);
  matrix[6]=2*(x*z-y*w);matrix[7]=2*(y*z+x*w);matrix[8]=1-2*(x*x+y*y);
}
// Smooth the input and integrate inertial motion using time in seconds, not rendered frames.
let slowTurn=0,coasting=0;
function moveTree(dt){
  const busy=touches.size||aiming||viewer.open||$('giftDialog').open||albumPanel.open||$('guideDialog').open;
  const ease=1-Math.exp(-dt*5.4);
  slowTurn=mix(slowTurn,drifting&&!busy&&!spreadTarget&&opening===1&&!reduced.matches?.068:0,ease);
  if(!busy){
    dragYaw+=slowTurn*dt;
    if(Math.abs(spin)>.0001){
      const k=Math.exp(-dt*5.1);
      dragYaw+=spin*(1-k)/5.1;spin*=k;
    }
  }
  const moving=touches.size>0;
  const response=moving?30:(camMode!=='off'?17:14);
  const prev=yaw;
  yaw=mix(yaw,.38+dragYaw+handYaw,reduced.matches?1:1-Math.exp(-dt*response));
  pitch=mix(pitch,targetPitch,reduced.matches?1:1-Math.exp(-dt*(moving?23:14)));
  coasting=mix(coasting,clamp((yaw-prev)/Math.max(.002,dt),-4,4),1-Math.exp(-dt*8));
  orbit(dt);
  angle=yaw;
  cYaw=Math.cos(angle);sYaw=Math.sin(angle);
  colorWheel.update(angle-.38);
}
function orbit(dt){
  if(spreadTarget){
    const idle=spread>.965&&!touches.size&&!reduced.matches&&!viewer.open&&!albumPanel.open&&!aiming&&!$('giftDialog').open&&hoveredGift===null;
    if(idle){
      const k=Math.exp(-dt*4.45);
      turnX+=flyX*(1-k)/4.45+dt*(photos.length?.137:.159);turnY+=flyY*(1-k)/4.45;
      flyX*=k;flyY*=k;
    }
    const amount=reduced.matches?1:1-Math.exp(-dt*(touches.size?32:19));
    turnBall(turnX*amount,turnY*amount);
    turnX*=1-amount;turnY*=1-amount;
  }else{turnX=turnY=flyX=flyY=0}
}

// Each ornament keeps its own projected coordinates, including during transitions.
function project(x,y,z,out=Object.create(null)){
  const depth=z*cYaw-x*sYaw;
  out.x=CX+S*(x*cYaw+z*sYaw);out.y=BY+S*(y+depth*pitch);out.z=depth;
  return out;
}
function shifted(o){
  const p=o.screen??(o.screen={x:0,y:0,z:0});
  if(!spread)return project(o.x,o.y,o.z,p);
  const {x,y,z}=o.cl,m=matrix;
  const rx=x*m[0]+y*m[1]+z*m[2],ry=x*m[3]+y*m[4]+z*m[5],rz=x*m[6]+y*m[7]+z*m[8];
  const tx=CX+rx*orbRadius,ty=orbY+ry*orbRadius;
  if(spread===1){p.x=tx;p.y=ty;p.z=rz;return p}
  project(o.x,o.y,o.z,p);
  const step=smooth(o.delay,1,spread),arc=4*step*(1-step)*orbRadius;
  p.x=mix(p.x,tx,step)+arc*o.curl*(1-Math.abs(rx));
  p.y=mix(p.y,ty,step)-arc*(.1+o.curl)*(1-Math.abs(ry));
  p.z=mix(p.z,rz,step);
  return p;
}
const giftAnchor={x:0,y:0,z:0};
const compareDecoration=(a,b)=>a.p.z-b.p.z;
let particleDetail=1;

let pitch=.132,targetPitch=.132,drifting=true;
let opening=0,flareTime=0;
const lightSets=[
  {name:'Vàng ấm',colors:[honey,honey,warm,honey,warm,honey,jade]},
  {name:'Đa sắc',colors:[ruby,honey,jade,iceGlow,ruby,warm,jade]},
  {name:'Trắng xanh',colors:[pearl,iceGlow,iceGlow,pearl,jade]}
];
let lightIndex=0,lampTime=0,blinkRate=1;
const lightButton=$('switchLights'),lightPanel=$('lightPanel'),blink=$('blink'),speed=$('speed');
const toneButtons=[...lightPanel.querySelectorAll('[data-tone]')];
function showLights(visible){
  lightPanel.hidden=!visible;lightButton.setAttribute('aria-expanded',String(visible));
  if(visible)toneButtons[lightIndex].focus({preventScroll:true});
}
function syncLights(save){
  lightButton.dataset.lamp=String(lightIndex);
  lightButton.title='Đèn · '+lightSets[lightIndex].name+' · '+(blink.checked?'Tự nháy':'Sáng đều');
  for(const [i,b] of toneButtons.entries())b.setAttribute('aria-pressed',String(i===lightIndex));
  speed.disabled=!blink.checked;
  blinkRate=Math.pow(3,(+speed.value-50)/50);
  speed.setAttribute('aria-valuetext',blinkRate.toFixed(1).replace('.',',')+' lần');
  if(save)try{localStorage.setItem('noel-lights-v1',JSON.stringify([lightIndex,blink.checked,+speed.value]))}catch{}
}
blink.checked=!reduced.matches;
try{
  const [tone,on,rate]=JSON.parse(localStorage.getItem('noel-lights-v1'));
  if(Number.isInteger(tone)&&lightSets[tone])lightIndex=tone;
  if(typeof on==='boolean')blink.checked=on;
  if(Number.isFinite(rate))speed.value=clamp(rate,0,100);
}catch{}
syncLights(false);
lightButton.onclick=()=>showLights(lightPanel.hidden);
$('hideLights').onclick=()=>{showLights(false);lightButton.focus({preventScroll:true})};
for(const b of toneButtons)b.onclick=()=>{lightIndex=Number(b.dataset.tone);syncLights(true)};
blink.onchange=speed.oninput=()=>syncLights(true);
function outsideLights(e){if(!lightPanel.hidden&&!lightPanel.contains(e.target)&&!lightButton.contains(e.target))showLights(false)}
document.addEventListener('pointerdown',outsideLights,true);
document.addEventListener('focusin',outsideLights);
document.addEventListener('keydown',e=>{
  if(!lightPanel.hidden&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();$('hideLights').click()}
});
function setFocus(enabled){
  world.classList.toggle('immersive',enabled);
  $('focusView').setAttribute('aria-pressed',String(enabled));
  $('focusView').setAttribute('aria-label',enabled?'Hiện điều khiển':'Ngắm cây toàn màn hình');
  $('focusView').title=$('focusView').getAttribute('aria-label');
}
$('focusView').onclick=()=>setFocus(!world.classList.contains('immersive'));
function finishOpening(){
  if(opening<1)opening=1;endFilm();
}
$('replay').onclick=()=>{
  $('guideDialog').close();setMode('tree');
  spread=spreadSpeed=spin=dragYaw=handYaw=elapsed=opening=0;
  drifting=true;targetPitch=pitch=.132;yaw=.38;previous=0;slowTurn=coasting=0;beginFilm();
};
function reveal(y){
  return opening===1?1:smooth(9.26,10.54,opening*FILM+clamp(y,-1,0)*.46);
}
// One immutable point buffer. Each tier, galaxy arm and orbit only changes its transform.

// ─── Hoạt cảnh mở đầu ───
const FILM=11.25;
const stageFog=$('cosmos');
const introSkip=$('skipOpening');
let velvet,starGeometry;
function makeStars(){
  const data=new Float32Array(180000*8),boughs=[],rings=[],crown=[],sky=[];
  let state=41183,offset=0;
  const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
  const fuzz=()=>rand()+rand()+rand()-1.5;
  const frost=[.78,.916,1],rose=[1,.72,.785],golden=[1,.846,.57],opal=[1,.951,.92],lagoon=[.51,.824,1],iris=[.78,.71,1];
  function point(x,y,z,size,c,energy){
    data[offset++]=x;data[offset++]=y;data[offset++]=z;data[offset++]=size;
    data[offset++]=c[0];data[offset++]=c[1];data[offset++]=c[2];data[offset++]=energy;
  }
  function group(n,build){
    const first=offset/8;
    for(let i=0;i<n;i++)build(i);
    return {first,n};
  }
  // Cold and warm arms interleave across the inclined plane of the galaxy.
  const disk=group(58400,()=>{
    const lane=Math.floor(rand()*4),q=rand(),r=.034+Math.pow(q,1.64)*1.23;
    const a=lane*Math.PI/2-3.35*Math.log(r+.15)+fuzz()*(.49+q*.281);
    const h=fuzz()*(.016+.051*q);
    const c=rand()<.18?opal:lane%2?golden:lagoon;
    point(r*Math.cos(a),h,r*Math.sin(a),.00127+.00206*rand()**2,c,(.56+.47*rand())*(1-.89*q*q));
  });
  const mist=group(6500,()=>{
    const a=rand()*TAU,r=.143+fuzz()*.073;
    point(r*Math.cos(a),fuzz()*.017,r*Math.sin(a),.0016+rand()*.0024,rand()<.37?frost:opal,.38+rand()*.54);
  });
  for(let j=0;j<7;j++){
    const g=group(j<3?4990:3450,()=>{
      const a=rand()*TAU,r=1+fuzz()*.019;
      point(r*Math.cos(a),.012*fuzz(),r*Math.sin(a),.0027+rand()*.0049,rand()<.58?golden:opal,.35+.57*rand());
    });
    rings.push(g);
  }
  const trunkCloud=group(3700,()=>{
    const h=rand()*.95,r=(.012+.022*(1-h))*rand(),a=TAU*rand()+h*5;
    point(r*Math.cos(a),-h,r*Math.sin(a),.001+rand()*.002,golden,.68*rand());
  });
  for(let j=0;j<10;j++){
    const v=j/10,radius=.405*(1-v)**.91,flowers=17-j,phase=j*1.753;
    const lights=[];
    function petal(k,u,fringe){
      const a=phase+k*TAU/flowers+1.34*u+fringe;
      const r=radius*(.06+.94*u)*(1+.055*Math.sin(k*2.591+j));
      const h=(.146-.214*u+.107*u**4)*(1-.22*v)+.016*Math.sin(phase+2.74*k)*u+.085*fringe;
      return [r*Math.cos(a),-h,r*Math.sin(a)];
    }
    for(let k=0;k<flowers;k++)lights.push(petal(k,.99,0));
    const groupData=group(Math.round(8400-5080*v),()=>{
      const k=(rand()*flowers)|0,spine=rand()<.56;
      const u=.02+.98*Math.sqrt(rand()),lane=fuzz()*(spine?.011:.144);
      const [x,y,z]=petal(k,u,lane),drift=(spine?.00185:.015)*(1-.57*v);
      const c=rand()<.64?opal:[frost,rose,iris,golden][k%4];
      point(x+fuzz()*drift,y+fuzz()*drift,z+fuzz()*drift,.00094+.00222*rand()**3,c,(.38+.64*rand())*(spine?1:.72));
    });
    const filaments=[];
    for(let k=0;k<flowers;k++){
      const line=[];
      for(let i=0;i<=28;i++)line.push(petal(k,.06+.94*i/28,0));
      filaments.push(line);
    }
    boughs.push({g:groupData,lights,filaments,radius,base:.078+j*.09});
  }
  for(let j=0;j<3;j++){
    crown.push(group(900,()=>{
      const a=rand()*TAU,r=1+.007*fuzz();
      point(r*Math.cos(a),.005*fuzz(),r*Math.sin(a),.008+rand()*.013,[golden,lagoon,opal][j],.78);
    }));
  }
  for(let i=0;i<3;i++){
    sky.push(group(1900,()=>{
      const a=rand()*TAU,z=2*rand()-1,r=Math.sqrt(1-z*z),k=.98+fuzz()*.29;
      point(r*Math.cos(a)*k,r*Math.sin(a)*k,z*k,.002+rand()*.006,[frost,rose,golden][i],.25+.7*rand());
    }));
  }
  return {disk,mist,trunkCloud,rings,boughs,crown,sky,buffer:data.subarray(0,offset)};
}

function starPipeline(gl,points){
  const sources=[`#version 300 es
  precision highp float;
  layout(location=0) in vec4 pos;
  layout(location=1) in vec4 tint;
  uniform mat3 axes;
  uniform vec4 pan;
  uniform vec4 viewport;
  uniform vec4 light;
  out vec4 v;
  void main(){
    vec3 p=axes*pos.xyz*pan.z;
    float depth=1./max(.44,1.-.26*p.z/viewport.y);
    vec2 px=pan.xy+vec2(p.x,p.y+pan.w*p.z);
    px=vec2(pan.x,viewport.y*.5)+(px-vec2(pan.x,viewport.y*.5))*depth;
    gl_Position=vec4((px/viewport.xy-.5)*vec2(2.,-2.),0.,1.);
    float wave=sin(light.x+float(gl_VertexID%647)*24.361);
    float d=clamp(pos.w*light.w*depth*viewport.z,1.0,6.0*viewport.z);
    gl_PointSize=d;
    float a=clamp(tint.a*light.y*(.92+wave*.32)*light.z,0.,1.);
    v=vec4(tint.rgb*a,a);
  }`,`#version 300 es
  precision mediump float;
  in vec4 v;
  out vec4 color;
  void main(){
    vec2 p=gl_PointCoord*2.-1.;
    color=v*(1.-smoothstep(.04,1.12,dot(p,p)));
  }`];
  const program=linkProgram(gl,...sources);
  const vao=gl.createVertexArray(),buf=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
  for(let i=0;i<2;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,16*i);
  }
  gl.bindVertexArray(null);
  const [axes,pan,view,light]=['axes','pan','viewport','light'].map(k=>gl.getUniformLocation(program,k));
  return {
    begin(){
      gl.useProgram(program);gl.bindVertexArray(vao);
      gl.uniform4f(view,W,H,dpr,0);gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    },
    paint(g,m,n,boost){
      gl.uniformMatrix3fv(axes,false,m.mat);
      gl.uniform4f(pan,m.x,m.y,m.scale,m.slope);
      gl.uniform4f(light,elapsed*4,m.alpha,boost,m.px);
      gl.drawArrays(gl.POINTS,g.first,n);
    },
    end(){gl.bindVertexArray(null);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)}
  };
}
// In software mode the same positions project onto Canvas 2D at a smaller sampling density.
function starSoftware(ctx,points){
  const cache=new Map(),inks=[];
  for(let i=0;i<points.length;i+=8){
    const color=points[i+4]*255<<16|points[i+5]*255<<8|points[i+6]*255;
    if(!cache.has(color))cache.set(color,'#'+color.toString(16).padStart(6,'0'));
    inks.push(cache.get(color));
  }
  return {
    begin(){ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalCompositeOperation='lighter'},
    paint(g,m,n,boost){
      ctx.setTransform(dpr,0,0,dpr,0,0);
      const b=m.mat,k=m.scale,half=H*.5;
      for(let i=g.first;i<g.first+n;i++){
        const l=i*8,x=points[l],y=points[l+1],z=points[l+2];
        const dz=(b[2]*x+b[5]*y+b[8]*z)*k,f=1/Math.max(.44,1-.26*dz/H);
        const xx=m.x+(b[0]*x+b[3]*y+b[6]*z)*k*f;
        const yy=half+(m.y-half+(b[1]*x+b[4]*y+b[7]*z)*k+dz*m.slope)*f;
        if(xx<0||xx>W||yy<0||yy>H)continue;
        const s=clamp(points[l+3]*m.px*f*.91,1,3.4);
        ctx.fillStyle=inks[i];ctx.globalAlpha=clamp(points[l+7]*m.alpha*boost*.83);
        ctx.fillRect(xx-s*.5,yy-s*.5,s,s);
      }
    },
    end(){ctx.restore()}
  };
}
function layerTransform(x,y,scale,slope,spin,tilt,roll,alpha,px){
  const a=Math.cos(spin),b=Math.sin(spin),c=Math.cos(tilt),d=Math.sin(tilt),e=Math.cos(roll),f=Math.sin(roll);
  const mat=new Float32Array([e*a-f*d*b, f*a+e*d*b,-c*b,-f*c,e*c,d,e*b+f*d*a,f*b-e*d*a,c*a]);
  return {x,y,scale,slope,alpha,px,mat};
}
function projectStar(m,x,y,z){
  const b=m.mat,k=m.scale,depth=(b[2]*x+b[5]*y+b[8]*z)*k;
  const f=1/Math.max(.44,1-.26*depth/H);
  return {x:m.x+(b[0]*x+b[3]*y+b[6]*z)*k*f,y:H*.5+(m.y-H*.5+(b[1]*x+b[4]*y+b[7]*z)*k+depth*m.slope)*f,z:depth/k};
}
function sparkleAt(p,size,alpha,tint=pearl,phase=0){
  if(alpha<.012||p.x< -size||p.x>W+size||p.y< -size||p.y>H+size)return;
  painter.stamp(tint,p.x,p.y,size*1.67,undefined,0,alpha*.8);
  painter.stamp(pearl,p.x,p.y,size*2.43,size*.143,0,alpha*.54);
  painter.stamp(flare,p.x,p.y,size,size*1.16,phase*.05,alpha);
  painter.stamp(flare,p.x,p.y,size*.64,size*.64,.785+phase*.05,alpha*.68);
  painter.stamp(white,p.x,p.y,Math.max(1.1,size*.088),undefined,0,alpha);
}
let layerOwner=null,settled=false;
const starTints=[iceGlow,velvetPink,pearl,warm,pearl];
function endFilm(){
  if(settled)return;
  world.classList.remove('opening','credits');
  stageFog.hidden=true;introSkip.hidden=true;settled=true;
}
function beginFilm(){
  settled=false;stageFog.hidden=false;introSkip.hidden=false;stageFog.style.opacity='1';
  world.classList.add('opening');world.classList.remove('credits');
}
function openingDust(){
  const t=opening*FILM;
  const night=1-smooth(8.45,11.07,t),film=1-smooth(9.33,11.05,t);
  if(t>8.4)stageFog.style.opacity=night;
  if(t>8.95&&!world.classList.contains('credits'))world.classList.add('credits');
  if(t>8.8&&!introSkip.hidden)introSkip.hidden=true;
  if(!film)return;
  if(!starGeometry)starGeometry=makeStars();
  const list=starGeometry;
  if(layerOwner!==painter){velvet=painter.stars(list.buffer);layerOwner=painter}
  const software=!!painter.foliage;
  const density=software?mix(.237,.126,smooth(21,59,frameCost)):quality*mix(1,.52,smooth(1.13*frameBudget,2.44*frameBudget,frameCost));
  const boost=Math.min(2.15,1/Math.sqrt(density));
  function paint(g,m){
    if(m.alpha<.004)return;
    velvet.paint(g,m,Math.max(1,Math.round(g.n*density)),boost);
  }
  const short=Math.min(W,H),wide=Math.min(H,W*.81),pull=smooth(6.02,8.65,t),lock=smooth(8.43,11.12,t);
  const lift=smooth(1.58,2.84,t),risen=clamp((t-2.47)/3.87);
  const climbs=risen*risen*(2.12-1.12*risen);
  const zoom=wide*(2.23-.55*climbs);
  const heroSize=Math.min(W*1.078,H*.685);
  const scale=mix(mix(zoom,heroSize,pull),S,lock);
  const base=mix(mix(H*.515+wide*.344*lift+zoom*.733*climbs,Math.min(H*.805,H*.5+heroSize*.455),pull),BY,lock);
  const x=CX;
  const haze=smooth(0,1.2,t);
  const floorScale=mix(wide*(.812-.366*haze+.31*lift),scale*.92,pull);
  const slope=.30-.19*lift+.16*pull;
  const turning=.45*t+.38*smooth(1,3,t);
  const floorAlpha=film*(1-.21*pull);
  velvet.begin();
  if(base<H+floorScale*.83){
    paint(list.disk,layerTransform(x,base,floorScale,slope,turning*.56,0,0,floorAlpha,Math.min(1490,floorScale*2.4)));
    paint(list.mist,layerTransform(x,base,floorScale,slope,turning,0,0,floorAlpha,Math.min(1290,floorScale*2)));
    for(let j=0;j<7;j++){
      const vertical=j>=3,life=1-smooth(vertical?1.1:1.65,vertical?2.32:2.86,t);
      if(life<=0)continue;
      const r=wide*mix(1.19-j*.052,.515+.107*Math.cos(j*2.9),smooth(-.22,1.6,t))*(1-.77*smooth(1.36,2.72,t));
      const a=turning*(1.2+j*.18)+2*j;
      const m=layerTransform(x,base,r,slope,a,vertical?(.54+.49*Math.sin(.8*t+j)):0,vertical?(j-3)*1.09+.27*t:0,.87*life,r);
      paint(list.rings[j],m);
      let last=projectStar(m,1,0,0);
      for(let q=1;q<=104;q++){
        const p=projectStar(m,Math.cos(q*TAU/104),0,Math.sin(q*TAU/104));
        const dx=p.x-last.x,dy=p.y-last.y,theta=Math.atan2(dy,dx),len=Math.sqrt(dx*dx+dy*dy);
        const u=(last.x+p.x)*.5,v=(last.y+p.y)*.5;
        const brightness=(.46+.38*p.z)*life;
        painter.stamp(warm,u,v,len*2.9+2,Math.max(4,r*.035),theta,brightness*.43);
        painter.stamp(white,u,v,len*1.29+.4,Math.max(.83,r*.0022),theta,brightness*.78);
        last=p;
      }
      for(let i=0;i<11;i++){
        const p=projectStar(m,Math.cos(i*TAU/11),0,Math.sin(i*TAU/11));
        const wave=.5+.5*Math.sin(3*i+j+t*3.8);
        sparkleAt(p,clamp(r*.118,9,90)*(.31+.79*wave),(.61+.37*p.z)*life,warm,j*.3);
      }
    }
    painter.stamp(iceGlow,x,base,floorScale*1.77,floorScale*.57,0,floorAlpha*.47);
    for(let i=0;i<2;i++){
      const loop=layerTransform(x,base,floorScale,slope,turning*.56,0,0,1,1);
      for(let q=1;q<=140;q++){
        const rr=.092+q*.0054,spin=i*Math.PI-3.35*Math.log(rr+.15);
        const p=projectStar(loop,rr*Math.cos(spin),0,rr*Math.sin(spin));
        const b=projectStar(loop,-rr*Math.sin(spin),0,rr*Math.cos(spin));
        painter.stamp(warm,p.x,p.y,floorScale*.154,floorScale*.087,0,floorAlpha*.094*(1-rr));
        painter.stamp(iceGlow,b.x,b.y,floorScale*.154,floorScale*.087,0,floorAlpha*.099*(1-rr));
      }
    }
    painter.stamp(pearl,x,base,floorScale*.97,floorScale*.315,0,floorAlpha*(.62-.19*pull));
    painter.stamp(warm,x,base,floorScale*1.41,floorScale*.028,0,.81*floorAlpha);
  }
  const growth=smooth(1.58,6.76,t);
  if(growth>0){
    const treeSlope=.068+.067*pull;
    paint(list.trunkCloud,layerTransform(x,base,scale*(.157+.84*clamp((t-1.76)/4.85)),treeSlope,turning,0,0,film*.64,Math.min(scale,1170)));
    for(let j=0;j<10;j++){
      const {g,base:h,radius,lights,filaments}=list.boughs[j];
      const age=t-(1.68+j*.448);
      if(age<=0)break;
      const spreadOut=1-(1-clamp(age/1.26))**3;
      const k=scale*spreadOut,cy=base-scale*h;
      if(cy>H+k*.45||cy<-.22*k)continue;
      const strength=smooth(.02,.6,age)*film;
      const m=layerTransform(x,cy,k,treeSlope,turning*.585+j*.43+1.54*spreadOut,0,0,strength*.83,Math.min(scale*1.24,1810));
      paint(g,m);
      // Faint curved filaments under the stardust keep each bough continuous in motion.
      const coarse=software||frameCost>frameBudget*1.75;
      for(let j=0;j<filaments.length;j+=software?2:1){
        const l=filaments[j];
        let prev=projectStar(m,...l[0]);
        for(let a=coarse?2:1;a<l.length;a+=coarse?2:1){
          const p=projectStar(m,...l[a]),luma=strength*(.64+.62*p.z);
          if(p.x>-45&&p.x<W+45&&p.y>-50&&p.y<H+50){
            const dx=p.x-prev.x,dy=p.y-prev.y,ang=Math.atan2(dy,dx),width=Math.sqrt(dx*dx+dy*dy);
            const u=(p.x+prev.x)*.5,v=(p.y+prev.y)*.5;
            painter.stamp(pearl,u,v,width*2.6+2,clamp(scale*.016,6,35),ang,luma*.22);
            painter.stamp(white,u,v,width*1.34+.6,clamp(scale*.0012,1.08,2.15),ang,luma*(software?.61:.465));
          }
          prev=p;
        }
      }
      painter.stamp(pearl,x,cy-.074*k,k*radius*2.44,k*.292,0,strength*.25);
      for(let i=0;i<lights.length;i++){
        const [u,v,w]=lights[i],p=projectStar(m,u,v,w);
        const z=clamp(.5+p.z/(2*radius)),phase=2.72*i+j*1.43;
        const pulse=(.5+.5*Math.sin(phase+t*(2.3+.81*Math.cos(phase))))**2;
        const size=clamp(scale*.056,15,64)*(.38+.54*pulse+.46*z);
        const tint=starTints[(i+j)%5];
        sparkleAt(p,size,strength*(.35+.48*z+.16*pulse),tint,phase*.11);
      }
    }
    const tipY=base-scale*1.009;
    const head=base-scale*(.112+.88*clamp((t-2.01)/4.56));
    const flash=smooth(1.55,2.19,t)*(1-smooth(6.22,7.4,t));
    if(flash>0){
      painter.stamp(pearl,x,head,scale*.311,scale*.184,0,flash*.47);
      painter.stamp(pearl,x,head,scale*.457,scale*.029,0,flash*.86);
      sparkleAt({x,y:head},clamp(scale*.112,40,147),flash,pearl);
    }
    const shine=smooth(6.13,6.77,t)*film;
    if(shine>0){
      const size=scale*(.096+.036*(1-smooth(6.67,7.89,t)));
      for(let j=0;j<3;j++){
        const m=layerTransform(x,tipY,size,.02,t*1.17+j,.38+.139*Math.cos(t+j),t*.52+j*1.047,shine,size);
        paint(list.crown[j],m);
        let prev=projectStar(m,1,0,0);
        for(let a=1;a<=64;a++){
          const p=projectStar(m,Math.cos(a*TAU/64),0,Math.sin(a*TAU/64));
          strand(prev.x,prev.y,p.x,p.y,1.07,[cream,blue,white][j],shine*.6);prev=p;
        }
        sparkleAt(projectStar(m,1,0,0),size*.345,.98*shine,warm);
      }
      painter.stamp(warm,x,tipY,size*3.17,undefined,0,shine*.45);
      painter.stamp(pearl,x,tipY,size*.89,undefined,0,shine*.85);
      sparkleAt({x,y:tipY},size*1.28,shine,pearl);
    }
    for(let j=0;j<3;j++){
      const age=t-[6.83,7.26,7.72][j];
      if(age<0||age>2.38)continue;
      const r=short*.19*(1-Math.exp(-2.22*age)),intensity=smooth(0,.08,age)*(1-smooth(.14,2.26,age));
      const xx=x+[-.41,.37,-.32][j]*short,yy=H*[.31,.195,.145][j]+age*age*short*.063;
      paint(list.sky[j],layerTransform(xx,yy,r,0,t*.18,0,0,intensity,r*2.2));
      sparkleAt({x:xx,y:yy},short*.14,intensity**6,[iceGlow,velvetPink,warm][j]);
    }
  }
  velvet.end();painter.resumeStars?.();
}
introSkip.onclick=()=>{finishOpening();$('album').focus({preventScroll:true})};

// The sleigh flies on a transparent layer between the distant sky and the 3D branches.
// Paint the illuminated coach and deer once. The legs, traces and sparkles stay articulated.

// ─── Xe trượt tuyết và tuần lộc ───
const flySleigh=(()=>{
  const pane=$('sleigh'),ctx=pane.getContext('2d');
  if(!ctx||typeof Path2D==='undefined')return ()=>{};
  const gold='#ffdc88',light='#fff0c6',snow='#fff7ec',ink='#211831';
  function plate(w,h,draw){
    const [c,g]=surface(w*2,h*2);
    g.scale(2,2);g.lineJoin=g.lineCap='round';
    const path=(d,f,s,width=1)=>{
      const shape=new Path2D(d);
      if(f){g.fillStyle=f;g.fill(shape)}
      if(s){g.strokeStyle=s;g.lineWidth=width;g.stroke(shape)}
    };
    const color=(a,b,...cs)=>stops(g.createLinearGradient(0,a,0,b),cs);
    const glowAt=(x,y,r,warm)=>{
      const halo=stops(g.createRadialGradient(x,y,0,x,y,r),[warm,'#ff9f2639','#ff921400']);
      oval(g,x,y,r,r,halo);
    };
    draw(g,path,color,glowAt);return c;
  }
  const coach=plate(174,134,(g,p,t,halo)=>{
    const rim=t(62,118,'#ffe096','#fff2a1','#b96627','#ffc25a','#fff1a8');
    const red=t(40,107,'#ff6b47','#c5142c','#6d0a2e','#ef3a31');
    // Brass runners and a carved scroll beneath the footboard.
    p('M11 118Q34 117 30 94M74 120Q90 105 79 96M133 116Q116 113 118 94',null,ink,7);
    p('M11 118Q34 117 30 94M74 120Q90 105 79 96M133 116Q116 113 118 94',null,rim,4.2);
    p('M7 112Q11 121 30 121L128 119C172 118 175 88 160 87C147 85 147 101 158 99',null,ink,7.3);
    p('M7 112Q11 121 30 121L128 119C172 118 175 88 160 87C147 85 147 101 158 99',null,rim,4.6);
    p('M13 116Q23 121 59 119L130 117Q154 115 161 104',null,light,1.2);
    // Gift bundles tied to the back of the seat.
    function parcel(x,y,w,h,a,c){
      g.save();g.translate(x,y);g.rotate(a);
      g.fillStyle=c;g.fillRect(-w/2,0,w,h);g.strokeStyle=gold;g.lineWidth=1.4;g.strokeRect(-w/2,0,w,h);
      g.fillStyle='#ffc85e';g.fillRect(-2,0,4,h);g.fillRect(-w/2,5,w,2);
      p('M0 0C-17 -2 -11 -17 0 0C13 -16 16 -2 0 0',null,gold,2.5);g.restore();
    }
    parcel(27,41,24,30,-.27,'#0c8d7d');parcel(51,36,21,40,.16,'#bd152d');
    p('M16 74Q7 43 47 44L40 30L55 36L67 28L61 46Q81 49 77 79Z',t(30,80,'#ffb441','#dd3d21','#7b1227'),gold,1.3);
    p('M46 44L62 46M60 46Q52 49 48 63M42 46Q24 51 27 63',null,'#ffe09a',1.8);
    // Santa, the belted coat, glove and curled beard.
    p('M69 43Q49 52 54 80L100 88Q115 63 92 46Z',red,'#611331',2);
    p('M58 68Q73 78 99 72',null,ink,7);
    p('M82 72L90 72L90 79L82 79Z',ink,gold,2);
    p('M79 53Q89 66 105 64L115 57',null,ink,17);
    p('M79 52Q89 65 105 63L115 56',null,'#e92c34',14);
    p('M109 53L115 63',null,snow,6);
    p('M117 54Q117 45 121 52Q131 46 130 56Q128 63 118 60Z','#15413a',gold,1.8);
    p('M61 26Q49 33 57 41Q50 51 69 51Q66 59 80 65Q101 69 104 46Q103 26 92 24Z',t(23,68,snow,'#feefd8','#b8cadd'));
    oval(g,81,33,15,12,'#f5a668');oval(g,94,36,6,4.8,'#ff8f59');
    p('M74 41Q78 34 89 39Q94 43 99 40Q104 45 95 47Q87 43 85 47Q76 51 68 43Z',snow);
    p('M81 35Q84 31 87 34',null,ink,2.1);
    p('M84 47Q87 54 92 47Z','#8d2c32');
    p('M60 28Q51 10 35 24Q43 6 65 6Q81 4 91 24Z',t(5,27,'#ff7e54','#ea1b26','#90102e'),gold,1);
    oval(g,35,25,6.2,6.2,snow);
    p('M60 29Q76 21 94 27',null,snow,8.5);
    p('M64 32Q60 42 73 46M70 54Q81 62 95 54',null,snow,3);
    // Velvet side panel, raised rim, painted stars and lantern.
    p('M8 59C30 54 33 75 71 76L115 76Q139 74 136 58Q142 48 151 59Q154 104 110 105L51 105Q27 105 21 79Q20 63 8 67Z',t(57,105,'#fa4837','#a20d2a','#771029','#d3212c'),rim,3.6);
    p('M9 60C30 55 32 77 70 77L115 77Q140 74 137 59Q141 49 151 59',null,light,2.5);
    p('M27 78Q36 101 61 100L111 100Q133 98 141 82M47 84Q60 98 75 90M118 84Q105 98 90 90',null,gold,1.8);
    p('M82 77L85 85L94 88L85 90L82 99L79 90L70 88L79 85Z',light);
    for(let i=0;i<4;i++)oval(g,[41,63,103,126][i],i===0||i===3?84:86,1.6,1.6,light);
    p('M137 49H151L148 64H139Z',light,'#da7927',2);
    p('M135 49L144 42L153 49Z',rim);
    halo(144,55,26,'#fff390d1');halo(9,60,14,'#ffda75bf');oval(g,9,60,3,3,light);
  });
  function makeDeer(leader){
    return plate(130,94,(g,p,t,halo)=>{
      g.translate(52,65);
      const coat=t(-29,13,'#efb970','#bf7444','#835036','#3c2232');
      // Two asymmetric racks, each with distinct tines.
      p('M34 -32Q27 -40 26 -49L27 -55M27 -47L20 -52M28 -43Q34 -47 33 -52',null,'#cb9561',2.8);
      const rack='M31 -29C29 -43 11 -35 5 -53M17 -42Q11 -49 14 -56M24 -40Q18 -48 21 -53M28 -38Q34 -42 32 -48M8 -48L1 -50';
      p(rack,null,'#512538',4.6);p(rack,null,'#ffcf7e',2.7);
      p('M6 -53Q9 -44 18 -42M13 -54L14 -50M21 -53L21 -48',null,light,1.25);
      p('M-23 0Q-36 1 -40 -13Q-30 -13 -22 -8',snow,'#653325',1.4);
      p('M-30 -1Q-33 -16 -15 -14C0 -13 9 -12 16 -19L26 -33Q35 -39 43 -30L55 -25Q58 -14 39 -16L33 -2C27 14 14 16 0 11Q-10 8 -16 12Q-27 15 -30 -1Z',coat,'#49202d',2.4);
      p('M-29 -7Q-26 -16 -10 -13Q9 -11 16 -19L25 -31',null,'#ffdf9c',1.9);
      p('M29 -26Q19 -24 15 -35Q24 -36 29 -30Z','#c6814b',gold,1.35);
      p('M52 -20Q45 -16 39 -22Q34 -17 32 -12L30 -15Q28 -10 23 -9L26 -7L19 -4Q25 3 30 0L35 -6L39 -16Q54 -13 55 -22Z','#fff1cf');
      p('M16 -18Q20 -5 34 -6',null,'#942336',6.1);
      p('M16 -20Q21 -7 35 -8',null,'#ffbe47',1.55);
      oval(g,32,-3,3.3,3.3,gold);oval(g,31,-4,1.3,1.3,light);
      oval(g,37,-27,2.1,2.2,ink);oval(g,37.5,-28,.88,.88,snow);
      oval(g,55,-23,4,3.4,leader?'#ff4240':ink);
      if(leader){halo(55,-23,19,'#ff3623cd');oval(g,55,-24,2,1.7,'#ffe6b2')}
      p('M-17 -11Q-10 -2 -16 10',null,'#6e1b22',4.8);
      p('M-17 -11Q-10 -2 -16 10',null,gold,1.65);
      for(let i=0;i<4;i++)oval(g,i*5-8,-7+(i%2)*3,1.25,1,light);
    });
  }
  const buck=makeDeer(false),leader=makeDeer(true);
  // The foreleg folds under the chest while the opposite hind leg drives back.
  function leg(back,far,phase){
    const kick=Math.cos(phase),lift=(1+Math.sin(phase))*.5;
    const x=back?-19:15,y=2+(far?-2:1);
    const thigh=(back?-.26:.51)+(back?-.66:.72)*kick;
    const shin=back?thigh-.76+lift*.32:thigh-1.34*lift;
    const kx=x+18*Math.sin(thigh),ky=y+18*Math.cos(thigh);
    const sx=kx+14*Math.sin(shin),sy=ky+14*Math.cos(shin);
    const tx=sx+8*Math.sin(shin+(back?.65:.11)),ty=sy+8*Math.cos(shin+(back?.65:.11));
    const color=far?'#512b32':'#9a5436';
    line(ctx,x,y,kx,ky,color,back?9:7.2);
    line(ctx,kx,ky,sx,sy,color,4.3);
    line(ctx,sx,sy,tx,ty,far?'#87614c':'#ffe4ad',3.6);
    line(ctx,tx,ty,tx+(back?-.7:2.3),ty+3,ink,4.2);
    if(!far)line(ctx,kx+1,ky-1,sx+1,sy-1,'#f4b670',1.2);
  }
  const traces=[{},{},{}];
  const shimmer=plate(42,42,(g,p,t,glowAt)=>{
    glowAt(21,21,21,'#ffcf74c9');p('M21 3Q22 20 37 21Q22 22 21 39Q20 22 5 21Q20 20 21 3Z',light);
  });
  function frame(t){
    const g=ctx;
    g.clearRect(0,0,pane.width,pane.height);
    const scale=pane.width/688;
    g.setTransform(scale,0,0,scale,132*scale,48*scale);
    g.lineCap=g.lineJoin='round';
    const bob=Math.sin(t*2.9)*3;
    for(let i=0;i<55;i++){
      const q=(i*.618034+t*(.39+.03*(i%5)))%1;
      const x=20-149*q,y=113-12*q+Math.sin(i*3.77+q*4)*q*23+Math.cos(i)*3+bob;
      g.globalAlpha=(1-q*q)*(.67+.33*Math.sin(i+8*t));
      if(i%6===0){const r=(1-q)*9+4;g.drawImage(shimmer,x-r,y-r,r*2,r*2)}
      else oval(g,x,y,i%3?1.25:2.2,1.25,light);
    }
    g.globalAlpha=1;
    let px=124,py=55+bob;
    for(let k=0;k<traces.length;k++){
      const v=traces[k],phase=t*6.3-k*1.64;
      v.x=231+k*115+Math.sin(phase)*2;
      v.y=67-k*12+4*Math.sin(phase*2-.47)+3*Math.cos(t*2.9+k*.27);
      v.tilt=-.098+.058*Math.sin(phase*2);
      v.phase=phase;
      const ux=v.x+23,uy=v.y-11;
      g.beginPath();g.moveTo(px,py);g.quadraticCurveTo((px+ux)*.5,(py+uy)*.5+21,ux,uy);
      g.lineWidth=3.7;g.strokeStyle='#592038';g.stroke();g.lineWidth=1.85;g.strokeStyle=gold;g.stroke();
      g.beginPath();g.moveTo(px-1,py+2);g.quadraticCurveTo((px+ux)*.5,(py+uy)*.5+36,ux,uy+3);
      g.lineWidth=1.5;g.strokeStyle='#ea9b55';g.stroke();
      px=ux;py=uy;
    }
    for(let k=0;k<traces.length;k++){
      const v=traces[k];
      g.save();g.translate(v.x,v.y);g.rotate(v.tilt);
      // Slightly stagger the two sides of each gallop.
      leg(true,true,v.phase+.89);leg(false,true,v.phase+.49);
      g.drawImage(k===2?leader:buck,-52,-65,130,94);
      leg(true,false,v.phase-.36);leg(false,false,v.phase-.65);
      const r=9+2*Math.sin(t*6+k);g.drawImage(shimmer,32-r,-3-r,r*2,r*2);
      g.restore();
    }
    g.save();g.translate(81,72+bob);g.rotate(.027*Math.sin(t*2.9+.83));
    g.drawImage(coach,-81,-72,174,134);
    g.drawImage(shimmer,42,-39,43,43);g.restore();
    g.resetTransform();
  }
  let clock=0,still=false,paintTime=-1;
  return function(dt){
    if(opening<1){clock=0;still=false;if(!pane.hidden)pane.hidden=true;return}
    const quiet=reduced.matches;
    if(!quiet)clock+=dt;
    const period=mobile?15:19,duration=mobile?10.5:13;
    const f=quiet?(mobile?.7:.568):((clock+duration*.058)%period)/duration;
    if(f>=1||spread>.97){if(!pane.hidden)pane.hidden=true;return}
    const unit=mobile?clamp(W*.54,176,295)/520:clamp(Math.min(W*.257,H*.392),215,448)/520;
    const w=688*unit,h=204*unit;
    const pixel=Math.min(2.65,Math.max(1.5,dpr));
    const width=Math.round(w*pixel);
    if(pane.width!==width){
      pane.width=width;pane.height=Math.round(h*pixel);
      pane.style.width=w+'px';pane.style.height=h+'px';still=false;
    }
    if(pane.hidden)pane.hidden=false;
    // Travel right to left. Rise over the lettering and dip behind the top branches.
    const x=mix(W+687*unit,-12*unit,f);
    const u=clamp((x-w*.57)/W);
    const sky=mobile?Math.max(202+h*.22,BY-S*.898):H*(.144+.159*smooth(.29,.88,u))+9;
    const wave=sky+Math.sin(f*TAU*1.45+.8)*Math.min(H*.021,19)+4*Math.sin(clock*1.4);
    const tilt=.016+.050*Math.cos(f*TAU*1.45+.8);
    const y=mobile?wave:Math.max(wave,78+.395*h+Math.max(0,tilt)*w);
    pane.style.transform='translate3d('+x.toFixed(2)+'px,'+(y-h*.57).toFixed(2)+'px,0) rotate('+tilt.toFixed(4)+'rad) scaleX(-1)';
    pane.style.opacity=((1-smooth(.08,.95,spread))*(quiet?.91:smooth(0,.46,clock))*.98).toFixed(3);
    // Vị trí xe luôn chạy theo màn hình. Cập nhật riêng chuyển động chân tuần lộc.
    if(!still||clock<paintTime||(!quiet&&clock-paintTime>=.0158)){
      frame(quiet?.8:clock);
      paintTime=clock;still=true;
    }
  };
})();

function floatingLights(){
  const count=mobile?83:145;
  for(let i=0;i<count;i++){
    const f=flakes[i],k=f.depth;
    const x=(f.u*W+elapsed*(2+3*k)+16*Math.sin(elapsed*.31+f.phase)+30)%(W+60)-30;
    const y=((1+f.v)*(H+50)-(elapsed*(5+13*k))%(H+50))%(H+50)-25;
    const a=(.23+.59*k)*(.66+.34*Math.sin(f.phase+elapsed*1.8))*(1-.54*spread);
    if(k>.76)painter.stamp(i%2?warm:honey,x,y,11+6*k,undefined,0,a*.57);
    painter.stamp(i%4?cream:white,x,y,.9+1.86*k,undefined,0,a);
  }
  // Faint, short-lived meteors high in the sky.
  if(reduced.matches)return;
  const t=(elapsed+4.4)%13.7;
  if(t>1.65)return;
  const endX=W*(.525-t*.164),endY=H*(.025+t*.155);
  const opacity=Math.sin(t*Math.PI/1.65)**2;
  for(let j=1;j<34;j++){
    const k=j/34;
    painter.stamp(iceGlow,endX+k*.123*W,endY-k*.116*H,10-6*k,undefined,0,opacity*(1-k)*.54);
  }
  painter.stamp(flare,endX,endY,39,39,.2,opacity);
}
// Keep the new artwork embedded in the export. Both renderers use this same atlas.
const friends=[];
const miniature=new Image();
miniature.onload=()=>{
  for(const [x,width] of [[0,572],[618,582]]){
    const [c,g]=surface(432,Math.round(miniature.height*432/width));
    g.imageSmoothingQuality='high';
    g.drawImage(miniature,x,0,width,miniature.height,0,0,c.width,c.height);
    friends.push(pack(c));
  }
  painter.refresh?.();
};
function starCrown(y,alpha){
  const glitter=blink.checked?.5+.5*Math.sin(lampTime*2.25):.66;
  painter.stamp(warm,CX,y,S*.62,S*.022,0,(.39+glitter*.25)*alpha);
  painter.stamp(pearl,CX,y,S*.49,S*.0036,0,.84*alpha);
  for(let k=0;k<21;k++){
    const phase=k*2.4+elapsed*.12,r=S*(.061+.052*(k%7)/7);
    const x=CX+r*Math.cos(phase),u=y+.92*r*Math.sin(phase);
    const a=(.46+.43*Math.cos(3.5*k+elapsed*1.36))*alpha;
    const sz=Math.max(1.1,S*(.0015+.00062*(k%4)));
    painter.stamp(cream,x,u,sz,undefined,0,a);
    if(k%4===0)painter.stamp(flare,x,u,sz*10,undefined,.2,a);
  }
}

function atTheFoot(solid){
  const opacity=solid*reveal(-.06);
  if(opacity<.004)return;
  // A tiny winding strand clipped by the sides of the trunk.
  for(let row=0;row<2;row++){
    let last=null;
    for(let i=0;i<=13;i++){
      const t=i/13,r=.0305+row*.0045;
      const x=CX+S*r*(2*t-1),y=BY+S*(-.072+row*.036+.021*t+.006*Math.sin(Math.PI*t));
      if(last)strand(last.x,last.y,x,y,Math.max(.8,.002*S),bronze,.94*opacity);
      if(i%3===1)lightAt({x,y},Math.max(1.1,S*.00285),row*4+i*.33,opacity);
      last={x,y};
    }
  }
  const slide=.006*Math.sin(angle-.38);
  // Frame the base with low boughs and berries.
  for(const sign of [-1,1]){
    for(let i=0;i<3;i++){
      const u=sign*(.021+.008*i);
      painter.stamp(footSprigs[i],CX+S*u,BY,.051*S,.022*S,
        (sign===1?0:Math.PI)-sign*(.16+.31*i),opacity,.88);
    }
    for(let i=0;i<3;i++){
      const w=.010*S;
      painter.stamp(baubles[0],CX+S*sign*(.020+i*.007),BY+(.001-(i%2)*.006)*S,w,w,0,opacity);
    }
  }
  for(let i=0;i<friends.length;i++){
    const tile=friends[i],side=i?1:-1;
    const h=S*(i?.168:.173),w=h*tile.w/tile.h;
    const x=CX+S*(side*.178+slide),floor=BY+S*(.031+side*.003*Math.sin(angle));
    const y=floor-h*.5;
    painter.stamp(softBlack,x,floor-.011*S,w*1.48,h*.29,0,opacity*.98);
    painter.stamp(honey,x,y,w*1.19,h*1.24,0,opacity*.22);
    painter.stamp(tile,x,y,w,h,0,opacity);
    const glintX=x+w*(i?-.23:.234),glintY=y+h*(i?.36:-.064);
    lightAt({x:glintX,y:glintY},Math.max(1.3,S*(i?.003:.0044)),1.41+i*1.26,opacity);
    const id=i?3:0;
    if(hoveredGift===id)painter.stamp(flare,glintX,glintY,h*.52,undefined,.22,opacity);
    if(opacity>.7){
      const hit=floorHits[i];
      hit.id=id;hit.x=x;hit.y=y;hit.size=h*1.14;
      giftHits.push(hit);
    }
  }
}
function growTree(solid){
  if(!solid)return;
  const foot=solid*reveal(0);
  painter.stamp(softBlack,CX,BY+S*.013,S*.90,S*.12,0,foot*.75);
  painter.stamp(warm,CX,BY+.005*S,S*.48,S*.094,0,foot*.24);
  painter.stamp(softBlack,CX,BY+S*.008,S*.29,S*.046,0,foot*.94);
  painter.stamp(bank,CX,BY+S*.009,S*.74,S*.083,0,foot*.96);
  painter.stamp(softBlack,CX,BY+.009*S,S*.24,S*.043,0,foot*.94);
  painter.stamp(trunk,CX,BY-S*.083,S*.138,S*.208,0,foot);
  if(solid===1&&opening===1&&painter.foliage){
    painter.foliage();return;
  }
  renderSprays(solid,painter);
}
// Tính các điểm pha lê một lần trên luồng phụ. Bộ đệm được chuyển quyền sở hữu,
// nên không có thêm một bản sao của toàn bộ 35.667 điểm trên luồng giao diện.
function prepareCrystalPoints(ready){
  let worker, url, done=false, timer;
  function finish(points){
    if(done)return;
    done=true;
    clearTimeout(timer);
    worker?.terminate();
    if(url)URL.revokeObjectURL(url);
    ready(points||crystalPositions());
  }
  try{
    if(typeof Worker!=='function'){finish();return}
    const source=[
      "'use strict';const TAU=2*Math.PI,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));",
      crystalPositions.toString(),
      'const data=crystalPositions();self.postMessage(data,[data.buffer]);'
    ];
    url=URL.createObjectURL(new Blob(source,{type:'text/javascript'}));
    worker=new Worker(url);
    worker.onmessage=e=>finish(e.data);
    worker.onerror=e=>{e.preventDefault();finish()};
    worker.onmessageerror=()=>finish();
    // Chỉ chuyển về chế độ dự phòng nếu tác vụ bị treo. Máy bận vẫn có thể
    // tiếp tục dựng cành và đèn trong lúc chờ dữ liệu lấp lánh.
    timer=setTimeout(()=>finish(),30000);
  }catch{finish()}
}

function crystalPositions(){
  const lerp=(a,b,t)=>a+(b-a)*t;
  function randomGenerator(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
  const rand=randomGenerator(75903);const range=(a,b)=>lerp(a,b,rand());
  const polar=(r,a,y,v=0)=>[Math.cos(a)*r-Math.sin(a)*v,y,Math.sin(a)*r+Math.cos(a)*v];
  const mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
  function makeRose(){
    for(let level=0;level<20;level++){
      const t=(level+1)/21,branches=5+Math.floor(t*12),turn=range(0,TAU);
      for(let j=0;j<branches;j++){
        const angle=turn+TAU*j/branches+range(-.1,.1);
        const length=.355*Math.pow(t,.86)*range(.85,1.06);
        const lift=range(.013,.051)*(.32+.68*t);
        const levelY=t+range(-.017,.018)*(.30+.70*t);
        const slope=length*range(.08,.25);
        const branch=(s,side=0,up=0)=>polar(length*(.04+.96*s),angle+.10*Math.sin(s*3+j),levelY-slope*.60+s*slope+.012*Math.sin(s*3)-lift*s*s+up,side);
        const root=branch(0),tip=branch(1);line(root,branch(.55),.35,.66);line(branch(.55),tip,.8,.66);
        for(let f=0;f<18;f++){
          const s=.12+.85*f/18,sign=f%2?1:-1;
          const width=length*(.06+.18*Math.sin(Math.PI*s))*range(.7,1.28);
          const a=branch(s),b=branch(s+range(.07,.17),sign*width,-width*.33);
          line(a,b,range(.2,.82),.48);
          for(let k=0;k<10;k++){
            const u=k/10;const start=mix(a,b,u);
            const needle=length*range(.042,.22)*(1-u*.62);
            const end=[start[0]+needle*Math.cos(angle+sign*range(.4,1.4)),start[1]-needle*range(.16,.90),start[2]+needle*Math.sin(angle+sign*.9)];
            const tint=range(.12,.84);line(start,end,tint,range(.23,.83));
            for(let n=0;n<2;n++){
              const p=mix(start,end,rand());p[0]+=range(-.003,.003);p[1]+=range(-.003,.003);
              dustAt(p,tint+range(-.1,.14),range(.68,2.2));
            }
          }
        }
        if(rand()<.67){const p=branch(range(.52,1));lamp(p,range(.79,1),range(20,45));}
        if(rand()<.30){const p=branch(range(.48,.95));lamp(p,1,range(25,54));}
      }
    }
    // Lớp bụi mịn bên trong nối các tầng lá, kể cả phần chồi trên cùng.
    for(let i=0;i<11500;i++){
      const y=Math.pow(rand(),1.32)*.99,angle=rand()*TAU;
      const radius=(.002+.29*Math.pow(y,.91))*Math.sqrt(rand());
      dustAt(polar(radius,angle,y),range(.03,.48),range(.52,1.3));
    }
    // Bụi pha lê dưới tầng cành cuối.
    for(let i=0;i<2400;i++){
      const t=rand(),r=.34*Math.sqrt(rand())*(.7+.3*t);
      dustAt(polar(r,range(0,TAU),.91+t*.10),range(.15,.9),range(.55,1.9));
    }
  }

  function makeViolet(){
    // Mỗi cành là một dải bụi xoắn nhẹ và thu hẹp ở đầu.
    for(let level=0;level<18;level++){
      const t=.05+.835*level/17,branchCount=5+Math.floor(8*t),turn=range(0,TAU);
      for(let j=0;j<branchCount;j++){
        const angle=turn+j*TAU/branchCount+range(-.21,.21),bend=range(-.84,.84);
        const length=.425*Math.pow(t,.83)*range(.82,1.09);
        const sag=range(.022,.049)*(.38+.7*t);
        const origin=t+range(-.015,.016)*(.27+t*.8),slope=length*range(.04,.19);
        function veil(s,v){
          const a=angle+bend*s+.33*Math.sin(3.6*s+j)*s;
          const width=length*(.17+.08*Math.sin(angle))*Math.pow(Math.max(0,Math.sin(s*Math.PI)),.74);
          const ripple=Math.sin(7*s+v*4+j)*.008*t;
          return polar(.012+length*s,a,origin+sag*Math.sin(s*3.65)+slope*(s-.55)+v*width*.29+ripple,v*width);
        }
        for(let i=0;i<175;i++){
          const s=Math.pow(rand(),.77),v=range(-1,1),p=veil(s,v);
          p[1]+=range(-.004,.004);const edge=Math.abs(v);
          dustAt(p,range(.1,.88)+edge*.10,range(.6,1.85));
        }
        for(const side of [-1,-.33,.4,1]){
          let previous=veil(0,side);
          for(let seg=1;seg<=24;seg++){
            const p=veil(seg/24,side);
            if(rand()>.16)line(previous,p,range(.29,.92),range(.18,.58));
            dustAt(p,range(.5,1),range(.6,1.7));previous=p;
          }
        }
        if(rand()<.46)lamp(veil(range(.55,1),range(-.9,.9)),range(.70,.98),range(13,30));
      }
    }
    for(let i=0;i<900;i++){
      const y=range(.48,.985),r=.008+.015*y+.004*Math.sin(y*13);
      dustAt(polar(r*Math.sqrt(rand()),rand()*TAU,y),range(2.05,2.55),range(.6,1.8));
    }
    for(let i=0;i<4200;i++){
      const y=rand()*.88,radius=(.002+.16*y)*Math.sqrt(rand());
      dustAt(polar(radius,rand()*TAU,y),range(.08,.5),range(.56,1.13));
    }
    // Dây trang trí vàng hồng và những quả châu dạng lưới.
    for(let i=0;i<1850;i++){
      const s=i/1849,a=s*TAU*4.2+.24;
      dustAt(polar(.348*Math.pow(s,.88)+.008,a,s*.86+.052+.009*Math.sin(a*3)),range(2.2,2.9),range(.72,2.0));
    }
    for(let i=0;i<23;i++){
      const t=range(.2,.91),O=polar(.35*t,range(0,TAU),t),r=range(.007,.017);
      for(let j=0;j<110;j++){
        const a=j/110*TAU*2,b=a*2.5;
        const p=[O[0]+r*Math.cos(a)*Math.cos(b),O[1]+r*Math.sin(b),O[2]+r*Math.sin(a)*Math.cos(b)];
        dustAt(p,i%3?range(.4,.95):range(2.4,2.8),1.15);
      }
      lamp([O[0]-.004,O[1]-.005,O[2]],.92,range(9,17));
    }
  }

  // Mỗi hạt lưu hai vị trí đích cùng vùng độ cao và góc phương vị trên cây.
  const slices=24,sectors=28;
  let buckets,sourceSparks,pointCounter=0,skip=2;
  function region(p){const ring=clamp(Math.floor(p[1]*slices),0,slices-1);const sector=Math.floor((Math.atan2(p[2],p[0])+Math.PI)/TAU*sectors)%sectors;return ring*sectors+sector;}
  function dustAt(p,tint,size){
    if(++pointCounter%skip)return;
    buckets[region(p)].push([p[0],p[1],p[2],Math.min(tint,1),size]);
  }
  function line(){} // Sườn và lá chi tiết được vẽ bằng lớp cành bên dưới.
  function lamp(p,tint,size){sourceSparks.push([p[0],p[1],p[2],tint,size]);}
  function collect(make,stride){
    buckets=Array.from({length:slices*sectors},()=>[]);sourceSparks=[];skip=stride;pointCounter=0;make();
    return {bins:buckets,lamps:sourceSparks};
  }
  function buildMorphedCloud(){
    const rose=collect(makeRose,3),violet=collect(makeViolet,2);
    let count=rose.lamps.length;
    for(let i=0;i<rose.bins.length;i++)count+=Math.max(rose.bins[i].length,violet.bins[i].length);
    const data=new Float32Array(count*11);
    let cursor=0;
    function nearest(bins,i){if(bins[i].length)return bins[i];for(let d=1;d<bins.length;d++){if(bins[i-d]?.length)return bins[i-d];if(bins[i+d]?.length)return bins[i+d];}}
    function append(a,b,kind){
      data[cursor++]=a[0];data[cursor++]=a[1];data[cursor++]=a[2];
      data[cursor++]=b[0];data[cursor++]=b[1];data[cursor++]=b[2];
      data[cursor++]=a[3];data[cursor++]=b[3];data[cursor++]=(a[4]+b[4])*.5;
      data[cursor++]=rand();data[cursor++]=kind;
    }
    for(let i=0;i<rose.bins.length;i++){
      const pairCount=Math.max(rose.bins[i].length,violet.bins[i].length);
      if(!pairCount)continue;
      const a=nearest(rose.bins,i),b=nearest(violet.bins,i);
      for(let j=0;j<pairCount;j++)append(a[j%a.length],b[j%b.length],0);
    }
    const a=rose.lamps.sort((p,q)=>p[1]-q[1]),b=violet.lamps.sort((p,q)=>p[1]-q[1]);
    for(let i=0;i<a.length;i++)append(a[i],b[Math.floor(i*b.length/a.length)],1);
    return data;
  }
  return buildMorphedCloud();
}

// The supplied tree's paired particle positions travel with the 3D branches.
// Render them in a separate point pass without moving the photo or gift layers.
function glintPipeline(gl,points){
  const sources=[`#version 300 es
  precision highp float;
  layout(location=0) in vec3 rose;
  layout(location=1) in vec3 violet;
  layout(location=2) in vec2 shades;
  layout(location=3) in vec3 look;
  uniform vec4 frame,view,style,clock;
  out vec3 tint;
  out float light,bulb;
  void main(){
    float seed=look.y;
    float theme=style.x;
    vec3 p=mix(rose,violet,theme);
    float depth=p.z*view.x-p.x*view.y;
    float scale=1./(1.-.30*depth);
    vec2 pos=frame.zw+vec2(p.x*view.x+p.z*view.y,p.y-.5+depth*view.w)*view.z*scale;
    gl_Position=vec4(pos/frame.xy*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    float green=style.w;
    float purple=max(0.,theme-.24*green);
    float roseWeight=max(0.,1.-purple-green);
    vec3 dark=vec3(.69,.28,.41)*roseWeight+vec3(.38,.32,.63)*purple+vec3(.015,.30,.15)*green;
    vec3 pale=vec3(1.,.84,.85)*roseWeight+vec3(.91,.82,1.)*purple+vec3(.46,1.,.72)*green;
    tint=mix(dark,pale,mix(shades.x,shades.y,theme));
    if(seed>.91)tint=mix(tint,vec3(1.,.79,.50),.75);
    float twinkle=.77+.23*sin(clock.x*(1.2+seed*1.9)+seed*75.398);
    float amount=(.45+.35*depth)*twinkle;
    float size=look.x;
    bulb=look.z;
    if(bulb>.5){
      tint=mix(pale,vec3(1.,.84,.58),seed*.82);
      amount=(.60+.34*sin(clock.x*.8+seed*4.+p.y*5.))*.81;
      size*=1.32;
    }
    light=amount*style.y*smoothstep(9.26,10.54,clock.y+(-.973+.865*p.y)*.46);
    gl_PointSize=clamp(max(.85,size*view.z/630.*scale)*style.z,1.,94.);
  }`,`#version 300 es
  precision mediump float;
  in vec3 tint;
  in float light,bulb;
  out vec4 color;
  void main(){
    vec2 p=2.*gl_PointCoord-1.;
    float rr=dot(p,p);
    if(rr>1.)discard;
    float intensity=exp(-rr*2.8)*.68;
    if(bulb>.5)intensity=.24*exp(-rr*8.)+.91*exp(-rr*63.)
       +.22*(exp(-47.*abs(p.x)-5.*abs(p.y))+exp(-47.*abs(p.y)-5.*abs(p.x)));
    float a=min(1.,intensity*light);
    color=vec4(tint*a,a);
  }`];
  const program=linkProgram(gl,...sources);
  const vao=gl.createVertexArray(),buffer=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
  for(const [index,size,start] of [[0,3,0],[1,3,3],[2,2,6],[3,3,8]]){
    gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,size,gl.FLOAT,false,44,start*4);
  }
  gl.bindVertexArray(null);
  const [frame,view,style,clock]=['frame','view','style','clock'].map(k=>gl.getUniformLocation(program,k));
  return v=>{
    gl.useProgram(program);gl.bindVertexArray(vao);
    gl.uniform4f(frame,W,H,CX,v.cy);
    gl.uniform4f(view,cYaw,sYaw,v.scale,v.tilt);
    gl.uniform4f(style,v.theme,v.alpha,dpr,v.green);
    gl.uniform4f(clock,lampTime,opening*FILM,0,0);
    gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS,0,points.length/11);
    gl.bindVertexArray(null);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  };
}
// A sampled version of the same points for devices without WebGL 2.
function glintSoftware(ctx,points,v){
  const t=v.theme,step=11*(mobile?13:10);
  ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalCompositeOperation='lighter';
  const [rose,purple,pine]=colorWheel.weights;
  const r=Math.round(255*rose+202*purple+83*pine);
  const g=Math.round(197*rose+188*purple+252*pine);
  const b=Math.round(215*rose+246*purple+166*pine);
  ctx.fillStyle='rgb('+r+','+g+','+b+')';
  ctx.globalAlpha=.47*v.alpha*reveal(-.5);
  for(let i=0;i<points.length;i+=step){
    const x=mix(points[i],points[i+3],t),z=mix(points[i+2],points[i+5],t);
    const y=mix(points[i+1],points[i+4],t),depth=z*cYaw-x*sYaw;
    const k=v.scale/(1-.30*depth);
    const size=Math.max(.62,Math.min(1.7,points[i+8]*k/640));
    ctx.fillRect(CX+(x*cYaw+z*sYaw)*k,v.cy+(y-.5+depth*v.tilt)*k,size,size);
  }
  ctx.restore();
}

// Pha Lê & Cực Quang. The local generator starts at the sample's planting state,
// independent of the background, the wish sequence and each shuffle of the album.

// ─── Cây pha lê, quà treo và đồ trang trí ───
const crystalTree=(()=>{
  let state=2066872233;
  const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
  const range=(a,b)=>mix(a,b,rand());
  const polar=(r,a,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
  const sprigs=[],ornaments=[],garland=[],swags=[];
  function plant(){
    for(let j=0;j<24;j++){
      const y=.025+.915*j/23,n=5+Math.floor(y*13),start=range(0,TAU);
      for(let i=0;i<n;i++){
        const a=start+i*TAU/n+range(-.12,.12),v=y+range(-.018,.018)*(.42+.58*y);
        const length=(.014+.355*Math.pow(y,.84))*range(.87,1.06);
        sprigs.push({type:'sprig',a,y:v,len:length,cell:Math.floor(rand()*6),sweep:range(-.3,.3),drop:range(.014,.079)*(.28+.72*y),seed:rand()});
      }
    }
    for(let j=0;j<9;j++){
      const t=.16+j*.092,count=3+Math.floor(t*8);const phase=j*2.39996;
      for(let i=0;i<count;i++){
        const a=phase+i*TAU/count+range(-.15,.15),y=t+range(-.024,.024);
        const u=rand(),size=range(.045,.080)*(.61+.46*t);
        const kind=u<.69?'ball':u<.85?'gem':'snow';
        ornaments.push({type:'ornament',kind,a,y,radius:(.016+.374*Math.pow(y,.85))*range(.86,1.04),size,c:Math.floor(rand()*3),seed:rand()});
      }
    }
    for(const [j,y] of [.38,.63,.82].entries()){
      const n=64;
      for(let k=0;k<n;k++){
        const chainPoint=t=>{
          const a=t*TAU+.65+j*.72,sag=.032*Math.sin(t*TAU*3.5)**2;
          return polar(.018+.358*y**.84,a,y+sag);
        };
        swags.push({type:'bead',p:chainPoint(k/n),q:chainPoint((k+1)/n),large:k%5===0,j});
      }
    }
    // Split the silk into short sections so the back disappears behind the branches.
    for(let i=0;i<156;i++)garland.push({type:'ribbon',u:i/156,v:(i+1)/156});
  }
  plant();
  // Match each existing wish to a different sprig, close to its original height and azimuth.
  const taken=new Set();
  for(const gift of gifts){
    const goal=(gift.anchor.y+.973)/.865;
    let cost=Infinity,chosen;
    for(const o of sprigs){
      if(taken.has(o))continue;
      const dy=o.y+.70*o.drop-goal;
      const diff=1-Math.cos(o.a+o.sweep*.20-gift.bearing);
      const score=dy*dy+diff*(.014+.039*goal);
      if(score<cost){cost=score;chosen=o}
    }
    taken.add(chosen);gift.hook=chosen;
  }
  function attachGifts(){
    const t=stats.theme;
    for(const gift of gifts){
      const o=gift.hook;
      const a=o.a+t*o.sweep+o.sweep*.20+.014*Math.sin(elapsed*.68+o.seed*5);
      const r=o.len*(1+.045*t)*.829;
      const x=r*Math.cos(a),z=r*Math.sin(a),depth=z*cYaw-x*sYaw;
      const k=.865/(1-.30*depth),y=o.y*.995+o.drop*.8;
      const p=gift.anchor;
      // Compensate for the perspective of the twig before projecting the original gift.
      p.x=x*k;p.z=z*k;
      p.y=-.973+.4325+(y-.5+stats.tilt*depth)*k-pitch*p.z;
      gift.x=p.x;gift.z=p.z;gift.y=p.y+gift.drop*.85;
      gift.exposure=smooth(.19,.62,depth/r);
    }
  }
  const queue=[...sprigs,...ornaments,...swags,...garland];
  const stats={theme:0,green:0,scale:0,cy:0,tilt:0,alpha:1};
  const cool=[3,1,4];
  const ribbon=Array.from({length:garland.length+1},()=>[0,0,0]);
  let lastTheme=-1;
  function ribbonPoint(i,t){
    const u=i/garland.length;
    const r=(.007+.371*Math.pow(u,.84))*(1+.037*t+.026*Math.sin(u*TAU*5));
    const a=u*TAU*(3.65+.37*t)+.3+.055*Math.sin(u*TAU*8);
    const v=ribbon[i];
    v[0]=r*Math.cos(a);v[1]=.043+u*.895+.019*Math.sin(a*1.45);v[2]=r*Math.sin(a);
  }
  garland.forEach((o,i)=>{o.p=ribbon[i];o.q=ribbon[i+1];o.index=i});
  for(const o of queue){o.from={};o.to={};o.depth=0}
  for(let i=1;i<garland.length;i++)garland[i].from=garland[i-1].to;
  for(let i=1;i<swags.length;i++)if(swags[i].j===swags[i-1].j)swags[i].from=swags[i-1].to;
  const byDepth=(a,b)=>a.depth-b.depth;
  const chains=[swags,garland];
  function projectTo(p,x,y,z){
    const depth=z*cYaw-x*sYaw,k=1/(1-.30*depth);
    p.x=CX+(x*cYaw+z*sYaw)*stats.scale*k;
    p.y=stats.cy+(y-.5+stats.tilt*depth)*stats.scale*k;
    p.z=depth;p.k=k;
  }
  function sortCanopy(){
    const t=stats.theme;
    if(lastTheme!==t){
      for(let i=0;i<ribbon.length;i++)ribbonPoint(i,t);
      lastTheme=t;
    }
    for(const o of sprigs){
      const len=o.len*(1+.045*t);
      const a=o.a+t*o.sweep+.014*Math.sin(elapsed*.68+o.seed*5),b=a+o.sweep*.25;
      projectTo(o.from,len*.07*Math.cos(a),o.y*.975,len*.07*Math.sin(a));
      projectTo(o.to,len*Math.cos(b),o.y+o.drop,len*Math.sin(b));
      o.depth=.65*o.to.z;
      o.height=Math.max(2.6,stats.scale*len*(.37+.18*o.seed)*1.06)*(1-.16*t+.074*stats.green);
    }
    for(const o of ornaments){
      const a=o.a+.008*Math.sin(elapsed*.94+o.seed*TAU);
      const x=o.radius*Math.cos(a),z=o.radius*Math.sin(a),y=o.y+.0035*Math.sin(elapsed*1.4+o.seed*TAU);
      projectTo(o.from,x*.98,y-.025-.010*o.seed,z*.98);
      projectTo(o.to,x,y,z);
      o.depth=o.to.z+(o.to.z>.07+.13*o.y?1:0);
    }
    for(const group of chains)for(let i=0;i<group.length;i++){
      const o=group[i];
      if(!i||o.from!==group[i-1].to)projectTo(o.from,o.p[0],o.p[1],o.p[2]);
      projectTo(o.to,o.q[0],o.q[1],o.q[2]);
      o.y=o.p[1];o.depth=(o.from.z+o.to.z)*.5;
    }
    queue.sort(byDepth);
  }
  // Green boughs sit in the same perspective as the original crystal tree.
  const festive=[crystalTiles[12],crystalTiles[13],crystalTiles[16]];
  function blend(g,i,j,x,y,w,h,a,opacity,level=1){
    const [rose,violet,pine]=colorWheel.weights;
    if(rose>.0001)g.stamp(crystalTiles[i],x,y,w,h,a,opacity*rose,level);
    if(violet>.0001)g.stamp(crystalTiles[j],x,y,w,h,a,opacity*violet*(i<6?.88:1),level);
    if(pine>.0001)g.stamp(i<6?pineTiles[i]:festive[i-12],x,y,w,h,a,opacity*pine,level);
  }
  function branch(g,o,alpha){
    const a=o.from,b=o.to,dx=b.x-a.x,dy=b.y-a.y;
    const span=Math.max(.001,Math.sqrt(dx*dx+dy*dy)),h=o.height,w=Math.max(h*.46,span*1.11);
    const x=a.x+(.455*w*dx+.03*h*dy)/span,y=a.y+(.455*w*dy-.03*h*dx)/span;
    const opacity=alpha*(.65+.32*smooth(-.22,.26,b.z));
    blend(g,o.cell,o.cell+6,x,y,w,h,Math.atan2(dy,dx),opacity);
  }
  function pendant(g,o,alpha){
    const p=o.to,a=o.from;
    const h=stats.scale*p.k*o.size*(o.kind==='gem'?1.37:1.02);
    const w=h*(o.kind==='gem'?.86:1),tilt=.055*Math.sin(elapsed*.93+o.seed*9);
    const opacity=alpha*(.69+.31*smooth(-.13,.19,p.z));
    const dx=p.x-a.x,dy=p.y-h*.36-a.y;
    g.stamp(cream,a.x+.5*dx,a.y+.5*dy,Math.sqrt(dx*dx+dy*dy)*1.3,Math.max(.7,stats.scale*.0012),Math.atan2(dy,dx),opacity*.7);
    if(o.kind==='ball'){
      blend(g,12+o.c,12+cool[o.c],p.x,p.y+.04*h,w,h,tilt,opacity);
    }else{
      const id=o.kind==='gem'?18+o.c%2:20;
      g.stamp(crystalTiles[id],p.x,p.y+.04*h,w,h,tilt,opacity);
    }
    if(o.seed>.67){
      const shine=.5+.5*Math.sin(lampTime*(.95+o.seed)+21*o.seed);
      g.stamp(flare,p.x-w*.12,p.y-h*.14,h*.86,h*.86,.11,opacity*shine**8);
    }
  }
  function strandSegment(g,o,alpha){
    const p=o.from,q=o.to,dx=q.x-p.x,dy=q.y-p.y;
    const x=(p.x+q.x)*.5,y=(p.y+q.y)*.5,len=Math.sqrt(dx*dx+dy*dy),a=Math.atan2(dy,dx);
    if(o.type==='bead'){
      const opacity=alpha*(.4+.60*smooth(-.23,.20,o.depth));
      const d=Math.max(1.36,stats.scale*(o.large?.0054:.0035));
      g.stamp(cream,x,y,len*1.34,Math.max(.72,stats.scale*.00115),a,.74*opacity);
      g.stamp(o.large?white:cream,p.x,p.y,d,d,0,opacity);return;
    }
    const face=smooth(-.23,.24,o.depth),u=(o.u+o.v)*.5;
    const ripple=.45+.55*Math.abs(Math.cos(u*TAU*6.1+.6*stats.theme));
    const h=Math.max(1.8,stats.scale*(.008+.010*u)*ripple*(.65+.35*face));
    const opacity=alpha*(.60+.40*face);
    const shade=Math.round(2.5+2.5*Math.sin(u*TAU*6.4+.38*elapsed));
    g.stamp(silk[shade],x,y,len+Math.min(h*.43,1.1),h,a,opacity);
    if(!(o.index%2)){
      const d=Math.max(1.28,stats.scale*.0038);
      g.stamp(cream,p.x+h*.5*Math.sin(a),p.y-h*.5*Math.cos(a),d,d,0,opacity);
    }
  }
  function draw(solid,g){
    if(solid<=.001)return;
    sortCanopy();
    // Fill the narrow seam between the roots of opposing boughs. Keep the outer tips intact.
    for(let i=0;i<26;i++){
      const u=(i+.3)/26,x=.004*u*Math.cos(angle+i*2.4),y=-.953+.784*u;
      const w=.069+.089*u,h=.021+.161*u;
      const turn=.21*Math.sin(angle+2.4*i);
      blend(g,i%6,6+i%6,CX+S*x,BY+S*y,w*S,h*S,-Math.PI*.5+turn,solid*reveal(y)*.88,.87);
    }
    // Join the uppermost branches to Aurora's original gold star.
    for(let i=-1;i<=1;i++){
      const a=i*.52;
      blend(g,2+i,8+i,CX+S*.011*i,BY-S*.953,.068*S,.028*S,-Math.PI*.5+a,solid*reveal(-.96));
    }
    for(const o of queue){
      const opacity=solid*reveal(-.973+.865*o.y);
      if(opacity<=.002)continue;
      if(o.type==='sprig')branch(g,o,opacity);
      else if(o.type==='ornament')pendant(g,o,opacity);
      else strandSegment(g,o,opacity);
    }
  }
  let positions=null;
  prepareCrystalPoints(buffer=>{
    positions=buffer;
    artRevision++;
    // Chuẩn bị chương trình đổ bóng trong lúc rảnh, trước khi cây xuất hiện.
    if(window.requestIdleCallback)window.requestIdleCallback(prepareShimmer,{timeout:3200});
  });
  let backend,paint;
  function prepare(){
    // Position, foliage, glitter and hanging gifts all share this view.
    stats.green=colorWheel.weights[2];
    stats.theme=colorWheel.weights[1]+.24*stats.green;
    stats.scale=S*.865;
    stats.cy=BY-.973*S+.5*stats.scale;
    stats.tilt=.105+.66*(pitch-.132);
    if(spread<1)attachGifts();
  }
  function prepareShimmer(){
    if(!positions||backend===painter)return;
    backend=painter;
    try{paint=painter.shimmer(positions)}
    catch(error){console.warn('Không tạo được lớp sáng pha lê',error);paint=null}
  }
  function sparkle(solid){
    if(solid<=.001||!positions)return;
    stats.alpha=solid;
    prepareShimmer();
    if(paint)paint(stats);
  }
  return {prepare,draw,sparkle};
})();
function renderSprays(solid,brush){crystalTree.draw(solid,brush)}
function lightAt(p,sz,phase,amount,accent=false){
  const pulse=blink.checked ? .5+.5*Math.cos(lampTime*(2.34+.64*Math.sin(phase))+phase*4):.81;
  const bright=blink.checked ? pulse**3 : .38;
  const colors=lightSets[lightIndex].colors;
  const hue=accent&&lightIndex===0?pearl:colors[Math.floor(phase*13)%colors.length];
  const sceneHue=hue===jade&&lightIndex===0?pearl:hue;
  const pulseSize=sz*(1+.17*flareTime)*(lightIndex===0?12.8:15.2)*(.81+bright*.55)*(1-.45*spread);
  const light=amount*(blink.checked?.21+.79*smooth(.045,.89,pulse):.95);
  const colorMix=smooth(.03,.44,spread)*(lightIndex===0?.93:.69);
  if(colorMix>0){
    painter.stamp(colorWheel.frame.glow,p.x,p.y,pulseSize*.83,undefined,0,light*colorMix*.86);
    painter.stamp(colorWheel.frame.dots[3],p.x,p.y,sz*1.25,undefined,0,light*colorMix);
  }
  painter.stamp(bulbTextures.get(sceneHue),p.x,p.y,pulseSize,undefined,0,light*(1-colorMix));
  if(bright>.38&&phase<2.6)painter.stamp(flare,p.x,p.y,sz*9,sz*9,.1*phase,amount*bright*.95);
}
function illuminate(dust,solid){
  if(dust>.001)for(const bead of beads){
    const p=shifted(bead);
    const strength=dust*(.75+.28*p.z)*reveal(bead.y-.078);
    const sz=Math.max(.98,bead.size*S);
    if(bead.beacon)lightAt(p,sz*1.28,bead.phase,strength);
    else painter.stamp(colorWheel.frame.dots[bead.row%6],p.x,p.y,sz*1.28,undefined,0,strength*(blink.checked?.68+.31*Math.sin(bead.phase+lampTime*2.6):.87));
  }
  for(const o of lamps){
    const p=shifted(o),a=mix(smooth(-.044,.018,p.z),.75+.28*p.z,dust)*reveal(o.y-.064);
    if(a>.005)lightAt(p,Math.max(1.72,S*o.size*1.21),o.phase,a*mix(.54,1,dust),o.accent);
  }
}
function showStar(solid){
  const y=BY-S*1.009,k=1+.048*Math.sin(elapsed*2.2);
  painter.stamp(honey,CX,y,S*.396*k,undefined,0,solid*.54);
  painter.stamp(warm,CX,y,S*.203*k,undefined,0,solid*.96);
  starCrown(y,solid);
  painter.stamp(star,CX,y,.128*S,undefined,.032*Math.sin(angle*3),solid);
  painter.stamp(flare,CX,y,S*.217*k,S*.249*k,elapsed*.08,solid*.77);
  painter.stamp(white,CX,y,.010*S,undefined,0,solid);
}
function scatter(dust){
  if(!dust)return;
  const {dots,glow:tint}=colorWheel.frame;
  painter.stamp(softBlack,CX,orbY,orbRadius*2.44,undefined,0,.84*dust);
  painter.stamp(tint,CX,orbY,orbRadius*2.38,undefined,0,.23*dust);
  if(painter.scatter?.(dust))return;
  for(const o of treeDust){
    if(particleDetail<.01&&o.tone===1)continue;
    const p=shifted(o);
    const wave=.5+.5*Math.cos(elapsed*1.27+o.phase*3);
    const size=Math.max(1,S*o.size)*(1+.53*p.z)*(.89+.51*wave);
    const edge=spread*smooth(.764,.975,((p.x-CX)**2+(p.y-orbY)**2)/(orbRadius*orbRadius));
    const a=dust*(o.tone===1?particleDetail:1)*(.58+.42*wave)*(.95+.24*p.z+.38*edge);
    const tile=o.kind==='star'&&o.tone===3?white:dots[o.tone];
    if(o.tone===2||o.tone===0)painter.stamp(tint,p.x,p.y,size*6.6,undefined,0,a*.56);
    if(edge>.1&&o.tone%2===0)painter.stamp(tint,p.x,p.y,size*7.3,undefined,0,a*.59*edge);
    painter.stamp(tile,p.x,p.y,size*(1+.43*edge),undefined,0,a);
  }
}

function drawDecorations(front,dust,solid){
  const clusters=dust?painter.startFlecks?.():null;
  const base=clamp(orbRadius*.0051,.93,2.5);
  for(const o of activeDecorations){
    const p=o.p;
    if((p.z>=0)!==front){if(!front)break;continue}
    const gift=o.gift;
    const visible=gift?mix(o.exposure??0,1,dust):0;
    if(visible<.004&&!dust)continue;
    const swing=spread===1?0:(.076*Math.sin(o.phase+elapsed*.91)+.034*Math.sin(elapsed*.48+o.phase*3)+coasting*.017)*(1-spread);
    const depth=1+clamp(p.z,-.4,.4)*.28;
    const selected=gift&&hoveredGift===o.id;
    const k=mix(o.size*S*depth*(gift?.89:1),orbRadius*(gift?.087:.047)*depth,spread)*(selected?1.18:1);
    const x=p.x+(gift?Math.sin(swing)*o.drop*.85*S:0),y=p.y;
    const hitSize=mix(Math.max(17,k*1.26),Math.max(17,k*1.24),spread);
    if(gift&&visible>.32&&(front||spread>.25)&&reveal(o.y)>.35){
      const hit=o.hit;
      hit.id=o.id;hit.x=x;hit.y=y;hit.size=hitSize;
      hit.sin=Math.sin(swing);hit.cos=Math.cos(swing);
      giftHits.push(hit);
      if(selected){
        painter.stamp(warm,x,y,k*2.5,undefined,0,.84);
        painter.stamp(flare,x+k*.38,y-k*.4,k*.75,undefined,.22,.99);
      }
    }
    if(gift&&solid>.002){
      const alpha=solid*visible*reveal(o.y);
      {
        const anchor=project(o.anchor.x,o.anchor.y,o.anchor.z,giftAnchor);
        const sx=mix(anchor.x,x,spread),sy=mix(anchor.y,y-k*.37,spread);
        strand(sx,sy,x-k*.25*Math.sin(swing),y-k*.24,Math.max(1.1,.0024*S),cream,alpha);
        painter.stamp(cream,sx,sy,Math.max(2,.004*S),undefined,0,alpha);
      }
      painter.stamp(softBlack,x+1,y+.14*k,k*1.6,k*1.5,0,.78*alpha);
      painter.stamp(boxes[o.color],x,y,k,k,swing,alpha);
      const specular=Math.max(0,Math.sin(o.phase*4.7+elapsed*1.4))**9;
      if(specular>.12)painter.stamp(flare,x-k*.19,y-k*.235,k*.67,undefined,.36,specular*alpha);
    }
    if(!dust)continue;
    if(gift){
      if(photos.length&&o.id%3===0){
        const width=k*(1.29+.48*p.z);
        painter.stamp(boxes[o.color],x,y,width,width,.15*Math.sin(elapsed+o.phase),dust*(.84+.15*p.z));
        continue;
      }
      painter.stamp(honey,x,y,k*1.98,undefined,0,.65*dust);
      painter.stamp(cream,x,y,Math.max(3,k*.15),undefined,0,dust);
      painter.stamp(flare,x,y,Math.max(16,k*1.02),undefined,o.phase+elapsed*.19,dust);
    }
    const travel=mix(k*.32,Math.min(k*.8,orbRadius*(gift?.051:.035)),spread);
    if(clusters){
      const k=o.clusterOffset;
      clusters[k]=x;clusters[k+1]=y;clusters[k+2]=travel;clusters[k+3]=p.z;
      continue;
    }
    for(const f of o.pieces){
      const wave=Math.sin(elapsed+f.phase);
      const fx=x+(f.dx+wave*.19)*travel;
      const fy=y+(f.dy+Math.cos(elapsed*.84+f.phase)*.2)*travel;
      const size=base*f.size*(1+.29*p.z);
      // Gold centers remain easy to spot for opening a letter.
      const mote=colorWheel.frame.dots[(o.color+Math.floor(f.phase))%6];
      painter.stamp(mote,fx,fy,size,undefined,0,dust*(.72+.21*p.z+.18*wave));
    }
  }
  if(clusters)painter.finishFlecks(dust);
}
// Theo dõi nhịp thực của màn hình. Tách riêng thời gian mô phỏng và tải đồ họa
// để một lần chuyển tab hoặc giải mã ảnh không làm giảm chất lượng cả cảnh.
let quality=1,frameCost=16.7,qualityBudget=0,slowFrames=0;
let frameBudget=1000/60,quickFrames=0,fastestSum=0;
function sampleCadence(ms){
  if(ms>=5.8&&ms<12.65){
    fastestSum+=ms;
    if(++quickFrames===10){
      frameBudget=clamp(fastestSum/10,1000/144,1000/80);
      quickFrames=0;fastestSum=0;
    }
  }
}
function resize(){
  const bounds=world.getBoundingClientRect();
  if(!bounds.width||!bounds.height)return;
  W=bounds.width;H=bounds.height;mobile=W<=760;
  dpr=Math.min(window.devicePixelRatio||1,2,Math.sqrt(3600000/(W*H)))*quality;
  const w=Math.round(W*dpr),h=Math.round(H*dpr);
  if(scene.width!==w)scene.width=w;
  if(scene.height!==h)scene.height=h;
}
new ResizeObserver(resize).observe(world);
resize();
function measureFrame(ms){
  if(ms<=0||ms>175||reduced.matches||elapsed<=.36)return;
  sampleCadence(ms);
  frameCost=mix(frameCost,ms,1-Math.exp(-Math.min(ms,40)/220));
  qualityBudget+=ms*.001;
  if(!painter.foliage&&quality<=.725&&frameCost>53){
    slowFrames+=ms;
    if(slowFrames>950){
      painter=useCanvas();
      quality=.9;qualityBudget=slowFrames=0;frameCost=23;
      resize();
    }
  }else slowFrames=0;
  if(qualityBudget<2.25)return;
  qualityBudget=0;
  const floor=painter.foliage?.88:.72;
  const step=frameCost>frameBudget*1.48?-.105:frameCost<frameBudget*1.10?.055:0;
  const next=clamp(quality+step,floor,1);
  if(Math.abs(next-quality)>.01){quality=next;resize()}
}

// ─── Bố cục và vòng lặp hoạt hình ───
function frameLayout(){
  const free=mobile?Math.min(W*1.119,(H-329)*.899):Math.min(H*.689,W*.575,1190);
  const centered=Math.min(H*.826,W*1.12);
  S=mix(free,centered,focusMix);
  CX=W*mix(mobile?.5:.736,.5,focusMix);
  BY=mix(mobile?(H-176+174+free*1.03)*.5:(H+free*1.016)*.5,H*.5+centered*.483,focusMix);
  if(opening<1)CX=mix(W*.5,CX,smooth(8.43,11.12,opening*FILM));
  orbY=H*.5;
  const freeRadius=mobile?Math.min(W*.5,H*.5-166):Math.min(W*.255,H*.5-clamp(.127*H,78,140),590);
  const space=mix(freeRadius,Math.min(W,H)*.5,focusMix);
  orbRadius=Math.max(42,space-Math.max(13,space*.08));
}
function updateScene(dt){
  readPinch();
  if(!reduced.matches)elapsed+=dt;
  if(blink.checked)lampTime+=dt*blinkRate;
  opening=reduced.matches?1:Math.min(1,opening+dt/FILM);
  if(opening===1)endFilm();
  flareTime=Math.max(0,flareTime-dt);
  const delta=spread-spreadTarget,rate=6.5,decay=Math.exp(-rate*dt),slope=spreadSpeed+rate*delta;
  spread=clamp(spreadTarget+(delta+slope*dt)*decay);spreadSpeed=(spreadSpeed-rate*slope*dt)*decay;
  if(reduced.matches||(Math.abs(spread-spreadTarget)<.001&&Math.abs(spreadSpeed)<.012)){
    spread=spreadTarget;spreadSpeed=0;
  }
  const targetFocus=world.classList.contains('immersive')?1:0;
  focusMix=mix(focusMix,targetFocus,reduced.matches?1:1-Math.exp(-dt*6.3));
  particleDetail=mix(particleDetail,1-smooth(34,65,frameCost),1-Math.exp(-dt*5));
  frameLayout();
  moveTree(dt);
  flySleigh(dt);
}
function drawTreeOrGlobe(){
  const solid=1-smooth(.025,.47,spread),dust=smooth(.025,.39,spread);
  crystalTree.prepare();
  activeDecorations=dust?decorations:hanging;
  for(const o of activeDecorations)o.p=shifted(o);
  activeDecorations.sort(compareDecoration);
  drawDecorations(false,dust,solid);
  growTree(solid);
  crystalTree.sparkle(solid);
  scatter(dust);
  illuminate(dust,solid);
  drawDecorations(true,dust,solid);
  atTheFoot(solid);
  if(photos.length&&dust>.005)albumLights(dust);
  const starAlpha=solid*smooth(9.7,10.92,opening*FILM);
  if(starAlpha>.001){
    showStar(starAlpha);
    const glint=smooth(.88,.951,opening)*(1-smooth(.951,1,opening));
    if(glint>0)painter.stamp(flare,CX,BY-S*1.009,S*.65,S*.54,.56,glint);
  }
}
function renderScene(dt){
  painter.begin();giftHits.length=0;
  if(opening<1){
    try{openingDust()}catch(err){
      if(!painter.foliage){painter=useCanvas();painter.begin();openingDust()}
      else {console.warn('Bỏ qua phần mở đầu',err);finishOpening()}
    }
  }
  if(opening*FILM>9.26)drawTreeOrGlobe();
  floatingLights();
  painter.finish();
  drawPhotos();
  tickReel(dt);
  tickPickup(dt);
}
function drawFrame(now){
  const ms=previous?now-previous:0;
  previous=now;
  const dt=clamp(ms*.001,0,.17);
  measureFrame(ms);
  updateScene(dt);
  renderScene(dt);
  raf=requestAnimationFrame(drawFrame);
}


// ─── Nội dung các lá thư ───
const wishes=[
  ["Điều ước nhỏ", "Ông già Noel hỏi\nTớ còn ước gì không.\nTớ viết tên cậu xuống,\nKhoanh tròn chữ bình an."],
  ["Khăn len", "Tớ đan dư một đoạn,\nĐâu phải tại mùa đông.\nChỉ là khi gió nổi,\nCậu có muốn quàng chung?"],
  ["Chậm một nhịp", "Mong đêm nay chuông đổ\nChậm hơn thường lệ thôi,\nĐể câu vừa định nói\nKịp tìm đường lên môi."],
  ["Gấu bông", "Gấu có hai tay ngắn,\nÔm sao hết mùa đông?\nNếu cậu còn hơi lạnh,\nCho tớ góp tay không?"],
  ["Tuyết đầu mùa", "Phố mình không có tuyết,\nTớ cắt giấy thay trời.\nCậu chìa tay ra nhé,\nMùa đông sắp sửa rơi."],
  ["Nửa chiếc bánh", "Bánh gừng hình trăng khuyết,\nCậu bẻ nửa cho tớ.\nLạ chưa, vừa chia đôi,\nĐêm bỗng tròn hơn trước."],
  ["Áo khoác", "Trong túi áo bên trái\nTớ giấu một vì sao.\nMong tay cậu tìm thấy\nVào ngày trời thấp nhất."],
  ["Bên hiên", "Chúc cậu về đến ngõ\nVừa khi trăng lên cao.\nBếp còn vùi khoai mật,\nHiên còn thơm hoa cau."],
  ["Hộp nhạc", "Có một bài Giáng sinh\nTớ chỉ thuộc đoạn cuối.\nCậu hát từ đầu nhé,\nĐể mình còn hát chung."],
  ["Tấm thiệp", "Tớ viết “Mừng Giáng sinh”,\nHết veo một dòng mực.\nCòn ba dòng để trống,\nCậu đọc bằng tim nhé."],
  ["Đèn cuối phố", "Chúc cậu đi thật xa,\nGặp muôn vàn ánh sáng.\nKhi về, đèn trước ngõ\nVẫn là đèn thân quen."],
  ["Màu đỏ", "Chẳng biết do khăn đỏ\nHay bởi má ai hồng,\nMà qua ô cửa kính\nXuân về ngay giữa đông."],
  ["Chừa chỗ", "Quán quen đông đến thế,\nTớ vẫn kéo ghế ra.\nMong chiều nay có người\nĐi ngang rồi ghé qua."],
  ["Hai chiếc vé", "Phim Giáng sinh chiếu muộn,\nVé tớ mua thành đôi.\nNếu ai kia thắc mắc,\nĐổ tại mùa đông thôi."],
  ["Mật khẩu", "Nhà tớ không có khóa,\nCửa gỗ hơi khó lay.\nCậu cứ cười một cái,\nCó người ra mở ngay."],
  ["Sao băng", "Thấy sao băng, tớ ước\nCậu gặp người cậu thương.\nRồi tớ đi chậm lại,\nChờ cậu ngay bên đường."],
  ["Hẹn mùa sau", "Cất giùm tớ quả châu\nVào ngăn bàn nhỏ nhất.\nNăm sau tớ sang lấy,\nNhớ đừng trả sớm nha."],
  ["Cùng đường", "Từ nhà thờ về phố\nCó lối tắt qua sân.\nMong đêm nay hai đứa\nCùng quên đường một lần."],
  ["Bản nháp", "Đêm nay tớ viết thư,\nDài bằng mùa gió lạnh.\nĐến khi gửi, chỉ còn\n“Cậu ăn gì chưa đấy?”"],
  ["Chiếc ô", "Đêm Giáng sinh mưa bụi,\nÔ nghiêng về phía cậu.\nMong cậu đừng nhìn thấy\nVai áo nào sẫm hơn."],
  ["Hạt dẻ", "Mỗi lần chia hạt dẻ,\nCậu luôn nhận phần hơn.\nMong cậu đừng học đếm\nVào những ngày trời đông."],
  ["Vô tình", "Tớ tình cờ ngang ngõ,\nTình cờ mang hoa theo.\nChỉ riêng màu cậu thích\nLà tớ lựa từ chiều."],
  ["Thêm một bến", "Xe sắp qua nhà tớ,\nChuyện cậu còn dở dang.\nBác tài ơi, cứ chạy,\nCho cháu thêm một trạm."],
  ["Khoảng cách", "Hai đầu khăn cách biệt,\nMỗi đầu một bàn tay.\nMong trời se thêm chút,\nKhăn ngắn lại đêm nay."],
  ["Ngủ ngon", "Mong cậu đêm nay ngủ\nYên như hạt dưới đồng.\nSáng ra vừa mở mắt,\nThấy mầm xanh trong lòng."],
  ["Ngày nghỉ", "Mai chuông vừa reo sáng,\nCứ kéo chăn lên thôi.\nTớ dặn ngày chủ nhật\nĐi nhón chân qua rồi."],
  ["Nhẹ tênh", "Gió hong khô tà áo,\nNắng hong thơm mái đầu.\nTớ xin làm chút nắng\nNơi lòng cậu mưa lâu."],
  ["Ngọn nến", "Nến nghiêng vì gió lùa,\nTay người khum làm cửa.\nChúc cậu qua ngày khó\nCó bàn tay che lửa."],
  ["Bờ vai", "Nếu hôm nay mỏi quá,\nCậu ngồi xuống bên này.\nChẳng cần tìm câu chuyện,\nCứ tựa vào vai đây."],
  ["Hơi thở", "Thở lên ô kính lạnh,\nVẽ nụ cười thật to.\nMong làn hơi tan hết\nMang theo cả âu lo."],
  ["Căn phòng", "Chúc cậu một căn phòng\nĐủ yên nghe lá rụng,\nĐủ ấm để mùa đông\nGõ cửa rồi đi luôn."],
  ["Trang mới", "Gấp trang buồn lại nhé,\nKẹp vào một nhành thông.\nMai vô tình mở lại,\nChỉ còn hương mùa đông."],
  ["Lưng chừng", "Leo nửa đồi, cậu nghỉ,\nMây ngồi xuống cạnh bên.\nMong cậu còn rảnh rỗi\nĐặt cho mây cái tên."],
  ["Sau mưa", "Mưa vừa thôi ngoài ngõ,\nChim đã thử một lời.\nMong lòng cậu cũng thế,\nTạnh rồi, lại hát chơi."],
  ["Gửi muộn", "Có niềm vui đến trễ,\nNhư thư lạc chuyến tàu.\nMong sáng mai thức dậy,\nThư nằm ngay bên gối."],
  ["Vá trời", "Đêm có vài chỗ rách,\nSao khâu bằng chỉ vàng.\nMong lòng cậu cũng được\nVá bằng điều dịu dàng."],
  ["Về nhà", "Chúc cậu vừa đến ngõ\nĐã nghe tiếng trong nhà,\nChưa kịp đưa tay gõ\nĐã có người chạy ra."],
  ["Bữa tối", "Mong cậu về đến cửa\nVừa lúc dọn mâm cơm.\nCó người vờ giận dỗi\nMà phần toàn món ngon."],
  ["Mùi áo", "Mong sau ngàn dặm gió\nCậu vẫn nhận ra nhà\nQua mùi nắng nằm lại\nTrên vai áo của ba."],
  ["Cuộc gọi", "Chúc cậu đêm xa xứ\nVừa kịp nhấc máy lên\nĐã nghe nguyên căn bếp\nXôn xao gọi đúng tên."],
  ["Thêm đôi đũa", "Mâm cơm thêm đôi đũa,\nCửa nhà cứ mở thôi.\nMong người xa kịp đến\nTrước khi nồi cơm sôi."],
  ["Vạch phấn", "Mong ngày về nhà cũ,\nCậu gặp lại trên tường\nMấy hàng ghi chiều cao\nBằng nét tay người thương."],
  ["Bạn cũ", "Chúc một ngày cuối tháng,\nCả nhóm lại ngồi gần.\nChuyện xưa vừa kể nửa,\nĐã cười như lần đầu."],
  ["Bức ảnh", "Mong bức hình năm tới\nCó đủ cả nhà mình.\nNgười bao mùa bấm máy\nCũng cười trong khung hình."],
  ["Đôi tất", "Chúc đôi tất đêm nay\nSáng mai đầy kẹo ngọt.\nVà đứa trẻ trong cậu\nVẫn reo lên đầu tiên."],
  ["Chuyến cuối", "Tàu đêm qua bao tỉnh,\nĐèn nối đèn thành dây.\nMong sân ga cuối chặng\nCó người đang vẫy tay."],
  ["Dư âm", "Chuông nhà thờ đã dứt,\nTiếng cười còn lan xa.\nChúc Giáng sinh năm tới\nVẫn đông vui một nhà."],
  ["Lửa nhỏ", "Mong người hay nhóm lửa\nTrong những chiều đông dài\nĐêm nay ngồi đọc sách,\nCó trà thơm kề tay."],
  ["Hạt mầm", "Có hạt nằm im lắm\nSuốt một mùa đông dài.\nChúc điều cậu vun xới\nBất ngờ xanh sáng mai."],
  ["Lần đầu", "Nốt đầu còn run rẩy,\nNốt sau đã thành lời.\nMong cậu vì yêu hát\nMà cứ hát, cậu ơi."],
  ["Chìa khóa", "Mong tay cậu một ngày\nXoay khẽ chìa trong ổ,\nMở ra căn nhà nhỏ\nTừng vẽ bên lề thơ."],
  ["Xa hơn", "Con diều nằm trong tủ\nVẫn nhớ tiếng gió reo.\nMong ngày cậu mở cửa,\nCả trời xanh ùa theo."],
  ["Đèn bàn", "Những đêm đèn còn thức,\nTrang vở biết cả rồi.\nMong ngày cầm tin tốt\nCậu cười đến quên lời."],
  ["Sân khấu", "Trước khi rèm nhung mở,\nNếu còn run đôi tay,\nNhìn hàng ghế đầu nhé,\nTớ ngồi từ chiều nay."],
  ["Nét chì", "Ngoài đường viền bút chì\nCòn nguyên trang giấy trắng.\nChúc cậu dám tô tràn\nMột màu vàng như nắng."],
  ["Lịch mới", "Chúc tờ lịch năm mới\nGiữa trăm cuộc hẹn dài\nCòn vài ô bỏ trống\nCho chuyến đi ngày mai."],
  ["Qua cầu", "Mong cậu sang bờ mới\nBước chân nhẹ như mây.\nQuay về nhìn sông cũ,\nThấy mình đã đi xa."],
  ["Cánh buồm", "Buồm chưa ra khỏi bến,\nGió đã tìm đến nơi.\nMong khi cậu sẵn sàng,\nBiển vừa lên nắng mới."],
  ["Vườn riêng", "Mai vàng chờ Tết đến,\nSen đợi hạ mới hồng.\nCậu cứ theo mùa cậu,\nHoa có vội gì không?"],
  ["Thành thật", "Giữa bao lời chúc lớn,\nTớ giữ một điều thôi.\nMong đời cậu sau này\nGiống điều cậu thầm muốn."],
  ["Cực quang", "Trời buông khăn lụa biếc,\nHai đầu ở hai nơi.\nMong bên kia cậu cũng\nVừa ngẩng lên như tớ."],
  ["Hai chòm sao", "Bảo Bình nghiêng bình nước,\nBạch Dương ghé lại gần.\nMong hai miền xa ấy\nChung bầu trời trước sân."],
  ["Trăng non", "Trăng non như chiếc võng\nMắc ngang trời tháng Chạp.\nChúc cậu đêm an giấc\nGiữa ngàn sao ru êm."],
  ["Đi chung", "Nếu mai trời đổ tuyết,\nMình đi thật chậm thôi.\nĐể khi ngoảnh đầu lại,\nDấu chân nào cũng đôi."],
  ["Chút nắng", "Tớ nhờ chiều phương Nam\nGói nắng vào phong bì.\nKhi nào trời trở lạnh,\nCậu bóc ra dùng đi."],
  ["Dây đèn", "Dây đèn dài trăm bóng,\nCậu chạm, cả cây bừng.\nCó người ngoài khung cửa\nCũng sáng theo một chút."],
  ["Bí mật", "Cậu ghé tai gần nhé,\nCây thông vừa kể rằng\nCó người treo nỗi nhớ\nTrong từng chiếc nơ vàng."],
  ["Hai chữ", "Ước gì mùa đông tới,\nCậu kể chuyện đường xa,\nChỗ ngày xưa xưng “tớ”\nBỗng đổi thành “chúng ta”."],
  ["Tàn tiệc", "Khi phố phường tắt nhạc,\nCây thông thôi nhấp nháy,\nMong còn người ở lại\nGỡ từng nút dây đèn."],
  ["Tháng sau", "Cây thông rồi sẽ cất,\nNơ đỏ rồi sẽ phai.\nMong lời “Ngủ ngon nhé”\nCòn qua tháng Giêng dài."],
  ["Giao mùa", "Đêm cuối năm thật ngắn,\nMong cậu kịp mỉm cười.\nĐể nụ cười năm cũ\nChạy sang năm mới chơi."],
  ["Mùa sau nữa", "Tớ ước gì sang năm\nMình chẳng cần hẹn trước.\nCứ đến mùa thông biếc,\nTự khắc tìm thấy nhau."]
];
const giftHits=[];
let hoveredGift=null;
function openGift(id){
  if(Number.isInteger(id)&&id>=PHOTO&&photos[id-PHOTO]){viewPhoto(id-PHOTO);return}
  if(!Number.isInteger(id)||!gifts[id])return;
  finishOpening();
  if(!$('giftDialog').open&&!$('guideDialog').open){
    const [title,text]=wishes[id];
    $('wishTitle').textContent=title;$('wishText').textContent=text;
    $('giftDialog').style.setProperty('--wrap',['#b84d54','#397f6b','#a98045','#557c98','#9c8469','#93485a'][gifts[id].color]);
    $('giftDialog').showModal();
  }
}
const treeHint=$('intro').innerHTML;
function setMode(n){
  clearPickup();
  if(n==='burst'&&!spreadTarget){
    dragYaw=yaw-.38-handYaw;spin=slowTurn=0;
  }
  spreadTarget=n==='burst'?1:0;
  resetPair();clearMini();restoreSlides=false;hoveredGift=null;restartReel();
  world.classList.toggle('inBurst',!!spreadTarget);
  $('intro').innerHTML=spreadTarget?'Chụm hai ngón để thu cây.<br>Kéo để xoay · Chạm đốm vàng để đọc thư':treeHint;
  $('tree').setAttribute('aria-pressed',String(!spreadTarget));
  $('burst').setAttribute('aria-pressed',String(!!spreadTarget));
  finishOpening();
  if(!spreadTarget){hoveredGift=null;giftHits.length=0;}
  $('announcement').textContent=spreadTarget?(photos.length?'Đã bung ảnh. Chạm vào ảnh để xem gần.':'Đã bung hạt. Chạm cụm sáng có tâm vàng để đọc lời chúc.'):'Đã tụ thành cây thông';
}
function hitGift(x,y,padding=7){
  // Use the projected box or spark cluster. The nearer gift wins when targets overlap.
  let closest=null,slop=Infinity;
  for(let n=giftHits.length-1;n>=0;n--){
    const h=giftHits[n],dx=x-h.x,dy=y-h.y;
    const u=dx*h.cos+dy*h.sin,v=-dx*h.sin+dy*h.cos;
    const dist=Math.hypot(Math.max(0,Math.abs(u)-(h.halfW??h.size*.39)),Math.max(0,Math.abs(v)-(h.halfH??h.size*.39)));
    if(dist===0)return h.id;
    if(dist<=padding&&dist<slop){closest=h.id;slop=dist;}
  }
  return closest
}

// ─── Thao tác chạm và kéo ───
const touches=new Map();
let pairDistance=null,ignoreClicksUntil=0,pairChanged=false;
function separation(){const [a,b]=touches.values();return Math.hypot(a.x-b.x,a.y-b.y)}
// Sample the two positions together. Sequential pointermove events in one frame can otherwise
// look like a pinch when both fingers are just sliding to the same side.
function readPinch(){
  if(touches.size!==2||pairDistance===null)return;
  const distance=separation();
  const limit=clamp(pairDistance*.17,16,40)+(pairChanged?12:0);
  const delta=spreadTarget?pairDistance-distance:distance-pairDistance;
  if(delta>=limit){
    setMode(spreadTarget?'tree':'burst');
    pairDistance=distance;
    pairChanged=true;
  }else if(delta<0)pairDistance=distance;
}
function localPoint(e){const b=scene.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top}}
function onStage(target){return target===world||target===$('sceneArea')}
world.addEventListener('pointerdown',e=>{
  if(e.button!==0||!onStage(e.target))return;
  const {x,y}=localPoint(e),skipped=opening<1;
  if(skipped)finishOpening();
  dropPhoto();resetPair();
  spin=flyX=flyY=0;
  touches.set(e.pointerId,{x,y,startX:x,startY:y,yaw:dragYaw,pitch:targetPitch,lastX:x,lastY:y,time:e.timeStamp,
    velocity:0,vertical:0,moved:false,pair:false,skipped,gift:skipped?null:hitGift(x,y)});
  if(e.target.hasPointerCapture?.(e.pointerId)===false){
    try{e.target.setPointerCapture(e.pointerId)}catch{/* contact already released */}
  }
  if(touches.size>=2){
    for(const p of touches.values())p.pair=true;
    pairDistance=touches.size===2?separation():null;
    pairChanged=false;hoveredGift=null;
  }
});
world.addEventListener('pointermove',e=>{
  const {x,y}=localPoint(e),p=touches.get(e.pointerId);
  if(!p){
    if(aiming)return;
    if(e.pointerType==='mouse'){hoveredGift=onStage(e.target)?hitGift(x,y):null;$('sceneArea').style.cursor=hoveredGift===null?'grab':'pointer';}
    return;
  }
  p.x=x;p.y=y;
  if(touches.size===1&&!p.pair){
    if(Math.hypot(x-p.startX,y-p.startY)>4)p.moved=true;
    if(p.moved){
      hoveredGift=null;drifting=false;
      if(spreadTarget){
        const step=clamp(e.timeStamp-p.time,4,60),scale=1.22/orbRadius;
        const dx=(x-p.lastX)*scale,dy=(y-p.lastY)*scale;
        turnX+=dx;turnY+=dy;
        p.velocity=mix(p.velocity,clamp(dx*1000/step,-5,5),1-Math.exp(-step/33));
        p.vertical=mix(p.vertical,clamp(dy*1000/step,-5,5),1-Math.exp(-step/33));
        p.time=e.timeStamp;p.lastX=x;p.lastY=y;
        return;
      }
      const scale=3.56/Math.max(S,200);
      const step=clamp(e.timeStamp-p.time,4,60);
      const velocity=clamp((x-p.lastX)*scale*1000/step,-4.5,4.5);
      p.velocity=mix(p.velocity,velocity,1-Math.exp(-step/32));p.time=e.timeStamp;p.lastX=x;
      dragYaw=p.yaw+(x-p.startX)*scale;
      targetPitch=clamp(p.pitch+(y-p.startY)/S*.78,-.11,.26);
    }
  }
});
function finishPointer(e){
  const p=touches.get(e.pointerId);if(!p)return;
  if(p.pair&&e.type==='pointerup'&&touches.size===2){
    const point=localPoint(e);p.x=point.x;p.y=point.y;
    readPinch();
  }
  touches.delete(e.pointerId);
  if(p.moved&&!p.pair&&!reduced.matches&&e.type==='pointerup'&&e.timeStamp-p.time<100){
    if(spreadTarget){flyX=p.velocity;flyY=p.vertical}else spin=p.velocity*Math.exp(-Math.max(0,e.timeStamp-p.time-15)*.032);
  }
  pairDistance=null;
  if(p.pair)hoveredGift=null;
  if(p.pair||p.moved)ignoreClicksUntil=performance.now()+380;
  if(e.type==='pointerup'&&!p.pair&&!p.moved&&!p.skipped){
    const {x,y}=localPoint(e);
    if(Math.hypot(x-p.startX,y-p.startY)<=9){const id=p.gift??hitGift(x,y);if(id!==null)openGift(id);}
  }
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])world.addEventListener(type,finishPointer);
world.addEventListener('click',e=>{
  if(e.detail&&onStage(e.target)&&performance.now()<ignoreClicksUntil){e.preventDefault();e.stopPropagation();}
},true);
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.target.closest('select,input,textarea')||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='Escape'){if(pickup.held){dropPhoto();return}finishOpening();setFocus(false);return}
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  finishOpening();e.preventDefault();drifting=false;spin=0;
  if(spreadTarget){
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')turnX+=e.key==='ArrowRight'?.38:-.38;
    else turnY+=e.key==='ArrowDown'?.38:-.38;
    return;
  }
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')dragYaw+=e.key==='ArrowRight'?.36:-.36;
  else targetPitch=clamp(targetPitch+(e.key==='ArrowUp'?-.045:.045),-.11,.26);
});
world.addEventListener('pointerleave',()=>{hoveredGift=null});
document.addEventListener('visibilitychange',()=>{if(document.hidden){touches.clear();pairDistance=null;hoveredGift=null;}});

let toastTimer=0;
function notify(msg,ms=4500){clearTimeout(toastTimer);$('toast').textContent=msg;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,ms)}
function titleClock(now=new Date()){
  const today=now.getMonth()===11&&now.getDate()===25;
  const year=now.getFullYear()+(now.getMonth()===11&&now.getDate()>25?1:0);
  const date=new Date(year,11,25),seconds=Math.max(0,Math.floor((date-now)/1000));
  $('edition').textContent='25.12.'+year;
  $('countTitle').textContent=today?'Giáng sinh an lành!':'Đếm ngược Giáng sinh';$('clock').hidden=today;
  [Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60].forEach((v,i)=>$( ['days','hours','mins','secs'][i]).textContent=String(v).padStart(2,'0'));
}
$('help').onclick=()=>$('guideDialog').showModal();
$('tree').onclick=()=>setMode('tree');$('burst').onclick=()=>setMode('burst');
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>$(b.dataset.close).close();
for(const d of document.querySelectorAll('dialog'))d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}});
const bar=$('slideBar'),feature=$('feature'),featuredImage=$('featureImg');

// ─── Trình chiếu album và xuất HTML ───
const reel={index:0,shown:false,running:true,time:0,wait:0,active:false,box:null,travel:0,previous:-1};
function holdCarousel(seconds){reel.wait=Math.max(reel.wait,seconds)}
function updateReel(){
  const active=spreadTarget&&photos.length>0;
  bar.hidden=!active;
  world.classList.toggle('showing',!!active);
  bar.classList.toggle('minimized',!reel.shown);
  bar.classList.toggle('paused',!reel.running);
  const label=reel.running?'Tạm dừng trình chiếu':'Tiếp tục trình chiếu';
  $('playSlide').setAttribute('aria-label',label);$('playSlide').title=label;
  $('slideCount').textContent=(reel.index+1)+' / '+photos.length;
  for(const id of ['slideNext','slidePrev','playSlide'])$(id).disabled=photos.length<2;
}
function restartReel(){
  feature.hidden=true;reel.box=null;reel.time=0;reel.index=0;reel.previous=-1;reel.active=false;
  reel.wait=reduced.matches?0:1.06;reel.travel=0;
  reel.shown=!!spreadTarget&&photos.length>0;reel.running=!reduced.matches;
  if(cameraActive()&&reel.shown){restoreSlides=true;reel.shown=false}
  updateReel();
}
function slideTo(step){
  clearPickup();restoreSlides=false;
  const count=photos.length;if(!count)return;
  reel.index=(reel.index+count+step)%count;reel.time=0;reel.wait=0;
  reel.shown=true;reel.previous=-1;updateReel();
}
$('slidePrev').onclick=()=>slideTo(-1);
$('slideNext').onclick=()=>slideTo(1);
$('playSlide').onclick=()=>{reel.running=!reel.running;if(!reel.running)reel.time=Math.min(3.85,reel.time);updateReel()};
$('slideHide').onclick=()=>{reel.shown=false;updateReel()};
$('slideResume').onclick=()=>{reel.running=true;slideTo(0)};
function tickReel(dt){
  if(!reel.shown||!spreadTarget||!photos.length||opening<1){
    if(!feature.hidden)feature.hidden=true;
    reel.active=false;reel.box=null;return;
  }
  const p=photos[reel.index];
  if(!p?.ready||!p.point||spread<.46)return;
  const busy=aiming||!!touches.size||viewer.open||albumPanel.open||$('giftDialog').open||$('guideDialog').open||hoveredGift!==null;
  if(!busy||(!aiming&&!reel.active))reel.wait=Math.max(0,reel.wait-dt);
  if(reel.wait>0&&!reel.active)return;
  if((!busy||(!aiming&&reel.time>4&&!viewer.open&&!albumPanel.open))&&reel.running&&photos.length>1&&reel.active&&reel.wait===0){
    reel.time+=dt;
    if(reel.time>4.5){slideTo(1);return}
  }
  if(!reel.active||reel.previous!==reel.index){
    reel.fromX=p.x;reel.fromY=p.y;reel.fromAngle=p.angle;
    reel.previous=reel.index;reel.active=true;reel.travel=0;
    featuredImage.src=p.data;feature.hidden=false;
    $('sheen').getAnimations?.().forEach(anim=>anim.cancel());
    if(!reduced.matches&&$('sheen').animate)$('sheen').animate([{transform:'translateX(-135%)'},{transform:'translateX(130%)'}],{duration:910,delay:330,easing:'ease-out',fill:'both'});
  }
  reel.travel+=dt;
  const enter=reduced.matches?1:1-(1-clamp(reel.travel/.66))**3;
  const leave=reduced.matches||!reel.running||photos.length===1?0:smooth(4,4.5,reel.time);
  const amount=enter*(1-leave);
  const r=orbRadius;
  const aspect=p.aspect||1;
  const w=Math.min(r*1.12,r*1.04*aspect),h=w/aspect;
  const fromX=leave>0?p.x:reel.fromX,fromY=leave>0?p.y:reel.fromY;
  const px=mix(fromX,CX,amount),py=mix(fromY,orbY-.01*r,amount);
  const scale=mix(.21,1,amount),tilt=mix(leave>0?p.angle:reel.fromAngle,0,amount);
  if(w!==reel.lastW||h!==reel.lastH){
    feature.style.width=w+'px';feature.style.height=h+'px';reel.lastW=w;reel.lastH=h;
  }
  feature.classList.toggle('held',hoveredGift===PHOTO+reel.index);
  if(amount!==1||reel.lastX!==px||reel.lastY!==py||reel.lastScale!==scale){
    feature.style.transform='translate3d('+px.toFixed(2)+'px,'+py.toFixed(2)+'px,0) translate(-50%,-50%) rotate('+tilt+'rad) scale('+scale+')';
    feature.style.opacity=String(smooth(0,.47,amount));
    reel.lastX=px;reel.lastY=py;reel.lastScale=scale;
  }
  const hit=reel.hit??(reel.hit={cos:1,sin:0,center:true});
  hit.id=PHOTO+reel.index;hit.x=px;hit.y=py;hit.halfW=w*scale/2+3;hit.halfH=h*scale/2+3;hit.size=w*scale;
  reel.box=amount>.5?hit:null;
  if(reel.box)giftHits.push(hit);
}

// Album stays in memory. The optional export carries only re-encoded images and the original page.
const PHOTO=1000,MAX_PHOTOS=24;
const photos=[],photoField=$('photoField'),albumPanel=$('albumDialog'),viewer=$('photoDialog');
let activePhoto=0,reading=false,injecting=false,albumDirty=false;
const thumbnailSize=288;
function newPhoto(data){
  const thumb=document.createElement('canvas');
  thumb.className='memory';thumb.width=thumb.height=thumbnailSize;
  const entry={data,thumb,ready:false,x:0,y:0,size:0,angle:0};
  const img=new Image();
  img.onload=()=>{
    const w=img.naturalWidth,h=img.naturalHeight,r=Math.min(w,h),g=thumb.getContext('2d');
    g.imageSmoothingQuality='high';g.drawImage(img,(w-r)/2,(h-r)/2,r,r,0,0,thumbnailSize,thumbnailSize);
    entry.aspect=w/h;entry.ready=true;
  };
  img.src=data;photos.push(entry);photoField.appendChild(thumb);
}
function placeAlbum(){
  clearPickup();deck=[];lastPick=null;clearMini();resetPair();
  const count=photos.length;
  photos.forEach((entry,i)=>{
    const r=count===1?.64:count<5?.769:.851;
    const h=count<=4?.28*Math.cos(i*2.91+.58):.838*(1-(i+.5)*2/count);
    const angle=count<=4?(i*TAU/count+.64):i*2.399963+.67;
    const pos=polar(Math.sqrt(1-h*h)*r,angle,h*r);
    const gift=gifts[(i*17+32)%gifts.length];
    entry.point={x:gift.x,y:gift.y,z:gift.z,cl:pos,curl:Math.sin(2.9*i)*.23,delay:.045+.175*(i%7)/7};
    entry.thumb.style.display='none';
  });
  $('album').classList.toggle('filled',count>0);
  $('album').title=count?'Album · '+count+' ảnh':'Thêm album ảnh';
  $('burstText').textContent=count?'Bung ảnh':'Bung hạt';
  hoveredGift=null;
  if(spreadTarget)setMode('burst');
}
function albumButtons(){
  $('howMany').textContent=photos.length+' / '+MAX_PHOTOS+' ảnh';
  $('addPhotos').disabled=reading||photos.length>=MAX_PHOTOS;
  $('flyPhotos').disabled=reading||!photos.length;
  $('savePhotos').disabled=reading||injecting||(!photos.length&&!albumDirty);
  $('savePhotos').lastChild.nodeValue=photos.length?'Lưu HTML kèm ảnh':'Lưu HTML trống';
}
function renderAlbum(){
  const grid=$('photoGrid');
  grid.replaceChildren();
  photos.forEach((entry,i)=>{
    const fig=document.createElement('figure'),see=document.createElement('button'),rm=document.createElement('button');
    const img=new Image();img.alt='Xem ảnh '+(i+1);img.src=entry.data;img.loading='lazy';
    see.appendChild(img);see.onclick=()=>viewPhoto(i,true);
    rm.className='round';rm.textContent='×';rm.setAttribute('aria-label','Gỡ ảnh '+(i+1));
    rm.onclick=()=>{
      if(reading)return;
      entry.thumb.remove();photos.splice(i,1);albumDirty=true;
      $('albumStatus').textContent='Đã gỡ ảnh khỏi album. Ảnh gốc trên máy vẫn còn.';
      placeAlbum();renderAlbum();
    };
    fig.append(see,rm);grid.appendChild(fig);
  });
  albumButtons();
}
function showAlbum(){
  clearPickup();
  showLights(false);finishOpening();
  if(!reading)$('albumStatus').textContent='';
  renderAlbum();albumPanel.showModal();
}
async function compressPhoto(file){
  if(file.type==='image/svg+xml'||/\.svgz?$/i.test(file.name))throw Error('format');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;
    await img.decode();
    const k=Math.min(1,1440/Math.max(img.naturalWidth,img.naturalHeight));
    const [canvas,ctx]=surface(Math.max(1,Math.round(img.naturalWidth*k)),Math.max(1,Math.round(img.naturalHeight*k)));
    ctx.fillStyle='#0b1b2c';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const data=canvas.toDataURL('image/jpeg',.862);
    canvas.width=canvas.height=1;
    if(!data.startsWith('data:image/jpeg;base64,'))throw Error('decode');
    return data;
  }finally{URL.revokeObjectURL(url)}
}
$('album').onclick=showAlbum;
$('addPhotos').onclick=()=>$('pickPhotos').click();
$('pickPhotos').onchange=async e=>{
  const files=Array.from(e.target.files);e.target.value='';
  if(!files.length||reading)return;
  const batch=files.slice(0,MAX_PHOTOS-photos.length);
  reading=true;albumButtons();
  let bad=0;
  for(let i=0;i<batch.length;i++){
    $('albumStatus').textContent='Đang xử lý ảnh '+(i+1)+' / '+batch.length+'…';
    try{newPhoto(await compressPhoto(batch[i]));albumDirty=true}
    catch{bad++}
    await new Promise(resolve=>setTimeout(resolve,0));
  }
  reading=false;placeAlbum();renderAlbum();
  $('albumStatus').textContent=[bad?'Không đọc được '+bad+' ảnh. Hãy thử JPG, PNG hoặc WebP.':'',files.length>batch.length?'Album đã đủ 24 ảnh.':''].join(' ').trim();
  if(!albumPanel.open&&photos.length)notify('Album đã sẵn sàng. Chọn Bung ảnh để xem.');
};
$('flyPhotos').onclick=()=>{
  albumPanel.close();
  if(spreadTarget&&spread>.35){spread=.08;spreadSpeed=0}
  setMode('burst');
};
async function exportAlbum(){
  if(reading||injecting)return;
  injecting=true;albumButtons();
  try{
    const content=JSON.stringify(photos.map(p=>p.data));
    const parts=[originalPage,'<script id="albumData" type="application/json">',content,'<\/script>\n'];
    for(const id of ['auroraApp','licenses','bin-wasm','bin-model','handRuntime']){
      parts.push($(id).outerHTML,'\n');
    }
    parts.push('</body></html>');
    if($('auroraApp').src)await inlineAssets(parts);
    const blob=new Blob(parts,{type:'text/html;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=photos.length?'Aurora-Noel-Ky-Niem.html':'Aurora-Noel-Globe.html';
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),90000);
    $('albumStatus').textContent='Đã tạo bản HTML '+(photos.length?'kèm '+photos.length+' ảnh':'không có ảnh')+' ('+(blob.size/1048576).toFixed(1)+' MB). Kiểm tra mục tải xuống của trình duyệt.';
  }catch{$('albumStatus').textContent='Chưa tạo được bản HTML. Hãy thử bớt ảnh hoặc mở file bằng Chrome.'}
  finally{injecting=false;albumButtons()}
}
$('savePhotos').onclick=exportAlbum;
// Xem ảnh ngay trong quả cầu. Mỗi lần chụm giữ một ảnh cho đến khi thả.
// Tọa độ thu về lấy từ chính ảnh nhỏ đang xoay, kể cả khi đổi kích thước màn hình.
const card=$('pinPhoto'),cardImage=$('pinImage');
const pickup={index:-1,held:false,t:0,hit:{cos:1,sin:0,center:true}};
function cameraActive(){return camMode==='on'||camMode==='clip'}
function cameraHint(){
  $('foldHint').textContent=cameraActive()
    ? (pickup.held?'Tách ngón để trả ảnh':'Giữ dấu OK để xem ảnh')
    : 'Chụm hai ngón để thu cây';
}
function parkSlides(){
  if(!spreadTarget||!reel.shown)return;
  restoreSlides=true;
  reel.shown=false;reel.active=false;reel.box=null;
  feature.hidden=true;updateReel();
}
function clearPickup(){
  if(pickup.index<0)return;
  pickup.index=-1;pickup.held=false;pickup.t=0;
  card.hidden=true;cardImage.removeAttribute('src');
  world.classList.remove('holdingPhoto');
  aiming=false;cameraHint();
}
function pickPhoto(){
  if(pickup.held||!spreadTarget||!photos.length)return;
  const i=drawIndex();
  if(i<0)return;
  clearPickup();parkSlides();clearMini();
  hoveredGift=null;spin=flyX=flyY=0;palmAnchor=null;
  pickup.index=i;pickup.held=true;aiming=true;
  cameraHint();cardImage.src=photos[i].data;
  $('announcement').textContent='Đang xem ảnh '+(i+1)+' trong '+photos.length+' ảnh. Tách ngón để trả ảnh.';
}
function dropPhoto(){
  if(!pickup.held)return;
  pickup.held=false;cameraHint();
  palmAnchor=null;
  world.classList.remove('holdingPhoto');
  if(!pickup.t)clearPickup();
}
function tickPickup(dt){
  const i=pickup.index;
  if(i<0)return;
  const entry=photos[i];
  if(!spreadTarget||!entry||reel.shown){clearPickup();return}
  if(!entry.ready||spread<.48||!entry.size)return;
  const active=pickup.held;
  if(!pickup.t&&active)world.classList.add('holdingPhoto');
  const t=pickup.t=reduced.matches?Number(active):clamp(pickup.t+dt*(active?1/.55:-1/.38));
  if(!t){clearPickup();return}
  const a=1-(1-t)**3,arc=4*a*(1-a);
  const aspect=entry.aspect||1;
  const maxW=Math.min(orbRadius*1.62,W-40),maxH=Math.min(orbRadius*1.57,H-48);
  const w=Math.min(maxW,maxH*aspect),h=w/aspect;
  const x=mix(entry.x,CX,a);
  const y=mix(entry.y,orbY,a)-arc*orbRadius*.09;
  const scale=mix(clamp(entry.size/Math.max(w,h),.06,.66),1,a);
  const angle=entry.angle*(1-a)+arc*(entry.x<CX?-.078:.078);
  const style=card.style;
  if(pickup.w!==w||pickup.h!==h){
    pickup.w=w;pickup.h=h;
    style.width=w+'px';style.height=h+'px';
  }
  if(card.hidden)card.hidden=false;
  if(x!==pickup.x||y!==pickup.y||scale!==pickup.scale||angle!==pickup.angle){
    style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%) rotate('+angle+'rad) scale('+scale+')';
    style.opacity=String(smooth(0,.32,a));
    pickup.x=x;pickup.y=y;pickup.scale=scale;pickup.angle=angle;
  }
  if(a>.48){
    const hit=pickup.hit;
    hit.id=PHOTO+i;hit.x=x;hit.y=y;hit.size=w*scale;
    hit.halfW=hit.size/2;hit.halfH=h*scale/2;hit.sin=Math.sin(angle);hit.cos=Math.cos(angle);
    giftHits.push(hit);
  }
}

// Random selection without replacement. An album edit starts a fresh pass.
let deck=[],lastPick=null,miniIndex=-1,shrinking=null,restoreSlides=false;
const mini=$('handMini');
function clearMini(){
  miniIndex=-1;mini.hidden=true;mini.style.visibility='';
  $('miniImage').removeAttribute('src');
}
function resumeReel(){
  if(cameraActive())return;
  if(restoreSlides&&spreadTarget&&photos.length&&!reel.shown){
    reel.shown=true;reel.previous=-1;reel.time=0;reel.wait=.5;updateReel();
  }
  restoreSlides=false;
}
function drawIndex(){
  const n=photos.length;
  if(!n)return -1;
  if(!deck.length){
    deck=Array.from({length:n},(_,i)=>i);
    for(let j=n-1;j>0;j--){
      const k=Math.floor(Math.random()*(j+1));
      [deck[j],deck[k]]=[deck[k],deck[j]];
    }
    const skip=lastPick??(reel.shown&&reel.active?photos[reel.index]:null);
    if(n>1&&photos[deck[n-1]]===skip){
      const k=Math.floor(Math.random()*(n-1));
      [deck[n-1],deck[k]]=[deck[k],deck[n-1]];
    }
  }
  const id=deck.pop();lastPick=photos[id];return id;
}
function stopShrink(){
  if(shrinking){const old=shrinking;shrinking=null;old.cancel()}
  viewer.classList.remove('shrinking');
}
function showRandomPhoto(){
  const i=drawIndex();if(i<0)return;
  parkSlides();
  hoveredGift=null;spin=flyX=flyY=0;
  viewPhoto(i,false,true);
}
function shrinkPhoto(){
  if(!viewer.open||shrinking)return;
  const idx=activePhoto,item=photos[idx];if(!item)return;
  const print=$('print'),from=getComputedStyle(print).transform;
  print.getAnimations?.().forEach(effect=>effect.cancel());
  const r=print.getBoundingClientRect();
  let x,y,width,rotation;
  if(spreadTarget&&spread>.45&&item.size>0){
    const box=reel.box?.id===PHOTO+idx?reel.box:item;
    x=box.x;y=box.y;width=box.size;rotation=box.angle||0;
  }else{
    miniIndex=idx;mini.hidden=false;mini.style.visibility='hidden';$('miniImage').src=item.data;
    const b=mini.getBoundingClientRect();x=b.left+b.width/2;y=b.top+b.height/2;
    width=b.width;rotation=.087;
  }
  const finish=()=>{
    if(miniIndex===idx)mini.style.visibility='';
    if(viewer.open)viewer.close();
    stopShrink();
  };
  if(!print.animate||reduced.matches){finish();return}
  viewer.classList.add('shrinking');
  const dx=x-r.left-r.width/2,dy=y-r.top-r.height/2;
  const f=clamp(width/Math.max(1,r.width),.056,.64);
  const a=print.animate([{transform:from,opacity:1},
    {transform:'translate('+dx+'px,'+dy+'px) rotate('+rotation+'rad) scale('+f+')',opacity:.74}],
    {duration:330,fill:'both',easing:'cubic-bezier(.34,0,.12,1)'});
  shrinking=a;a.onfinish=()=>{if(shrinking===a)finish()};
}
mini.onclick=()=>{if(miniIndex>=0)viewPhoto(miniIndex,false,true)};
function viewPhoto(i,fromPanel=false,byHand=false){
  clearPickup();
  if(!photos.length)return;
  const first=!viewer.open||!!shrinking,source=miniIndex>=0?mini.getBoundingClientRect():null;
  const fromCamera=byHand||(!first&&viewer.classList.contains('viaHand'));
  stopShrink();clearMini();
  activePhoto=(i+photos.length)%photos.length;
  const item=photos[activePhoto],img=$('largePhoto'),print=$('print');
  const entry=reel.box?.id===PHOTO+activePhoto?reel.box:item;
  if(fromCamera){
    lastPick=item;
    if(!byHand)deck=deck.filter(index=>index!==activePhoto);
  }
  viewer.classList.toggle('viaHand',fromCamera);
  $('handNote').hidden=!fromCamera;
  $('handNote').textContent=photos.length>1?'Chụm để thu ảnh · Tách để xem ảnh khác':'Chụm để thu ảnh · Tách để mở lại';
  img.src=item.data;img.alt='Kỷ niệm '+(activePhoto+1);
  $('position').textContent=(activePhoto+1)+' / '+photos.length;
  $('prevPhoto').hidden=$('nextPhoto').hidden=photos.length===1;
  if(first)viewer.classList.toggle('onGlobe',!fromPanel&&!world.classList.contains('immersive'));
  if(!viewer.open)viewer.showModal();
  print.getAnimations?.().forEach(a=>a.cancel());
  if(reduced.matches||!print.animate)return;
  const r=print.getBoundingClientRect(),onBall=spreadTarget&&spread>.42&&entry.size>0;
  const origin=onBall?entry:source?{x:source.left+source.width/2,y:source.top+source.height/2,size:source.width,angle:.087}:{x:CX,y:BY-S*.42,size:S*.085,angle:-.095};
  const start='translate('+(origin.x-r.x-r.width/2)+'px,'+(origin.y-r.y-r.height/2)+'px) scale('+clamp(origin.size/Math.max(1,r.width),.07,.6)+') rotate('+(origin.angle||0)+'rad)';
  const frames=first&&!fromPanel?[{transform:start,opacity:.4},{transform:'none',opacity:1}]:[{transform:'translateY(12px) scale(.95)',opacity:.63},{transform:'none',opacity:1}];
  print.animate(frames,{duration:first?465:235,easing:'cubic-bezier(.19,.82,.22,1)'});
}
$('prevPhoto').onclick=()=>viewPhoto(activePhoto-1);
$('nextPhoto').onclick=()=>viewPhoto(activePhoto+1);
viewer.addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();viewPhoto(activePhoto+(e.key==='ArrowRight'?1:-1));
  }
});
let touchPhoto=null;
$('largePhoto').onpointerdown=e=>{touchPhoto=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)};
$('largePhoto').onpointerup=e=>{
  const dx=e.clientX-touchPhoto;
  if(touchPhoto!==null&&Math.abs(dx)>35)viewPhoto(activePhoto+(dx<0?1:-1));
  touchPhoto=null;
};
viewer.onclose=()=>{
  if(viewer.open)return;
  if(shrinking)clearMini();stopShrink();hoveredGift=null;
  viewer.classList.remove('viaHand');$('handNote').hidden=true;
  $('largePhoto').removeAttribute('src');
};
const photoStack=[];
const comparePhotos=(a,b)=>a.z-b.z;
function drawPhotos(){
  if(!photos.length||spread<.04){
    if(!photoField.hidden)photoField.hidden=true;
    return;
  }
  if(photoField.hidden)photoField.hidden=false;
  const n=photos.length;
  const baseSize=Math.min(146,orbRadius*clamp(.82/Math.sqrt(n),.227,.37));
  const center=reel.shown&&reel.active;
  const stack=photoStack;stack.length=0;
  for(let i=0;i<n;i++){
    const entry=photos[i],o=entry.point,el=entry.thumb;
    if(!o||!entry.ready)continue;
    const p=shifted(o),progress=smooth(o.delay,.97,spread),id=PHOTO+i;
    if(progress<.015){if(el.style.display!=='none')el.style.display='none';continue}
    if(el.style.display==='none')el.style.display='';
    const focus=hoveredGift===id;
    const z=clamp(.5+.59*p.z),pop=1+.17*Math.sin(progress*Math.PI);
    const s=Math.max(33,baseSize*(.66+.64*z))*progress*pop*(focus?1.12:1);
    const a=.097*Math.sin(i*9.4+1.8+p.z*.9)+.034*Math.cos(elapsed*.58+i)+(.95-progress)*o.curl*2;
    const dx=clamp(p.x,s*.62+4,W-s*.62-4),dy=p.y+Math.sin(elapsed*.92+i*3.2)*orbRadius*.014*progress;
    entry.x=dx;entry.y=dy;entry.size=s;entry.angle=a;
    const layer=Math.round(z*512);
    if(entry.layer!==layer){el.style.zIndex=layer;entry.layer=layer}
    if(entry.focus!==focus){entry.focus=focus;el.classList.toggle('picked',focus)}
    el.style.transform='translate3d('+dx.toFixed(2)+'px,'+dy.toFixed(2)+'px,0) rotate('+a.toFixed(4)+'rad) scale('+(s/120).toFixed(5)+') translate(-50%,-50%)';
    const isCenter=center&&i===reel.index&&reel.travel>.25&&reel.time<4.25;
    const selected=i===pickup.index;
    const visibility=selected?1-smooth(0,.12,pickup.t):1;
    const opacity=(isCenter?0:visibility*smooth(.02,.5,progress)*(focus?1:.62+.38*z)).toFixed(3);
    if(entry.opacity!==opacity){entry.opacity=opacity;el.style.opacity=opacity}
    if(!isCenter&&!pickup.held&&!selected&&progress>.44){
      const hit=entry.hit??(entry.hit=makeHit());
      hit.id=id;hit.x=dx;hit.y=dy;hit.z=layer;hit.size=s*1.29;
      hit.sin=Math.sin(a);hit.cos=Math.cos(a);
      stack.push(hit);
    }
  }
  stack.sort(comparePhotos);
  giftHits.push(...stack);
}
// Keep the outline of the luminous tree at the heart of the album.
function albumLights(alpha){
  const r=orbRadius,t=elapsed*.49,light=colorWheel.frame;
  for(let i=0;i<620;i++){
    const k=i/620,a=TAU*7.45*k+t,b=Math.sin(a),rad=r*(.026+.47*k);
    const x=CX+Math.cos(a)*rad,y=orbY+r*(-.683+1.31*k)+rad*b*.18;
    const strength=(.59+.35*b)*alpha*(.84+.16*Math.sin(i*.38+t*5));
    painter.stamp(light.dots[i%6],x,y,Math.max(1.6,.008*r),undefined,0,strength);
    if(i%3===0)painter.stamp(light.glow,x,y,r*.052,undefined,0,strength*.62);
    if(i%19===0)sparkleAt({x,y},r*.073,strength,i%2?light.glow:pearl);
  }
  const y=orbY-.758*r;
  painter.stamp(warm,CX,y,r*.52,undefined,0,alpha*.64);
  painter.stamp(star,CX,y,r*.158,undefined,.047*Math.sin(t),alpha);
  sparkleAt({x:CX,y},r*.237,alpha*.72);
}
titleClock();setInterval(titleClock,1000);

// “We Wish You a Merry Christmas”, nhịp 3/4. Trình duyệt tự tổng hợp
// chuông, giai điệu và bè trầm, kể cả khi thiết bị đang ngoại tuyến.

// ─── Nhạc nền tổng hợp ngoại tuyến ───
const beat=60/116;
const bars=[
  [[67,1],[67,.5],[69,.5],[67,.5],[66,.5]],
  [[64,1],[64,1],[64,1]],
  [[69,1],[69,.5],[71,.5],[69,.5],[67,.5]],
  [[66,1],[62,1],[62,1]],
  [[71,1],[71,.5],[72,.5],[71,.5],[69,.5]],
  [[67,1],[64,1],[62,.5],[62,.5]],
  [[64,1],[69,1],[66,1]],
  [[67,2],[62,1]],
  [[67,1],[67,1],[67,1]],[[66,2],[66,1]],
  [[67,1],[66,1],[64,1]],[[62,2],[62,1]],
  [[69,1],[71,1],[69,1]],[[67,1],[74,1],[62,.5],[62,.5]],
  [[64,1],[69,1],[66,1]],[[67,3]]
];
const chords=[[43,50,59],[48,55,60],[45,52,61],[50,57,62],[47,54,59],[48,55,64],[50,57,62],[43,55,59],
  [43,50,59],[50,57,62],[48,55,64],[50,57,62],[50,57,62],[43,55,59],[50,57,62],[43,55,59]];
const score=[{at:0,n:62,d:1,voice:'bell'}];
bars.forEach((bar,i)=>{
  let at=1+i*3;
  for(const [n,d] of bar){score.push({at,n,d,voice:'bell'});at+=d;}
  chords[i].forEach((n,k)=>score.push({at:1+i*3+k,n,d:k?1:2,voice:k?'harp':'bass'}));
});
score.sort((a,b)=>a.at-b.at);
const period=(1+bars.length*3)*beat;
let audioCtx,master,activeVoices=new Set(),audioOn=false,scheduler,scoreTime=0,startTime=0,lastScheduled=0;
function tone(event,at){
  const ac=audioCtx,f=440*Math.pow(2,(event.n-69)/12);
  const bell=event.voice==='bell';
  const overtones=bell?[[1,.14],[2,.032],[3.01,.017],[4.02,.009]]:event.voice==='bass'?[[1,.080],[2,.015]]:[[1,.050],[2,.014]];
  const length=event.d*beat*(bell?.87:.78)+(bell?.78:.40);
  for(const [ratio,amp] of overtones){
    const osc=ac.createOscillator(),env=ac.createGain();
    osc.type='sine';osc.frequency.value=f*ratio;
    const tail=length/(1+(ratio-1)*.24);
    env.gain.setValueAtTime(.00001,at);env.gain.exponentialRampToValueAtTime(amp,at+.014);
    env.gain.exponentialRampToValueAtTime(Math.max(.00004,amp*.25),at+tail*.29);
    env.gain.exponentialRampToValueAtTime(.00003,at+tail);
    osc.connect(env);env.connect(master);osc.start(at);osc.stop(at+tail+.025);
    activeVoices.add(osc);osc.onended=()=>{activeVoices.delete(osc);osc.disconnect();env.disconnect();};
  }
}
function planMusic(){
  const now=audioCtx.currentTime,from=lastScheduled,to=now-startTime+.19;
  for(let lap=Math.floor(from/period);lap<=Math.floor(to/period);lap++){
    for(const e of score){
      const pos=lap*period+e.at*beat;
      if(pos>=from && pos<to)tone(e,Math.max(now+.003,startTime+pos));
    }
  }
  lastScheduled=to;
}
function haltMusic(reset=false){
  if(scheduler!==undefined){
    clearInterval(scheduler);scheduler=undefined;
    scoreTime=Math.max(0,audioCtx.currentTime-startTime)%period;
    for(const o of activeVoices){try{o.stop();}catch{}}
  }
  if(reset)scoreTime=0;
}
function playMusic(){
  if(!audioOn||document.hidden||scheduler!==undefined)return;
  startTime=audioCtx.currentTime+.045-scoreTime;lastScheduled=scoreTime;
  planMusic();scheduler=setInterval(planMusic,84);
}
// A browser may leave resume() pending until the first gesture. The scene and
// both sound controls stay usable while the audio context waits for permission.
let musicWanted=true,away=false;
const musicButtons=[$('music'),$('openingMusic')];
function syncMusic(){
  const ready=musicWanted&&!away&&!document.hidden&&audioCtx?.state==='running';
  audioOn=!!ready;
  if(audioOn)playMusic();else haltMusic();
  const label=audioOn?'Tắt nhạc':'Bật nhạc';
  for(const b of musicButtons){
    b.setAttribute('aria-pressed',String(audioOn));
    b.setAttribute('aria-label',label);
  }
  $('musicLabel').textContent=label;
  $('openingMusicLabel').textContent=label;
}
function requestMusic(explicit=false){
  if(!musicWanted||away||document.hidden)return;
  function failed(){
    syncMusic();
    if(explicit&&musicWanted&&!audioOn)notify('Chưa phát được nhạc. Hãy chạm nút nhạc lần nữa.');
  }
  try{
    if(!audioCtx||audioCtx.state==='closed'){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)throw Error('Web Audio');
      audioCtx=new Audio();
      master=audioCtx.createGain();master.gain.value=.73;
      const limiter=audioCtx.createDynamicsCompressor();
      master.connect(limiter);limiter.connect(audioCtx.destination);
      audioCtx.onstatechange=syncMusic;
    }
    if(audioCtx.state!=='running'){
      Promise.resolve(audioCtx.resume()).then(syncMusic,failed);
    }
    syncMusic();
  }catch{failed()}
}
function toggleMusic(){
  musicWanted=!audioOn;
  if(musicWanted)requestMusic(true);else syncMusic();
}
function unlockMusic(e){
  if(!musicWanted||audioOn||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;
  if(musicButtons.some(button=>button.contains(e.target)))return;
  if(e.type==='pointerdown'&&e.pointerType!=='mouse')return;
  if(e.type==='pointerup'&&e.pointerType==='mouse')return;
  requestMusic();
}
for(const name of ['pointerdown','pointerup','touchend','keydown','click']){
  window.addEventListener(name,unlockMusic,{capture:true,passive:true});
}
for(const button of musicButtons)button.onclick=toggleMusic;


// ─── Camera, nhận diện tay và cử chỉ ───
let model=null,loadingModel=null,media=null,camMode='off',camToken=0,camLoop=0,frameTime=-1,lastInference=-1000;
let candidate='none',candidateAt=0,committed='none',lastSeen=0;
const preview=$('viewfinder'),camVideo=$('inputVideo'),overlay=$('bones').getContext('2d');
const chains=[[0,1,2,3,4],[0,5,6,7,8],[5,9,13,17,0],[9,10,11,12],[13,14,15,16],[17,18,19,20]];
async function bytes(id){
  const source=$('bin-'+id);
  const encoded=source.textContent.trim();
  let packed;
  if(encoded&&typeof Uint8Array.fromBase64==='function'){
    packed=Uint8Array.fromBase64(encoded);
  }else if(encoded){
    const padding=encoded.endsWith('==')?2:encoded.endsWith('=')?1:0;
    packed=new Uint8Array(encoded.length/4*3-padding);
    for(let start=0,offset=0;start<encoded.length;start+=65536){
      const block=atob(encoded.slice(start,start+65536));
      for(let i=0;i<block.length;i++)packed[offset++]=block.charCodeAt(i);
      if((start+65536)%1048576===0){
        if(window.scheduler?.yield)await window.scheduler.yield();
        else await new Promise(resolve=>setTimeout(resolve,0));
      }
    }
  }else{
    const response=await fetch(source.dataset.src);
    if(!response.ok)throw Error('Missing local camera asset: '+id);
    packed=new Uint8Array(await response.arrayBuffer());
    // Some static hosts decompress gzip before handing bytes to the page.
    if(packed[0]!==31||packed[1]!==139)return packed;
  }
  if(typeof DecompressionStream==='function'){
    const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  return self.fflate.gunzipSync(packed);
}
async function initModel(){
  if(model)return model;
  if(!loadingModel)loadingModel=(async()=>{
    const [wasm,task]=await Promise.all(['wasm','model'].map(bytes));
    self.ModuleFactory=noelWasmFactory;
    self.Module={wasmBinary:wasm};
    try{
      const files={wasmLoaderPath:'',wasmBinaryPath:'embedded-hand.wasm'};
      model=await embeddedHandLandmarker().createFromOptions(files,{
        baseOptions:{modelAssetBuffer:task,delegate:'CPU'},numHands:1,runningMode:'VIDEO',
        minHandDetectionConfidence:.50,minTrackingConfidence:.50,minHandPresenceConfidence:.50
      });
      return model;
    }finally{self.Module=undefined;self.ModuleFactory=undefined}
  })().catch(e=>{loadingModel=null;throw e});
  return loadingModel;
}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)}
function straight(a,b,c){const u=[a.x-b.x,a.y-b.y,a.z-b.z],v=[c.x-b.x,c.y-b.y,c.z-b.z];return -(u[0]*v[0]+u[1]*v[1]+u[2]*v[2])/(Math.hypot(...u)*Math.hypot(...v)||1)}
// Normalize fingertip distances by the width of the palm (world coordinates when available).
function classify(points,worldPoints,aspect){
  const p=worldPoints?.length===21?worldPoints:points.map(k=>({x:k.x*aspect,y:k.y,z:(k.z||0)*aspect}));
  const span=Math.max(.0001,dist(p[5],p[17])),gap=(i,j)=>dist(p[i],p[j])/span;
  function finger(b){
    const reach=gap(0,b+3)/Math.max(.05,gap(0,b+1));
    const bend=straight(p[b],p[b+1],p[b+3]);
    return {up:bend>.49&&reach>1.085,bent:bend<.35&&reach<1.07};
  }
  const i=finger(5),m=finger(9),r=finger(13),l=finger(17);
  const thumbWide=gap(4,5)>.495&&gap(4,9)>.83&&gap(4,17)>1.23&&straight(p[2],p[3],p[4])>.24;
  const thumbIn=gap(4,9)<1.07&&gap(4,17)<1.41;
  const ti=gap(4,8);
  if(i.up&&m.up&&r.up&&l.up&&thumbWide&&ti>.58)return 'open';
  // Dấu OK khác thao tác cũ ở ba ngón sau. Cho phép một ngón bị che.
  // So sánh cả khoảng cách 3D và hình chiếu để chịu sai số chiều sâu của camera.
  if(Number(m.up)+Number(r.up)+Number(l.up)>=2){
    const gap2=(a,b)=>Math.hypot((points[a].x-points[b].x)*aspect,points[a].y-points[b].y);
    const palm=Math.max(.0001,gap2(5,17),.74*gap2(0,9));
    if(ti<.34||(ti<.47&&gap2(4,8)<.24*palm))return 'grab';
    if(ti>.57&&gap2(4,8)>.35*palm)return 'release';
    return 'steady';
  }
  // Khi gập ba ngón cuối, vẫn có thể tách hai ngón để mở ảnh lớn.
  const alone=!m.up&&!r.up&&!l.up;
  const extended=gap(0,8)>1.04*gap(0,5);
  if(alone&&ti<.37&&(extended||i.up||(!i.bent&&gap(8,5)>.43)))return 'closeT';
  if(i.bent&&m.bent&&r.bent&&l.bent&&thumbIn&&gap(0,8)<1.33*gap(0,5))return 'fist';
  if(alone&&extended){
    if(ti>.64&&gap(4,5)>.46&&gap(4,9)>.68&&i.up)return 'apartT';
    if(ti<=.64)return 'betweenT';
  }
  return 'rest';
}

function paintHand(hand){overlay.clearRect(0,0,200,150);if(!hand)return;
  overlay.lineWidth=1.6;overlay.strokeStyle='#e9d495';for(const line of chains){overlay.beginPath();line.forEach((j,i)=>i?overlay.lineTo(hand[j].x*200,hand[j].y*150):overlay.moveTo(hand[j].x*200,hand[j].y*150));overlay.stroke()}
  overlay.fillStyle='#f8ead1';for(const p of hand){overlay.beginPath();overlay.arc(p.x*200,p.y*150,2,0,TAU);overlay.fill()}
  if(pickup.held){
    overlay.strokeStyle='#fff6d1';overlay.lineWidth=2.5;overlay.beginPath();
    overlay.arc((hand[4].x+hand[8].x)*100,(hand[4].y+hand[8].y)*75,8,0,TAU);overlay.stroke();
  }
}
// Nhận một lần cho mỗi động tác. Khoảng giữa hai ngưỡng không làm đổi ảnh.
let lastHandFrame=0,palmAnchor=null,aiming=false;
const pair={stage:0,freeAt:0};
function resetPair(){
  pair.stage=0;pair.freeAt=0;aiming=pickup.held;
}
function describeHand(text){
  if($('handLabel').textContent!==text)$('handLabel').textContent=text;
}
function handEvent(result,now){
  const dt=clamp((now-lastHandFrame)/1000,.008,.15);lastHandFrame=now;
  const hand=result.landmarks?.[0];paintHand(hand);
  if(!hand){
    candidate='none';palmAnchor=null;
    pair.freeAt=0;if(now-lastSeen>520)dropPhoto();
    if(now-lastSeen>320){
      committed='none';hoveredGift=null;
      describeHand('Đưa tay vào khung');
    }
    return;
  }
  lastSeen=now;
  if(touches.size||albumPanel.open||opening<1||$('cameraHelp').open||$('guideDialog').open){
    dropPhoto();candidate=committed='none';palmAnchor=null;return;
  }
  const pose=classify(hand,result.worldLandmarks?.[0],camVideo.videoWidth/(camVideo.videoHeight||1)||1);
  const opened=viewer.open||$('giftDialog').open;
  if(candidate!==pose){candidate=pose;candidateAt=now}

  const held=now-candidateAt;
  // Khi buông, gộp cả tư thế xòe tay và lúc đầu ngón đã tách.
  // Chờ vài mẫu liên tiếp để sai số ngắn không làm ảnh nhảy qua lại.
  if(pickup.held){
    if(pose==='open'||pose==='release'||pose==='apartT'){
      if(!pair.freeAt)pair.freeAt=now;
      if(now-pair.freeAt>=62){
        dropPhoto();committed='none';pair.stage=0;pair.freeAt=0;
        describeHand('Chụm để lấy ảnh');
      }
      return;
    }
    pair.freeAt=0;
    if(pose!=='fist')return;
  }
  if(pose==='grab'&&!opened){
    if(held<78||committed==='grab')return;
    committed='grab';palmAnchor=null;pair.stage=0;pair.freeAt=0;
    if(!photos.length){
      describeHand('Thêm ảnh vào Album');notify('Thêm ảnh vào Album để xem bằng cử chỉ.',2500);return;
    }
    if(!spreadTarget){describeHand('Xòe tay trước');return}
    pickPhoto();describeHand('Thả để trả ảnh');
    return;
  }
  if(pose==='open'||pose==='fist'){
    if(held<(opened?300:200))return;
    if(committed!==pose){
      resetPair();hoveredGift=null;clearMini();stopShrink();
      if(viewer.open)viewer.close();
      if($('giftDialog').open)$('giftDialog').close();
      if((pose==='open')!==!!spreadTarget)setMode(pose==='open'?'burst':'tree');
      else if(pose==='open')parkSlides();
      committed=pose;palmAnchor=null;
      describeHand(pose==='open'?(photos.length?'Chụm để lấy ảnh':'Xòe tay · Bung hạt'):'Nắm tay · Thu cây');
    }
    const x=(hand[5].x+hand[9].x+hand[17].x)/3,y=(hand[5].y+hand[9].y+hand[17].y)/3;
    if(!palmAnchor)palmAnchor={x,y};
    const amount=1-Math.exp(-dt*15);
    let dx=(palmAnchor.x-x)*amount,dy=(y-palmAnchor.y)*amount;
    if(Math.hypot(dx,dy)>.003){
      dx=clamp(dx,-.072,.072);dy=clamp(dy,-.072,.072);
      palmAnchor.x-=dx;palmAnchor.y+=dy;
      if(spreadTarget){
        turnX+=dx*5.6;turnY+=dy*5.6;
        if(Math.hypot(dx,dy)>.011)holdCarousel(.76);
      }else if(Math.abs(dx)>.0025){
        drifting=false;handYaw+=dx*6.1;
      }
    }
    return;
  }
  if(held>68){committed='none';palmAnchor=null}
  if($('giftDialog').open)return;
  if(pose==='closeT'&&held>=74){
    if(pair.stage!==-1||viewer.open&&!shrinking){
      pair.stage=-1;
      if(viewer.open&&!shrinking)shrinkPhoto();
      describeHand(photos.length?'Tách để đổi ảnh':'Thêm ảnh vào Album');
    }
    return;
  }
  if(pose==='apartT'&&held>=86){
    if(pair.stage===1)return;
    pair.stage=1;
    if(!photos.length){
      describeHand('Chưa có ảnh');notify('Mở Album và thêm ảnh để dùng cử chỉ này.',2800);return;
    }
    if(!viewer.open||shrinking)showRandomPhoto();
    describeHand('Chụm để thu ảnh');
    return;
  }
  if(held>190&&pose!=='betweenT')describeHand(viewer.open?'Chụm để thu ảnh':photos.length?(spreadTarget?'Chụm để lấy ảnh':'Xòe tay để bung cây'):'Thêm ảnh vào Album');
}

let clipURL=null;
function releaseCamera(){
  camToken++;cancelAnimationFrame(camLoop);camLoop=0;
  if(media)for(const track of media.getTracks())track.stop();
  media=null;camVideo.onended=null;camVideo.onerror=null;camVideo.pause();camVideo.srcObject=null;
  if(clipURL){camVideo.removeAttribute('src');camVideo.load();URL.revokeObjectURL(clipURL);clipURL=null}
  clearPickup();camMode='off';cameraHint();frameTime=-1;lastInference=-1000;
  preview.hidden=true;hoveredGift=null;paintHand(null);resumeReel();clearMini();
  if(viewer.open&&viewer.classList.contains('viaHand')){stopShrink();viewer.close()}
  resetPair();palmAnchor=null;lastHandFrame=0;candidate=committed='none';lastSeen=0;dragYaw+=handYaw;handYaw=0;
  $('camera').setAttribute('aria-pressed','false');$('cameraLabel').textContent='Bật camera';
}
function cameraHelp(message){
  releaseCamera();
  $('cameraMessage').textContent=message;
  if(!$('cameraHelp').open)$('cameraHelp').showModal();
}
function infer(now){
  if(camMode!=='on'&&camMode!=='clip')return;
  if(camVideo.readyState>=2&&camVideo.currentTime!==frameTime&&now-lastInference>(frameCost>35?72:43)){
    lastInference=now;frameTime=camVideo.currentTime;
    try{handEvent(model.detectForVideo(camVideo,now),now)}
    catch{cameraHelp('Nhận diện đã dừng. Hãy mở lại camera hoặc chọn một video khác.');return}
  }
  camLoop=requestAnimationFrame(infer);
}
function startInference(mode){
  camMode=mode;preview.hidden=false;parkSlides();cameraHint();
  $('cameraLabel').textContent=mode==='clip'?'Dừng video':'Tắt camera';
  $('camera').setAttribute('aria-pressed','true');$('handLabel').textContent='Tìm bàn tay…';
  camLoop=requestAnimationFrame(infer);
}
async function startCamera(){
  if(camMode!=='off'){releaseCamera();return}
  if(!navigator.mediaDevices?.getUserMedia){
    cameraHelp('Trình xem tệp này chưa cho trang dùng camera trực tiếp. Bạn có thể mở bản web trong Chrome hoặc chọn video có bàn tay ngay trên máy.');return
  }
  const token=++camToken;camMode='requesting';$('cameraLabel').textContent='Hủy mở camera';
  let step='camera';
  try{
    const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'user'},width:{ideal:640},height:{ideal:480}},audio:false});
    if(token!==camToken){stream.getTracks().forEach(t=>t.stop());return}
    media=stream;
    if(document.hidden)await new Promise(resolve=>{
      const resume=()=>{if(!document.hidden||token!==camToken){cleanup();resolve()}};
      const leave=()=>{cleanup();resolve()};
      const cleanup=()=>{document.removeEventListener('visibilitychange',resume);window.removeEventListener('pagehide',leave)};
      document.addEventListener('visibilitychange',resume);window.addEventListener('pagehide',leave,{once:true});
    });
    if(token!==camToken)return;
    camMode='starting';camVideo.srcObject=stream;await camVideo.play();
    if(token!==camToken)return;
    step='model';preview.hidden=false;$('handLabel').textContent='Đang mở mô hình…';
    await initModel();if(token!==camToken)return;
    startInference('on');
    stream.getVideoTracks()[0].addEventListener('ended',()=>{if(token===camToken)cameraHelp('Camera đã ngắt kết nối. Bạn có thể bật lại hoặc chọn video cử chỉ.')},{once:true});
    notify(photos.length?'Xòe tay để bung cây · Giữ dấu OK để xem ảnh, thả để trả':'Thêm ảnh vào Album để xem bằng cử chỉ.',4100);
  }catch(e){
    if(token!==camToken)return;
    const reason={NotAllowedError:'Quyền camera đang bị chặn. Trong Chrome, mở cài đặt quyền của trang, cho phép Camera rồi bật lại.',NotFoundError:'Trình duyệt chưa tìm thấy camera trên thiết bị.',NotReadableError:'Camera đang bận. Hãy đóng ứng dụng đang dùng camera rồi bật lại.',SecurityError:'Trình xem tệp này chặn quyền camera trực tiếp.'};
    cameraHelp(step==='model'?'Camera đã mở nhưng thiết bị chưa khởi động được nhận diện tay. Hãy thử Chrome hoặc Safari có bật WebGL.':reason[e.name]||'Trình duyệt chưa mở được camera. Bạn có thể mở bản HTTPS hoặc chọn video trên máy.');
  }
}
async function startClip(file){
  if(!file)return;
  if($('cameraHelp').open)$('cameraHelp').close();
  if($('guideDialog').open)$('guideDialog').close();
  releaseCamera();const token=camToken;
  camMode='starting';clipURL=URL.createObjectURL(file);camVideo.src=clipURL;
  preview.hidden=false;$('handLabel').textContent='Đang mở video…';$('cameraLabel').textContent='Hủy mở video';
  camVideo.onerror=()=>{if(token===camToken)cameraHelp('Trình duyệt chưa đọc được video này. Hãy chọn một video MP4 hoặc WebM có bàn tay.')};
  try{
    // Reserve playback during the file-picker gesture, then park at frame zero while the model starts.
    await camVideo.play();if(token!==camToken)return;camVideo.pause();camVideo.currentTime=0;
    $('handLabel').textContent='Đang mở mô hình…';await initModel();if(token!==camToken)return;
    camVideo.onended=()=>{if(token===camToken){releaseCamera();notify('Đã phát hết video cử chỉ.')}};
    await camVideo.play();if(token===camToken)startInference('clip');
  }catch{if(token===camToken)cameraHelp('Chưa thể nhận diện từ video này. Hãy dùng trình duyệt có WebGL và chọn video MP4 hoặc WebM.')}
}
// Reopen the exported album locally without remote URLs or permission prompts.
function restoreAlbum(){
  try{
    const src=JSON.parse($('albumData').textContent);
    if(!Array.isArray(src))return;
    for(const data of src.slice(0,MAX_PHOTOS)){
      if(typeof data!=='string'||!/^data:image\/(?:jpeg|webp|png);base64,/i.test(data))continue;
      newPhoto(data);
    }
    if(photos.length)placeAlbum();
  }catch{notify('Chưa đọc được ảnh đã lưu. Hãy thêm ảnh trong Album.')}
}
// Tài nguyên nội tuyến đi kèm trong mọi bản xuất HTML.
baseSprigArt.src='assets/sprigs.webp';
crystalArt.src='assets/crystal-tree.webp';
miniature.src='assets/gifts.webp';
restoreAlbum();
$('chooseClip').onclick=$('guideClip').onclick=()=>$('gestureClip').click();
$('gestureClip').addEventListener('change',e=>{const file=e.target.files[0];e.target.value='';startClip(file)});
$('camera').setAttribute('aria-pressed','false');$('camera').onclick=startCamera;
requestMusic();
const preloadGlobe=()=>painter.prepareGlobe?.();
if(window.requestIdleCallback)window.requestIdleCallback(preloadGlobe,{timeout:2600});
else setTimeout(preloadGlobe,450);
window.addEventListener('pagehide',()=>{away=true;releaseCamera();syncMusic();cancelAnimationFrame(raf);previous=0});
window.addEventListener('pageshow',e=>{away=false;if(e.persisted&&!document.hidden){cancelAnimationFrame(raf);raf=requestAnimationFrame(drawFrame);requestMusic()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(camMode!=='requesting')releaseCamera();syncMusic();cancelAnimationFrame(raf);previous=0}else{cancelAnimationFrame(raf);raf=requestAnimationFrame(drawFrame);requestMusic()}});
raf=requestAnimationFrame(drawFrame);

