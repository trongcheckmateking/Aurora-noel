// Run with node tests/check.mjs. Use the same procedural scene and layout as the page.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';

const file = path => readFileSync(new URL('../'+path,import.meta.url));
const src = file('src/app.js').toString();
const page = file('index.html').toString();
const region = (start, end) => {
  const a = src.indexOf(start);
  const b = src.indexOf(end, a);
  assert(a >= 0 && b > a, 'Missing code section '+start);
  return src.slice(a,b);
};
const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map(match=>match[1]);
assert.equal(ids.length,new Set(ids).size);
for (const [_,id] of src.matchAll(/\$\('([\w-]+)'\)/g)) assert(ids.includes(id),id);
assert.equal(gunzipSync(file('vendor/wasm.gz')).readUInt32BE(0),0x0061736d);
assert(gunzipSync(file('vendor/model.gz')).length > 1000000);
const check = [
  region('const TAU=', 'const world='),
  region('function smooth(', 'function surface('),
  'const sprays=Array(9).fill({});',
  region('const branches=', 'const evergreen='),
  region('function polar(', 'let pitch='),
  region('function frameLayout(', 'function drawFrame('),
  region('const wishes=', 'const giftHits='),
  `assert.equal(gifts.length,72);
  assert.equal(new Set(wishes.map(w=>w[1])).size,gifts.length);
  const points = [...treeDust,...lamps,...beads,...decorations];
  let S,CX,BY,mobile,W,H,focusMix,spread=1;
  for ([W,H] of [[320,662],[360,740],[390,844],[430,932],[768,1024],[1363,936],[1920,1080]]){
    mobile = W<=760;
    for(focusMix of [0,.5,1]){
      frameLayout();
      for(let step=0;step<18;step++){
        turnBall(.47*Math.cos(step),-.36);
        for(const o of points){
          const p=shifted(o);
          const x=(p.x-CX)/orbRadius,y=(p.y-orbY)/orbRadius;
          const r=Math.hypot(x,y,p.z);
          assert(Math.abs(r-Math.hypot(o.cl.x,o.cl.y,o.cl.z))<1e-6);
          assert(r<1 && p.x>0 && p.x<W && p.y>0 && p.y<H);
          if(o.pieces){
            for(const f of o.pieces){
              const maxDrift=(Math.hypot(f.dx,f.dy)+.28)*(o.gift?.051:.035);
              assert(r+maxDrift<1);
            }
          }
        }
      }
    }
  }
  console.log(gifts.length,'gifts,',points.length,'point centers, 378 projections per center. OK.');`
].join('\n');
runInNewContext(check,{assert,console});

// The only ways to open a card are selecting a gift directly or pinching over it.
assert(!ids.includes('openGift'));
assert(!src.includes('nextGift'));
const giftChecks = [
  region('const TAU=', 'let seed='),
  region('const wishes=', 'const treeHint='),
  region('function hitGift(', 'const touches='),
  region('function dist(', 'function paintHand('),
  region('let pinchTarget=', 'let clipURL='),
  `const ui={};
  const $=id=>ui[id]??={open:false,style:{setProperty(){}},showModal(){this.open=true},close(){this.open=false}};
  const W=600,H=800,mobile=false,camVideo={videoWidth:640,videoHeight:480};
  let lastSeen=0,committed='none',candidate='none',candidateAt=0,pointerX=null,pointerY=null,spreadTarget=0;
  function finishOpening(){}
  function paintHand(){}
  function setMode(mode){spreadTarget=Number(mode==='burst')}
  const gifts=wishes.map((_,i)=>({color:i%6}));
  assert.equal(new Set(wishes.map(w=>w[0])).size,72);
  for(const [i,[title,poem]] of wishes.entries()){
    assert.equal(poem.split(String.fromCharCode(10)).length,4);
    openGift(i);
    assert.equal($('wishTitle').textContent,title);
    assert.equal($('wishText').textContent,poem);
    $('giftDialog').close();
  }
  openGift(null);
  assert.equal($('giftDialog').open,false);
  giftHits.push({id:0,x:300,y:400,size:26,sin:0,cos:1});
  assert.equal(hitGift(300,400),0);
  assert.equal(hitGift(30,40),null);
  // Synthetic landmark positions for a pinch. The fingertip moves off target
  // before the recognition window ends. The original card should still open.
  function pinch(x,time){
    const hand=Array.from({length:21},()=>({x:.5,y:.76,z:0}));
    hand[0].y=.9;hand[5].y=.7;hand[6].y=.6;hand[17].x=.68;
    hand[8]={x,y:.485,z:0};hand[4]={x:x+.01,y:.485,z:0};
    handEvent({landmarks:[hand]},time);
  }
  pinch(.5,100);
  assert.equal($('giftDialog').open,false);
  pinch(.43,185);pinch(.41,285);
  assert.equal(hitGift(pointerX,pointerY,13),null);
  assert.equal($('giftDialog').open,true);
  assert.equal($('wishTitle').textContent,wishes[0][0]);
  $('giftDialog').close();
  handEvent({landmarks:[]},900);
  pinch(.15,1000);pinch(.15,1190);
  assert.equal($('giftDialog').open,false);
  console.log('All 72 poem cards and simulated pinch selection OK.');`
].join('\n');
runInNewContext(giftChecks,{assert,console});
