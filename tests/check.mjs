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
