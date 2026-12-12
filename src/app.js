'use strict';
const $=id=>document.getElementById(id);
const TAU=Math.PI*2, mix=(a,b,t)=>a+(b-a)*t, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
let seed=25122026;
function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const between=(a,b)=>mix(a,b,random());
const world=$('world');
let scene=$('scene');
let W=0,H=0,S=0,CX=0,BY=0,dpr=1,mobile=false;
let elapsed=0,angle=.38,dragYaw=0,handYaw=0,yaw=.38,spin=0,snowCover=0;
let spread=0,spreadTarget=0,spreadSpeed=0,previous=0,raf=0,focusMix=0;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
function smooth(low,high,value){
  const t=clamp((value-low)/(high-low));return t*t*(3-2*t);
}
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
const flare=makeFlare();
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

// A branch texture is rooted at its left edge. Each spray carries its own matching layer of powder.
function spruce(variant){
  const [canvas,g]=surface(272,176),[snow,s]=surface(272,176);
  const colors=variant%2?['#022326','#064239','#095a45','#0e7957','#289a69','#66c69b','#b5eac7']:['#041e29','#053637','#07534a','#0a6d56','#258263','#50ac87','#b2e9c9'];
  const curl=between(-13,9);
  const height=x=>87+Math.sin((x-15)/235*Math.PI)*12+curl*x/250;
  g.lineCap='round';s.lineCap='round';
  // Interior needles absorb light. The sparse tips catch light from the sky.
  for(let layer=0;layer<3;layer++){
    const count=[25,19,13][layer];
    for(let i=0;i<count;i++){
      const t=(i+.45)/count,x=9+196*t,y=height(x);
      const sign=i%2?1:-1;
      const side=(1-.56*t)*between(38,69)*sign*(1-.27*layer);
      const dx=(1-.46*t)*between(49,93);
      const tipX=x+dx,tipY=y+side;
      const depth=layer+random()*.8;
      line(g,x,y,tipX,tipY,colors[Math.floor(depth*.69)],4.8);
      for(let n=0;n<54;n++){
        const v=random(),ax=x+dx*v,ay=y+side*v;
        const len=between(9,26)*(1-.37*v);
        const tilt=Math.atan2(side,dx)+(n%2?1:-1)*between(.14,1.14);
        const ex=ax+len*Math.cos(tilt),ey=ay+len*Math.sin(tilt);
        const tone=clamp(Math.floor(depth*.83+between(-1.55,1.58)+v*1.9),0,6);
        line(g,ax,ay,ex,ey,colors[tone],between(1,2.5));
        if(tone>3)line(g,mix(ax,ex,.56),mix(ay,ey,.56),ex,ey,colors[Math.min(6,tone+1)],.75);
      }
      if((side<0||layer===2)&&random()>.18){
        for(let j=0;j<12;j++){
          const v=.14+j*.069,ax=x+dx*v,ay=y+side*v-3;
          const rx=between(7,14)*(1.25-.56*v);
          oval(s,ax,ay+3,rx*1.09,rx*.67,'#6695ac',side*.008);
          oval(s,ax,ay-1,rx,rx*.62,layer===2?'#d8eff8':'#a0cddc',side*.008);
          oval(s,ax,ay-4,rx*.78,rx*.4,layer===2?'#fffefa':'#dff9ff',side*.008);
        }
      }
    }
  }
  return {dry:pack(canvas),snow:pack(snow)};
}
const sprays=Array.from({length:9},(_,i)=>spruce(i));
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
  // Snow gathers in low drifts over the spreading roots.
  for(let i=0;i<7;i++){
    const x=32+i*29,y=310+Math.sin(i*2.13)*4;
    oval(g,x,y+5,30,10,'#3c526d');
    oval(g,x,y+1,30,10,'#a6c6dd');oval(g,x,y-3,27,7,i%2?'#d5e7f2':'#f9f5e9');
  }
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

// One atlas and one instanced draw per frame keep the camera and animation independent.
function gpuPainter(gl){
  const vertex=`#version 300 es
    precision highp float;
    layout(location=0) in vec4 rect;
    layout(location=1) in vec4 tile;
    layout(location=2) in vec4 style;
    uniform vec2 screenSize;
    out vec2 uv;
    out vec3 light;
    void main() {
      vec2 pos=vec2(float(gl_VertexID & 1),float(gl_VertexID >> 1));
      float c=cos(style.x),s=sin(style.x);
      vec2 px=rect.xy+mat2(c,s,-s,c)*((pos-.5)*rect.zw);
      gl_Position=vec4((px/screenSize-.5)*vec2(2.,-2.),0.,1.);
      uv=(tile.xy+pos*tile.zw)/2048.;
      light=style.yzw;
    }`;
  const fragment=`#version 300 es
    precision highp float;
    uniform sampler2D sheet;
    in vec2 uv;
    in vec3 light;
    out vec4 color;
    void main() {
      vec4 texel=texture(sheet,uv);
      vec3 tint=vec3(1.+light.z*.32,1.,1.-light.z*.35);
      color=vec4(texel.rgb*tint*light.y,texel.a)*light.x;
    }`;
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const viewport=gl.getUniformLocation(program,'screenSize');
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
  let offset=0;
  function flush(){
    gl.bufferSubData(gl.ARRAY_BUFFER,0,instance,0,offset);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,offset/12);offset=0;
  }
  return {
    begin(){
      gl.viewport(0,0,scene.width,scene.height);gl.uniform2f(viewport,W,H);
      gl.clear(gl.COLOR_BUFFER_BIT);offset=0;
    },
    stamp(tile,x,y,w,h=w,rotation=0,alpha=1,value=1,heat=0){
      if(alpha<=.004)return;
      if(offset>=instance.length)flush();
      instance[offset++]=x;instance[offset++]=y;instance[offset++]=w;instance[offset++]=h;
      instance[offset++]=tile.x;instance[offset++]=tile.y;instance[offset++]=tile.w;instance[offset++]=tile.h;
      instance[offset++]=rotation;instance[offset++]=clamp(alpha);instance[offset++]=value;instance[offset++]=heat;
    },
    refresh(){
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    finish:flush
  };
}
function canvasPainter(){
  const ctx=scene.getContext('2d',{alpha:true});
  const [layer,buffer]=surface(1);
  let lastAngle=Infinity,lastPitch=Infinity;
  function stampOn(target,tile,x,y,w,h=w,rotation=0,alpha=1,value=1){
    if(alpha<=.004)return;
    const c=Math.cos(rotation)*dpr,s=Math.sin(rotation)*dpr;
    target.setTransform(c,s,-s,c,x*dpr,y*dpr);
    target.globalAlpha=clamp(alpha*Math.min(1,value+.11));
    target.drawImage(atlas,tile.x,tile.y,tile.w,tile.h,-w*.5,-h*.5,w,h);
  }
  const brush={stamp(tile,x,y,w,h,angle,opacity,level){
    stampOn(buffer,tile,x-CX+S*.46,y-BY+S*1.09,w,h,angle,opacity,level);
  }};
  return {
    begin(){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H)},
    stamp(tile,x,y,w,h,rotation,alpha,value){stampOn(ctx,tile,x,y,w,h,rotation,alpha,value)},
    foliage(){
      // A still tree reuses its foliage surface. Lights, gifts and snowflakes remain live.
      const w=Math.ceil(S*dpr*.92),h=Math.ceil(S*dpr*1.16);
      const changed=layer.width!==w||layer.height!==h;
      if(changed||Math.abs(lastPitch-pitch)>.003||Math.abs(lastAngle-angle)>.007){
        if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h}
        buffer.setTransform(1,0,0,1,0,0);buffer.clearRect(0,0,w,h);
        renderSprays(1,brush);
        lastAngle=angle;lastPitch=pitch;
      }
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
  painter.stamp(tile,(a+x)*.5,(b+y)*.5,Math.hypot(dx,dy)*1.34,width,Math.atan2(dy,dx),alpha);
}

const branches=[],gifts=[],ornaments=[],lamps=[],beads=[],flakes=[],treeDust=[];
const evergreen={heat:.06,glow:jade,colors:[pine,mint,blue,white,mint,cream]};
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
  const b={start,tip,span:.047+.070*t,offset:random()*.31,t,inner,depth:0,
    texture:sprays[Math.floor(random()*sprays.length)],strength:between(.83,1.17),phase:between(0,TAU)};
  branches.push(b);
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
  const t=(level+.5)/rowCounts.length,y=-.974+.813*t;
  const count=8+Math.round(21*t);
  const phase=level*2.39996+.32*Math.sin(level*1.59);
  const giftCount=rowCounts[level],giftStep=count/giftCount;
  const hooks=new Set(Array.from({length:giftCount},(_,j)=>Math.floor((j+.3)*giftStep)));
  for(let j=0;j<count;j++){
    const a=phase+TAU*j/count+between(-.053,.053);
    const radius=radiusAt(t)*between(.912,1.044)*(level%3===0?.954:1);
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
    const t=.058+row*.155+.060*Math.sin(i/count*Math.PI*4)**2+.037*Math.sin(a+row);
    const p=polar(radiusAt(t)*1.013,a,-.989+.817*t);
    const size=between(.0025,.0043);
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
let cYaw=1,sYaw=0,orbRadius=1,orbY=0;
let turnX=0,turnY=0,flyX=0,flyY=0,lastHandYaw=0;
const axis=[0,0,0,1],matrix=new Float32Array(9);
// Accumulate rotations about screen axes so a horizontal drag always feels horizontal.
function turnBall(dx,dy){
  const arc=Math.hypot(dx,dy),f=arc?Math.sin(arc*.5)/arc:0;
  const a=-dy*f,b=dx*f,c=Math.cos(arc*.5);
  const [u,v,t,r]=axis;
  const x=c*u+a*r+b*t,y=c*v-a*t+b*r,z=c*t+a*v-b*u,w=c*r-a*u-b*v;
  const norm=Math.hypot(x,y,z,w);
  axis[0]=x/norm;axis[1]=y/norm;axis[2]=z/norm;axis[3]=w/norm;
  matrix[0]=1-2*(y*y+z*z);matrix[1]=2*(x*y-z*w);matrix[2]=2*(x*z+y*w);
  matrix[3]=2*(x*y+z*w);matrix[4]=1-2*(x*x+z*z);matrix[5]=2*(y*z-x*w);
  matrix[6]=2*(x*z-y*w);matrix[7]=2*(y*z+x*w);matrix[8]=1-2*(x*x+y*y);
}
function orbit(dt){
  if(spreadTarget){
    const idle=!touches.size&&!reduced.matches;
    if(idle){
      turnX+=(flyX+.139)*dt;turnY+=flyY*dt;
      flyX*=Math.exp(-dt*3.8);flyY*=Math.exp(-dt*3.8);
    }
    turnX+=handYaw-lastHandYaw;
    const amount=reduced.matches?1:1-Math.exp(-dt*21);
    turnBall(turnX*amount,turnY*amount);
    turnX*=1-amount;turnY*=1-amount;
  }else{turnX=turnY=flyX=flyY=0}
  lastHandYaw=handYaw;
}
function project(x,y,z){
  const depth=z*cYaw-x*sYaw;
  return {x:CX+S*(x*cYaw+z*sYaw),y:BY+S*(y+depth*pitch),z:depth};
}
function shifted(o){
  if(!spread)return project(o.x,o.y,o.z);
  const {x,y,z}=o.cl,m=matrix;
  const rx=x*m[0]+y*m[1]+z*m[2],ry=x*m[3]+y*m[4]+z*m[5],rz=x*m[6]+y*m[7]+z*m[8];
  const tx=CX+rx*orbRadius,ty=orbY+ry*orbRadius;
  if(spread===1)return {x:tx,y:ty,z:rz};
  const src=project(o.x,o.y,o.z),p=smooth(o.delay,1,spread),arc=4*p*(1-p);
  // Limit the tangential drift near the silhouette on narrow screens.
  const sway=arc*orbRadius*o.curl*(1-Math.abs(rx));
  return {x:mix(src.x,tx,p)+sway,y:mix(src.y,ty,p)-arc*orbRadius*(.1+o.curl)*(1-Math.abs(ry)),z:mix(src.z,rz,p)};
}
let pitch=.132,targetPitch=.132,drifting=true;
let opening=0,flareTime=0;
const lightSets=[
  {name:'Vàng ấm',colors:[honey,honey,warm,honey,warm,honey,jade]},
  {name:'Đa sắc',colors:[ruby,honey,jade,iceGlow,ruby,warm,jade]},
  {name:'Băng tuyết',colors:[pearl,iceGlow,iceGlow,pearl,jade]}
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
  if(opening<1)opening=1;
}
$('replay').onclick=()=>{
  $('guideDialog').close();setMode('tree');
  spread=spreadSpeed=spin=dragYaw=handYaw=elapsed=opening=0;
  drifting=true;targetPitch=pitch=.132;yaw=.38;previous=0;
};
function reveal(y){
  return opening===1?1:smooth(.06,.47,opening+clamp(y,-1,0)*.46);
}
function openingDust(){
  if(opening===1)return;
  for(const o of treeDust){
    if(mobile&&o.tone%2===0)continue;
    const t=smooth(o.delay*.71,.38+o.delay-.37*o.y,opening);
    if(t>.995)continue;
    const fade=smooth(0,.11,t)*(1-smooth(.67,1,t));
    const orbit=o.phase+2.65*t;
    const w=1-t;
    const p=project(o.x+Math.cos(orbit)*w*(.18+.68*o.delay*4),
      o.y+(.18+(o.cl.y*.57-.51)*.86)*w-.13*Math.sin(t*Math.PI),
      o.z+w*Math.sin(orbit)*.55);
    const size=Math.max(.85,S*o.size)*(1+.27*p.z);
    const strength=fade*(mobile?smooth(154,206,p.y):smooth(W*.34,W*.46,p.x));
    const tint=o.tone%3===0?warm:evergreen.glow;
    if(o.tone%2)painter.stamp(tint,p.x,p.y,size*8,undefined,0,strength*.68);
    painter.stamp(o.tone%3===0?cream:white,p.x,p.y,size*1.5,undefined,0,strength);
  }
}

function renderSnow(){
  const count=mobile?125:flakes.length;
  for(let i=0;i<count;i++){
    const f=flakes[i],k=f.depth;
    const x=(f.u*W+elapsed*(4+6*k)+19*Math.sin(elapsed*.34+f.phase)+26)%(W+52)-26;
    const y=(f.v*H+elapsed*(6+27*k))%(H+30)-15;
    const alpha=(.19+.57*k)*(.8+.2*Math.sin(f.phase+elapsed));
    if(k>.906)painter.stamp(fog,x,y,6+13*(k-.9)*10,undefined,0,alpha*.57);
    else painter.stamp(i%5?white:blue,x,y,.91+2.35*k,undefined,0,alpha);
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
miniature.src='assets/gifts.webp';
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
  // A few spruce tips and berries where the snow meets the roots.
  for(const sign of [-1,1]){
    for(let i=0;i<3;i++){
      const u=sign*(.021+.008*i);
      painter.stamp(sprays[2*i+1].dry,CX+S*u,BY,.051*S,.022*S,
        (sign===1?0:Math.PI)-sign*(.16+.31*i),opacity,.88);
    }
    for(let i=0;i<3;i++){
      const w=.010*S;
      painter.stamp(baubles[0],CX+S*sign*(.020+i*.007),BY+(.001-(i%2)*.006)*S,w,w,0,opacity);
    }
  }
  for(let i=0;i<friends.length;i++){
    const tile=friends[i],side=i?1:-1;
    const h=S*(i?.161:.166),w=h*tile.w/tile.h;
    const x=CX+S*(side*.178+slide),floor=BY+S*(.031+side*.003*Math.sin(angle));
    const y=floor-h*.5;
    painter.stamp(softBlack,x,floor-.011*S,w*1.48,h*.29,0,opacity*.98);
    painter.stamp(honey,x,y,w*1.19,h*1.24,0,opacity*.22);
    painter.stamp(tile,x,y,w,h,0,opacity);
    const glintX=x+w*(i?-.23:.234),glintY=y+h*(i?.36:-.064);
    lightAt({x:glintX,y:glintY},Math.max(1.3,S*(i?.003:.0044)),1.41+i*1.26,opacity);
    const id=i?3:0;
    if(hoveredGift===id)painter.stamp(flare,glintX,glintY,h*.52,undefined,.22,opacity);
    if(opacity>.7)giftHits.push({id,x,y,size:h*1.14,sin:0,cos:1});
  }
}
function growTree(solid){
  if(!solid)return;
  const foot=solid*reveal(0);
  painter.stamp(softBlack,CX,BY+S*.013,S*.90,S*.12,0,foot*.75);
  painter.stamp(warm,CX,BY+.005*S,S*.48,S*.094,0,foot*.24);
  painter.stamp(softBlack,CX,BY+S*.008,S*.29,S*.046,0,foot*.94);
  painter.stamp(trunk,CX,BY-S*.0845,S*.146,S*.213,0,foot);
  if(solid===1&&opening===1&&painter.foliage){
    painter.foliage();return;
  }
  renderSprays(solid,painter);
}
function renderSprays(solid,brush){
  // A denser interior spine keeps the star seated in the crown, even from above.
  for(let i=0;i<26;i++){
    const t=i/25,cy=-.963+.777*t,ww=.038+.33*t;
    const a=solid*reveal(cy);
    const twist=Math.sin(angle*2+3*i);
    const x=CX+twist*S*ww*.036,y=BY+S*cy;
    const tile=sprays[i%sprays.length];
    brush.stamp(tile.dry,x,y,S*(.085+.084*t),S*ww,-Math.PI/2+.06*twist,a,.60);
    if(i<6){
      for(const sign of [-1,1]){
        const r=-Math.PI*.5+sign*(.54+i*.068);
        brush.stamp(tile.dry,x+sign*S*ww*.32,y,S*.068,S*.037,r,a,.82);
        if(snowCover>0)brush.stamp(tile.snow,x+sign*S*ww*.32,y-S*.003,S*.068,S*.037,r,a*snowCover*.87,.88);
      }
    }
  }
  // Drooping inner branches soften the junction between the crown and the trunk.
  for(let i=0;i<11;i++){
    const t=(i-5)/5,turn=.025*Math.sin(angle*2+i);
    const x=CX+S*(.089*t+turn*.24),y=BY-S*(.140+.027*t*t+turn*.095);
    const tilt=Math.PI/2-t*.92+turn;
    const tile=sprays[(i*5)%sprays.length],a=solid*reveal(-.14);
    brush.stamp(tile.dry,x,y,.114*S,.065*S,tilt,a,.74,evergreen.heat);
    if(snowCover>.05)brush.stamp(tile.snow,x,y-.003*S,.114*S,.065*S,tilt,a*snowCover*.86,.84);
  }
  for(const b of branches)b.depth=b.tip.z*cYaw-b.tip.x*sYaw;
  branches.sort((a,b)=>a.depth-b.depth);
  for(const b of branches){
    const base=project(b.start.x,b.start.y,b.start.z);
    const tip=project(b.tip.x,b.tip.y,b.tip.z);
    const wind=.0018*S*Math.sin(elapsed*1.17+b.phase);
    const dx=tip.x-base.x,dy=tip.y-base.y+wind;
    const tilt=Math.atan2(dy,dx);
    const w=Math.hypot(dx,dy)*1.14,h=b.span*S*(1.06+.16*Math.cos(tilt*2));
    const x=base.x+dx*.517,y=base.y+dy*.517;
    const brightness=b.strength*(b.inner?.52:.76+.47*smooth(-.10,.18,b.depth));
    const a=solid*reveal(b.tip.y)*(1-.35*smooth(.02,.39,spread));
    brush.stamp(b.texture.dry,x,y,w,h,tilt,a,brightness,evergreen.heat);
    if(snowCover>b.offset){
      const snow=smooth(b.offset,1,snowCover);
      brush.stamp(b.texture.snow,x,y-S*.004,w,h,tilt,a*snow,Math.min(1,brightness));
    }
  }
}
function lightAt(p,sz,phase,amount,accent=false){
  const pulse=blink.checked ? .5+.5*Math.cos(lampTime*(2.34+.64*Math.sin(phase))+phase*4):.81;
  const bright=blink.checked ? pulse**3 : .38;
  const colors=lightSets[lightIndex].colors;
  const hue=accent&&lightIndex===0?evergreen.glow:colors[Math.floor(phase*13)%colors.length];

  const pulseSize=sz*(1+.17*flareTime)*(lightIndex===0?12.8:15.2+snowCover*2)*(.81+bright*.55)*(1-.45*spread);
  painter.stamp(bulbTextures.get(hue),p.x,p.y,pulseSize,undefined,0,amount*(blink.checked?.21+.79*smooth(.045,.89,pulse):.95));
  if(bright>.38&&phase<2.6)painter.stamp(flare,p.x,p.y,sz*9,sz*9,.1*phase,amount*bright*.95);
}
function illuminate(dust,solid){
  let prev=null,prevRow=-1;
  for(const bead of beads){
    const p=shifted(bead);
    const strength=mix(smooth(-.035,.012,p.z),.75+.28*p.z,dust)*reveal(bead.y-.078);
    if(strength>.005){
      if(prev&&prevRow===bead.row&&solid>.05){
        strand(prev.x,prev.y,p.x,p.y,Math.max(.85,S*.0021),gold,strength*solid*.81);
      }
      const sz=Math.max(.98,bead.size*S);
      if(bead.beacon)lightAt(p,sz*1.28,bead.phase,strength);
      else painter.stamp(cream,p.x,p.y,sz*1.22,undefined,0,strength*(blink.checked?.68+.31*Math.sin(bead.phase+lampTime*2.6):.87));
    }
    prev=p;prevRow=bead.row;
  }
  for(const o of lamps){
    const p=shifted(o),a=mix(smooth(-.044,.018,p.z),.75+.28*p.z,dust)*reveal(o.y-.064);
    if(a>.005)lightAt(p,Math.max(1.68,S*o.size*1.15),o.phase,a,o.accent);
  }
}
function showStar(solid){
  const y=BY-S*1.009,k=1+.048*Math.sin(elapsed*2.2);
  painter.stamp(honey,CX,y,S*.396*k,undefined,0,solid*.54);
  painter.stamp(warm,CX,y,S*.203*k,undefined,0,solid*.96);
  painter.stamp(star,CX,y,.108*S,undefined,.032*Math.sin(angle*3),solid);
  painter.stamp(flare,CX,y,S*.217*k,S*.249*k,elapsed*.08,solid*.77);
  painter.stamp(white,CX,y,.010*S,undefined,0,solid);
}
function scatter(dust){
  if(!dust)return;
  const tint=lightIndex===1?ruby:lightIndex===2?iceGlow:jade;
  painter.stamp(softBlack,CX,orbY,orbRadius*2.44,undefined,0,.84*dust);
  painter.stamp(tint,CX,orbY,orbRadius*2.2,undefined,0,.145*dust);
  const colors=evergreen.colors;
  for(const o of treeDust){
    if(frameCost>48&&o.tone===1)continue;
    const p=shifted(o);
    const wave=.5+.5*Math.cos(elapsed*1.27+o.phase*3);
    const size=Math.max(1,S*o.size)*(1+.53*p.z)*(.89+.51*wave);
    const edge=spread*smooth(.764,.975,((p.x-CX)**2+(p.y-orbY)**2)/(orbRadius*orbRadius));
    const a=dust*(.58+.42*wave)*(.95+.24*p.z+.38*edge);
    let tile=colors[o.tone];
    if(o.kind==='wood')tile=o.tone%2?bronze:gold;
    else if(o.kind==='parcel')tile=o.tone%2?scarlet:cream;
    else if(o.kind==='star')tile=o.tone%2?white:cream;
    else if(o.phase<snowCover*3)tile=blue;
    if(o.tone===2)painter.stamp(o.kind==='leaf'?evergreen.glow:warm,p.x,p.y,size*6,undefined,0,a*.44);
    if(edge>.1&&o.tone%2===0)painter.stamp(iceGlow,p.x,p.y,size*6.8,undefined,0,a*.52*edge);
    painter.stamp(tile,p.x,p.y,size*(1+.43*edge),undefined,0,a);
  }
}
const inks=[scarlet,mint,gold,blue,cream,scarlet];
function drawDecorations(front,dust,solid){
  for(const o of decorations){
    const p=o.p;
    if((p.z>=0)!==front)continue;
    const gift=o.gift;
    const swing=(.076*Math.sin(o.phase+elapsed*.91)+.034*Math.sin(elapsed*.48+o.phase*3)+spin*.019)*(1-spread);
    const depth=1+clamp(p.z,-.4,.4)*.28;
    const selected=gift&&hoveredGift===o.id;
    const k=mix(o.size*S*depth*(gift?1.15:1),orbRadius*(gift?.087:.047)*depth,spread)*(selected?1.18:1);
    const x=p.x+(gift?Math.sin(swing)*o.drop*S:0),y=p.y;
    const hitSize=mix(k,Math.max(17,k*1.24),spread);
    if(gift&&(front||spread>.25)&&reveal(o.y)>.35){
      giftHits.push({id:o.id,x,y,size:hitSize,sin:Math.sin(swing),cos:Math.cos(swing)});
      if(selected){
        painter.stamp(warm,x,y,k*2.5,undefined,0,.84);
        painter.stamp(flare,x+k*.38,y-k*.4,k*.75,undefined,.22,.99);
      }
    }
    if(solid>.002){
      const alpha=solid*(front?1:.78)*reveal(o.y);
      if(gift){
        const anchor=project(o.anchor.x,o.anchor.y,o.anchor.z);
        const sx=mix(anchor.x,x,spread),sy=mix(anchor.y,y-k*.37,spread);
        strand(sx,sy,x-k*.25*Math.sin(swing),y-k*.24,Math.max(1.1,.0024*S),cream,alpha);
        painter.stamp(cream,sx,sy,Math.max(2,.004*S),undefined,0,alpha);
      }
      painter.stamp(softBlack,x+1,y+.14*k,k*1.6,k*1.5,0,.78*alpha);
      painter.stamp(gift?boxes[o.color]:baubles[o.color],x,y,k,k*(gift?1:1.125),swing,alpha);
      const specular=Math.max(0,Math.sin(o.phase*4.7+elapsed*1.4))**9;
      if(specular>.12)painter.stamp(flare,x-k*.19,y-k*.235,k*.67,undefined,.36,specular*alpha);
    }
    if(!dust)continue;
    if(gift){
      painter.stamp(honey,x,y,k*1.98,undefined,0,.65*dust);
      painter.stamp(cream,x,y,Math.max(3,k*.15),undefined,0,dust);
      painter.stamp(flare,x,y,Math.max(16,k*1.02),undefined,o.phase+elapsed*.19,dust);
    }
    const travel=mix(k*.32,Math.min(k*.8,orbRadius*(gift?.051:.035)),spread);
    for(const f of o.pieces){
      const wave=Math.sin(elapsed+f.phase);
      const fx=x+(f.dx+wave*.19)*travel;
      const fy=y+(f.dy+Math.cos(elapsed*.84+f.phase)*.2)*travel;
      const size=clamp(orbRadius*.0051,.93,2.5)*f.size*(1+.29*p.z);
      painter.stamp(f.phase<2?inks[o.color]:f.phase<4?cream:white,fx,fy,size,undefined,0,dust*(.72+.21*p.z+.18*wave));
    }
  }
}
let quality=1,frameCost=16.7,qualityBudget=0;
function resize(){
  const b=world.getBoundingClientRect();W=b.width;H=b.height;mobile=W<=760;
  dpr=Math.min(window.devicePixelRatio||1,2,Math.sqrt(3600000/(W*H)))*quality;
  scene.width=Math.round(W*dpr);scene.height=Math.round(H*dpr);
}
new ResizeObserver(resize).observe(world);resize();
function frameLayout(){
  const free=mobile?Math.min(W*1.108,(H-331)*.891):Math.min(H*.657,W*.566,1100);
  const centered=Math.min(H*.826,W*1.12);
  S=mix(free,centered,focusMix);
  CX=W*mix(mobile?.5:.692,.5,focusMix);
  BY=mix(mobile?(H-176+174+free*1.03)*.5:(H+free*1.016)*.5,H*.5+centered*.483,focusMix);
  orbY=H*.5;
  const freeRadius=mobile?Math.min(W*.5,H*.5-166):Math.min(W*.255,H*.5-clamp(.127*H,78,140),590);
  const space=mix(freeRadius,Math.min(W,H)*.5,focusMix);
  orbRadius=Math.max(42,space-Math.max(13,space*.08));
}
function drawFrame(now){
  const duration=previous?now-previous:16.67;previous=now;
  const dt=clamp(duration*.001,0,.17);
  if(duration>0&&duration<1400&&!reduced.matches){
    frameCost=mix(frameCost,Math.min(140,duration),.09);qualityBudget+=Math.min(.16,duration*.001);
    if(quality<=.72&&frameCost>53&&!painter.foliage){
      painter=useCanvas();
      quality=.90;qualityBudget=0;frameCost=23;resize();
    }
    if(qualityBudget>2.25){
      const floor=painter.foliage?.88:.72;
      const target=frameCost>32?Math.max(floor,quality-.14):frameCost<19?Math.min(1,quality+.07):quality;
      if(Math.abs(target-quality)>.01){quality=target;resize()}
      qualityBudget=0;
    }
  }
  if(!reduced.matches)elapsed+=dt;
  if(blink.checked)lampTime+=dt*blinkRate;
  opening=reduced.matches?1:Math.min(1,opening+Math.max(0,duration)/3950);
  flareTime=Math.max(0,flareTime-dt);
  const delta=spread-spreadTarget,rate=6.5,decay=Math.exp(-rate*dt),slope=spreadSpeed+rate*delta;
  spread=clamp(spreadTarget+(delta+slope*dt)*decay);spreadSpeed=(spreadSpeed-rate*slope*dt)*decay;
  if(reduced.matches||(Math.abs(spread-spreadTarget)<.001&&Math.abs(spreadSpeed)<.012)){
    spread=spreadTarget;spreadSpeed=0;
  }
  const targetFocus=world.classList.contains('immersive')?1:0;
  focusMix=mix(focusMix,targetFocus,reduced.matches?1:1-Math.exp(-dt*6.3));
  frameLayout();
  if(!touches.size&&Math.abs(spin)>.001){dragYaw+=spin*dt;spin*=Math.exp(-dt*4.5)}
  yaw=mix(yaw,.38+dragYaw+handYaw,reduced.matches?1:1-Math.exp(-dt*12.7));
  if(drifting)dragYaw+=reduced.matches?0:dt*.032;
  pitch=mix(pitch,targetPitch,reduced.matches?1:1-Math.exp(-dt*11));
  angle=yaw;snowCover=smooth(.043,1.02,1-Math.cos(angle-.38));
  cYaw=Math.cos(angle);sYaw=Math.sin(angle);orbit(dt);
  const solid=1-smooth(.025,.47,spread),dust=smooth(.025,.39,spread);
  painter.begin();giftHits.length=0;
  for(const o of decorations)o.p=shifted(o);
  decorations.sort((a,b)=>a.p.z-b.p.z);
  drawDecorations(false,dust,solid);growTree(solid);scatter(dust);illuminate(dust,solid);
  drawDecorations(true,dust,solid);
  atTheFoot(solid);
  if(opening<1)openingDust();
  const starAlpha=solid*smooth(.83,.965,opening);
  if(starAlpha>.001){
    showStar(starAlpha);
    const glint=smooth(.83,.92,opening)*(1-smooth(.92,1,opening));
    if(glint>0)painter.stamp(flare,CX,BY-S*1.009,S*.65,S*.54,.56,glint);
  }
  renderSnow();painter.finish();
  raf=requestAnimationFrame(drawFrame);
}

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
  spreadTarget=n==='burst'?1:0;
  world.classList.toggle('inBurst',!!spreadTarget);
  $('intro').innerHTML=spreadTarget?'Kéo theo mọi hướng để xoay quả cầu.<br>Chạm vào đốm sáng vàng để mở lời chúc.':treeHint;
  $('tree').setAttribute('aria-pressed',String(!spreadTarget));
  $('burst').setAttribute('aria-pressed',String(!!spreadTarget));
  finishOpening();
  if(!spreadTarget){hoveredGift=null;giftHits.length=0;}
  $('announcement').textContent=spreadTarget?'Đã bung hạt. Chạm cụm sáng có tâm vàng để đọc lời chúc.':'Đã tụ thành cây thông';
}
function hitGift(x,y,padding=7){
  // Use the projected box or spark cluster. The nearer gift wins when targets overlap.
  let closest=null,slop=Infinity;
  for(let n=giftHits.length-1;n>=0;n--){
    const h=giftHits[n],dx=x-h.x,dy=y-h.y;
    const u=dx*h.cos+dy*h.sin,v=-dx*h.sin+dy*h.cos;
    const dist=Math.hypot(Math.max(0,Math.abs(u)-h.size*.39),Math.max(0,Math.abs(v)-h.size*.39));
    if(dist===0)return h.id;
    if(dist<=padding&&dist<slop){closest=h.id;slop=dist;}
  }
  return closest
}
const touches=new Map();
let pairDistance=null,ignoreClicksUntil=0;
function separation(){const [a,b]=touches.values();return Math.hypot(a.x-b.x,a.y-b.y)}
function localPoint(e){const b=scene.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top}}
function onStage(target){return target===world||target===$('sceneArea')}
world.addEventListener('pointerdown',e=>{
  if(e.button!==0||!onStage(e.target))return;
  const {x,y}=localPoint(e);
  finishOpening();spin=flyX=flyY=0;
  touches.set(e.pointerId,{x,y,startX:x,startY:y,yaw:dragYaw,pitch:targetPitch,lastX:x,lastY:y,time:e.timeStamp,velocity:0,vertical:0,moved:false,pair:false,gift:hitGift(x,y)});
  if(typeof e.target.setPointerCapture==='function')e.target.setPointerCapture(e.pointerId);
  if(touches.size>=2){
    for(const p of touches.values())p.pair=true;
    if(touches.size===2)pairDistance=separation();
    hoveredGift=null;
  }
});
world.addEventListener('pointermove',e=>{
  const {x,y}=localPoint(e),p=touches.get(e.pointerId);
  if(!p){
    if(e.pointerType==='mouse'){hoveredGift=onStage(e.target)?hitGift(x,y):null;$('sceneArea').style.cursor=hoveredGift===null?'grab':'pointer';}
    return;
  }
  p.x=x;p.y=y;
  if(touches.size===2){
    const distance=separation();
    const slack=Math.max(18,pairDistance*.15);
    if(!spreadTarget&&distance>pairDistance+slack){setMode('burst');pairDistance=distance;}
    else if(spreadTarget&&distance<pairDistance-slack){setMode('tree');pairDistance=distance;}
    else pairDistance=spreadTarget?Math.max(distance,pairDistance):Math.min(distance,pairDistance);
  }else if(touches.size===1&&!p.pair){
    if(Math.hypot(x-p.startX,y-p.startY)>7)p.moved=true;
    if(p.moved){
      hoveredGift=null;drifting=false;
      if(spreadTarget){
        const step=Math.max(12,e.timeStamp-p.time),scale=1.42/orbRadius;
        const dx=(x-p.lastX)*scale,dy=(y-p.lastY)*scale;
        turnX+=dx;turnY+=dy;
        p.velocity=mix(p.velocity,clamp(dx*1000/step,-6,6),.4);
        p.vertical=mix(p.vertical,clamp(dy*1000/step,-6,6),.4);
        p.time=e.timeStamp;p.lastX=x;p.lastY=y;
        return;
      }
      const scale=4.25/Math.max(S,200);
      const velocity=clamp((x-p.lastX)*scale*1000/Math.max(12,e.timeStamp-p.time),-5.8,5.8);
      p.velocity=mix(p.velocity,velocity,.45);p.time=e.timeStamp;p.lastX=x;
      dragYaw=p.yaw+(x-p.startX)*scale;
      targetPitch=clamp(p.pitch+(y-p.startY)/S*.78,-.11,.26);
    }
  }
});
function finishPointer(e){
  const p=touches.get(e.pointerId);if(!p)return;
  touches.delete(e.pointerId);
  if(p.moved&&!p.pair&&!reduced.matches&&e.type==='pointerup'&&e.timeStamp-p.time<100){
    if(spreadTarget){flyX=p.velocity;flyY=p.vertical}else spin=p.velocity;
  }
  pairDistance=touches.size===2?separation():null;
  if(p.pair||p.moved)ignoreClicksUntil=performance.now()+380;
  if(e.type==='pointerup'&&!p.pair&&!p.moved){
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
  if(e.key==='Escape'){setFocus(false);return}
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
titleClock();setInterval(titleClock,1000);

// “We Wish You a Merry Christmas”, nhịp 3/4. Trình duyệt tự tổng hợp
// chuông, giai điệu và bè trầm, kể cả khi thiết bị đang ngoại tuyến.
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
    scoreTime=(audioCtx.currentTime-startTime)%period;
    for(const o of activeVoices){try{o.stop();}catch{}}
  }
  if(reset)scoreTime=0;
}
function playMusic(){
  if(!audioOn||document.hidden||scheduler!==undefined)return;
  startTime=audioCtx.currentTime+.045-scoreTime;lastScheduled=scoreTime;
  planMusic();scheduler=setInterval(planMusic,84);
}
async function toggleMusic(){
  const button=$('music');button.disabled=true;
  try{
    if(!audioOn){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)throw Error('Web Audio');
      if(!audioCtx){
        audioCtx=new Audio();master=audioCtx.createGain();master.gain.value=.73;
        const limiter=audioCtx.createDynamicsCompressor();master.connect(limiter);limiter.connect(audioCtx.destination);
      }
      await audioCtx.resume();audioOn=true;playMusic();
    }else{audioOn=false;haltMusic();}
    button.setAttribute('aria-pressed',String(audioOn));$('musicLabel').textContent=audioOn?'Tắt nhạc':'Bật nhạc';
  }catch{notify('Trình duyệt chưa phát được nhạc.');$('musicLabel').textContent='Thử bật lại';}
  finally{button.disabled=false;}
}

let model=null,loadingModel=null,media=null,camMode='off',camToken=0,camLoop=0,frameTime=-1,lastInference=-1000;
let candidate='none',candidateAt=0,committed='none',lastSeen=0,pointerX=null,pointerY=null;
const preview=$('viewfinder'),camVideo=$('inputVideo'),overlay=$('bones').getContext('2d');
const chains=[[0,1,2,3,4],[0,5,6,7,8],[5,9,13,17,0],[9,10,11,12],[13,14,15,16],[17,18,19,20]];
async function bytes(id){
  const source=$('bin-'+id);
  const encoded=source.textContent.trim();
  let packed;
  if(encoded){
    const padding=encoded.endsWith('==')?2:encoded.endsWith('=')?1:0;
    packed=new Uint8Array(encoded.length/4*3-padding);
    for(let start=0,offset=0;start<encoded.length;start+=65536){
      const block=atob(encoded.slice(start,start+65536));
      for(let i=0;i<block.length;i++)packed[offset++]=block.charCodeAt(i);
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
function classify(points,worldPoints,aspect){
  const p=worldPoints?.length===21?worldPoints:points.map(k=>({x:k.x*aspect,y:k.y,z:k.z*aspect}));const span=Math.max(.0001,dist(p[5],p[17]));
  let extended=0;
  for(const base of [5,9,13,17])if(straight(p[base],p[base+1],p[base+3])>.46&&dist(p[0],p[base+3])>1.10*dist(p[0],p[base+1]))extended++;
  const pinch=dist(p[4],p[8])/span;
  // A fist also brings several fingertips together; the index fingertip must project away from the palm to select.
  const indexReach=dist(p[0],p[8])/Math.max(.001,dist(p[0],p[5]));
  if(pinch<(committed==='pinch'?.39:.30)&&(extended>=1||indexReach>1.12))return 'pinch';
  if(extended>=3&&pinch>.4)return 'open';
  const indexStraight=straight(p[5],p[6],p[8])>.52&&indexReach>1.27;
  const thumbOut=dist(p[4],p[5])/span>.65;
  if(indexStraight&&thumbOut&&pinch>(committed==='spreadFingers'?.88:1.02))return 'spreadFingers';
  if(extended===0&&indexReach<1.42)return 'fist';
  return 'point'
}
function paintHand(hand){overlay.clearRect(0,0,200,150);if(!hand)return;
  overlay.lineWidth=1.6;overlay.strokeStyle='#e9d495';for(const line of chains){overlay.beginPath();line.forEach((j,i)=>i?overlay.lineTo(hand[j].x*200,hand[j].y*150):overlay.moveTo(hand[j].x*200,hand[j].y*150));overlay.stroke()}
  overlay.fillStyle='#f8ead1';for(const p of hand){overlay.beginPath();overlay.arc(p.x*200,p.y*150,2,0,TAU);overlay.fill()}
}
// Keep the selected parcel steady while the index finger bends toward the thumb.
let pinchTarget=null;
let openOrigin=null,lastHandFrame=0,fistOrigin=null,fistStartYaw=0;
function handEvent(result,now){
  const step=Math.min(.12,(now-lastHandFrame)/1000);lastHandFrame=now;
  const hand=result.landmarks?.[0];paintHand(hand);
  if(!hand){pinchTarget=null;openOrigin=fistOrigin=null;if(now-lastSeen>350){candidate=committed='none';hoveredGift=null;pointerX=pointerY=null;$('cursor').hidden=true;$('handLabel').textContent='Đưa tay vào khung'}return}
  lastSeen=now;const gesture=classify(hand,result.worldLandmarks?.[0],camVideo.videoWidth/(camVideo.videoHeight||1)||1);
  const x=clamp(((1-hand[8].x)-.08)/.84)*W,y=clamp((hand[8].y-.07)/.83)*H;
  pointerX=pointerX===null?x:mix(pointerX,x,.47);pointerY=pointerY===null?y:mix(pointerY,y,.47);
  const dialogOpen=$('guideDialog').open||$('giftDialog').open;$('cursor').hidden=dialogOpen;
  $('cursor').style.left=pointerX+'px';$('cursor').style.top=pointerY+'px';$('cursor').style.transform='translate(-50%,-50%)';
  const underFinger=dialogOpen?null:hitGift(pointerX,pointerY,mobile?10:13);
  if(gesture!=='pinch'||dialogOpen)pinchTarget=null;
  else if(candidate!=='pinch')pinchTarget=underFinger;
  else if(pinchTarget===null)pinchTarget=underFinger;
  const pointedGift=pinchTarget??underFinger;
  hoveredGift=pointedGift;
  if($('cameraHelp').open||$('guideDialog').open||($('giftDialog').open&&gesture!=='fist')){committed=candidate='none';return}
  if(gesture==='fist'&&committed==='fist'&&!dialogOpen&&!spreadTarget){
    if(fistOrigin===null){fistOrigin=hand[9].x;fistStartYaw=handYaw}
    if(Math.abs(fistOrigin-hand[9].x)>.04)drifting=false;
    handYaw=fistStartYaw+(fistOrigin-hand[9].x)*7.4;
  }else fistOrigin=null;
  if(gesture==='open'&&spreadTarget&&!dialogOpen){
    const pt=hand[9];
    if(openOrigin){
      const dx=(openOrigin.x-pt.x)*6,dy=(pt.y-openOrigin.y)*6;
      if(Math.hypot(dx,dy)>.048){turnX+=clamp(dx,-.48,.48);turnY+=clamp(dy,-.48,.48);openOrigin=pt}
    }else openOrigin=pt;
  }else openOrigin=null;
  if(gesture==='point'&&!dialogOpen&&pointedGift===null){
    const offset=.5-hand[9].x;
    handYaw+=Math.sign(offset)*Math.max(0,Math.abs(offset)-.15)*7*step;
  }
  if(candidate!==gesture){candidate=gesture;candidateAt=now}
  const holdTime=$('giftDialog').open?450:155;
  if(now-candidateAt<holdTime||committed===gesture)return;
  committed=gesture;
  $('handLabel').textContent={open:'Xòe tay · Bung hạt',fist:'Nắm tay · Tụ và xoay cây',pinch:pointedGift!==null?'Chụm ngón · Đọc thiệp':'Chụm ngón · Thu cây',point:'Trỏ tay · Xoay hoặc chọn',spreadFingers:'Tách ngón · Bung cây'}[gesture];
  if(gesture==='open'||gesture==='spreadFingers'){setMode('burst')}
  else if(gesture==='fist'){if($('giftDialog').open)$('giftDialog').close();setMode('tree')}
  else if(gesture==='pinch'){
    if(pointedGift!==null)openGift(pointedGift);
    else setMode('tree');
  }
}
let clipURL=null;
function releaseCamera(){
  camToken++;cancelAnimationFrame(camLoop);camLoop=0;
  if(media)for(const track of media.getTracks())track.stop();
  media=null;camVideo.onended=null;camVideo.onerror=null;camVideo.pause();camVideo.srcObject=null;
  if(clipURL){camVideo.removeAttribute('src');camVideo.load();URL.revokeObjectURL(clipURL);clipURL=null}
  camMode='off';frameTime=-1;lastInference=-1000;
  preview.hidden=true;hoveredGift=null;paintHand(null);$('cursor').hidden=true;
  pinchTarget=openOrigin=fistOrigin=null;candidate=committed='none';lastSeen=0;dragYaw+=handYaw;handYaw=0;pointerX=pointerY=null;
  $('camera').setAttribute('aria-pressed','false');$('cameraLabel').textContent='Bật camera';
}
function cameraHelp(message){
  releaseCamera();
  $('cameraMessage').textContent=message;
  if(!$('cameraHelp').open)$('cameraHelp').showModal();
}
function infer(now){
  if(camMode!=='on'&&camMode!=='clip')return;
  if(camVideo.readyState>=2&&camVideo.currentTime!==frameTime&&now-lastInference>78){
    lastInference=now;frameTime=camVideo.currentTime;
    try{handEvent(model.detectForVideo(camVideo,now),now)}
    catch{cameraHelp('Nhận diện đã dừng. Hãy mở lại camera hoặc chọn một video khác.');return}
  }
  camLoop=requestAnimationFrame(infer);
}
function startInference(mode){
  camMode=mode;preview.hidden=false;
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
    notify('Xòe tay để bung cây • Nắm tay để tụ lại',3300);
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
$('chooseClip').onclick=$('guideClip').onclick=()=>$('gestureClip').click();
$('gestureClip').addEventListener('change',e=>{const file=e.target.files[0];e.target.value='';startClip(file)});
$('camera').setAttribute('aria-pressed','false');$('camera').onclick=startCamera;
$('music').onclick=async()=>{await toggleMusic();$('music').setAttribute('aria-label',$('musicLabel').textContent)};
window.addEventListener('pagehide',()=>{releaseCamera();haltMusic();cancelAnimationFrame(raf);previous=0});
window.addEventListener('pageshow',e=>{if(e.persisted&&!document.hidden){cancelAnimationFrame(raf);raf=requestAnimationFrame(drawFrame);playMusic()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(camMode!=='requesting')releaseCamera();haltMusic();cancelAnimationFrame(raf);previous=0}else{cancelAnimationFrame(raf);raf=requestAnimationFrame(drawFrame);playMusic()}});
raf=requestAnimationFrame(drawFrame);

