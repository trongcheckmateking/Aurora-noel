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
  'let opening=1,dragYaw=0,yaw=.38;',
  region('const gifts=[]', 'let pitch='),
  region('function frameLayout(', 'function updateScene('),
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

// Tap a gift to open its poem. Camera gestures control the globe and photos.
assert(!ids.includes('openGift'));
assert(!src.includes('nextGift'));
const giftChecks = [
  region('const TAU=', 'let seed='),
  region('const wishes=', 'const treeHint='),
  region('function hitGift(', 'const touches='),
  region('function dist(', 'function paintHand('),
  region('const pickup=', 'function tickPickup('),
  region('function drawIndex()', 'function stopShrink('),
  region('let lastHandFrame=', 'let clipURL='),
  `const ui={};
  const $=id=>ui[id]??={open:false,style:{setProperty(){}},showModal(){this.open=true},close(){this.open=false}};
  const W=600,H=800,mobile=false,camVideo={videoWidth:640,videoHeight:480};
  const PHOTO=1000,opening=1,touches=new Map(),viewer=$('photoDialog'),albumPanel=$('albumDialog');
  const photos=[{data:'one'},{data:'two'},{data:'three'}],card={hidden:true},cardImage={removeAttribute(){}};
  const world={classList:{remove(){}}},reel={shown:false},camMode='on';
  let lastSeen=0,committed='none',candidate='none',candidateAt=0,spreadTarget=0;
  let spin=0,flyX=0,flyY=0,deck=[],lastPick=null;
  function clearMini(){}
  function stopShrink(){}
  function showRandomPhoto(){viewer.open=true}
  function shrinkPhoto(){viewer.close()}
  const shrinking=null;
  function finishOpening(){}
  function paintHand(){}
  function setMode(mode){clearPickup();spreadTarget=Number(mode==='burst')}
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
  assert.equal(hitGift(30,40,13),null);
  console.log('All 72 poems and gift selection OK.');

  // Use mirrored landmarks to test both hands with the same state machine.
  function pose(kind,mirror){
    const hand=[];
    function at(i,x,y){hand[i]={x:.5+(mirror?-1:1)*x*.2,y:.8-y*.2,z:0}}
    at(0,0,0);
    const folded=kind==='apartT'||kind==='closeT';
    for(let j=0;j<4;j++){
      const x=[-.5,-.16,.17,.5][j],y=[1.16,1.27,1.14,.99][j],b=5+j*4;
      at(b,x,y);at(b+1,x*1.16,y+.4);
      if(kind==='fist'||(folded&&j>0)){
        at(b+2,x,1);at(b+3,x*.7,.76);
      }else if(['grab','steady','release','closeT'].includes(kind)&&j===0){
        at(b+2,-.88,1.48);at(b+3,-1.02,1.14);
      }else{
        at(b+2,x*1.28,y+.68);at(b+3,x*1.49,y+.98);
      }
    }
    at(1,-.31,.35);at(2,-.62,.57);at(3,-.88,.86);
    if(kind==='fist')at(4,0,.89);
    else if(kind==='grab'||kind==='closeT')at(4,-1.01,1.07);
    else if(kind==='steady')at(4,-1,.7);
    else if(kind==='release')at(4,-1,.44);
    else at(4,-1.27,1.12);
    return hand;
  }
  let time=1000;
  for(const mirror of [false,true]){
    function send(kind,count=4){
      const p=pose(kind,mirror);
      assert.equal(classify(p,p,4/3),kind);
      assert.equal(classify(p,null,1),kind);
      while(count-->0)handEvent({landmarks:[p],worldLandmarks:[p]},time+=50);
    }
    send('open',7);
    assert.equal(spreadTarget,1);
    send('grab',1);send('open',2);
    assert.equal(pickup.held,false);
    const seen=[];
    deck=[];
    for(let i=0;i<photos.length;i++){
      send('grab');
      assert(pickup.held && !viewer.open);
      const selected=pickup.index;
      assert(selected>=0&&!seen.includes(selected));
      seen.push(selected);
      send('steady');send('release',1);send('grab',9);
      assert.equal(pickup.index,selected);
      send('release');
      assert(!pickup.held&&spreadTarget);
    }
    send('grab');handEvent({landmarks:[]},time+=600);
    assert(!pickup.held);
    send('grab');send('fist',7);
    assert(!pickup.held&&!spreadTarget);
    send('apartT');assert(viewer.open);
    send('closeT');assert(!viewer.open);
  }
  console.log('Both hands, hold, release, shuffle, lost tracking and folded fingers OK.');`
].join('\n');
runInNewContext(giftChecks,{assert,console});
