// Run with node workbench/test-pull.cjs. No browser or network required.
'use strict';
const assert = require('node:assert/strict');
const Lab = require('./engine.js');
const av = require('./guns/as-val.json');
const thompson = require('./guns/thompson.json');
const k416 = require('./guns/k416.json');
const svch = require('./guns/svch.json');
const tenglong = require('./guns/tenglong.json');
const close = (a,b,label,eps=1e-7) => assert.ok(Math.abs(a-b)<eps,label+' · '+a+' vs '+b);
const weights = Lab.presets.pull;
assert.deepEqual(weights,[32,0,15,10,15]);
const ref = 6.359868826841309;
close(Lab.pullReference,ref,'AS Val reference');
const avIds = ['13210000014','13140000033','13040000110','13030000170','0'];
const avEngine = Lab.create(av);
const anchor = avEngine.query({filters:avIds,limit:320,weights:Lab.presets.legacy}).rows[0];
close(anchor.ms,297.23997621091195,'full-control sight time');
close(anchor.pullRatio,1,'full-control reference');
close(anchor.pullSpeed,ref,'full-control speed');
assert.equal(anchor.pullShots,15);
// Changing the selected AS Val setup must not redefine the reference.
const faster = avEngine.query({filters:avIds,limit:280,weights:Lab.presets.legacy}).rows[0];
close(faster.pullSpeed,6.698416977319555,'280 ms AS Val');
close(faster.pullRatio,faster.pullSpeed/ref,'fixed reference');
assert.equal(avEngine.query({filters:avIds,limit:280,pullLimit:1}).count,0);
assert.equal(avEngine.query({filters:avIds,limit:320,pullLimit:1}).count,1);

// The numerators are sums from the frozen SOL ADS sequences, independent
// of the generated pack coefficients. The first bullet is at t=0.
function cadence(g,ids,shots,rise,seconds){
  const counts = g.covers ? [0,4,0,0,0] : undefined;
  const r = Lab.manual(g,ids,{},weights,counts);
  const label = g.id+' '+ids.slice(5).join('/');
  close(r.pullSpeed,rise*r.v/seconds,label+' speed');
  close(r.pullRatio,r.pullSpeed/ref,label+' ratio');
  assert.equal(r.pullShots,shots,label);
  const {query} = Lab.create(g);
  const opts = {limit:1000,mode:'default',filters:ids,weights,
    ...(counts ? {coverMode:'custom',coverCounts:counts} : {})};
  // Include equality even when the ADS limit is strict. Use unrounded ratios.
  const at = query({...opts,pullLimit:r.pullRatio});
  assert.equal(at.count,1,label);
  assert.equal(at.variants,1,label);
  close(at.rows[0].pullRatio,r.pullRatio,label+' replay');
  assert.equal(at.rows[0].pullShots,shots,label);
  const below = query({...opts,pullLimit:r.pullRatio-1e-6});
  assert.deepEqual([below.count,below.variants,below.rows.length],[0,0,0],label);
  assert.deepEqual(query({...opts,pullLimit:null}).rows,at.rows,label+' clear filter');
}
cadence(av,avIds,15,10.8524,14*.0617);
cadence(thompson,[...avIds.slice(0,3),'13030000212','0'],15,10.13,14*.06666);
const quiet = '13130000169', short = '13050000402', mag25 = '13120000378';
for(const muzzle of ['0',quiet]){
  const slow = muzzle===quiet ? 1.15 : 1;
  cadence(k416,[...avIds.slice(0,2),'13040000224','13030000191','13540000002',muzzle],
    15,9.5454,14*.0682*slow);
  for(const mag of ['13120000377',mag25,'13120000379']){
    const n = mag==='13120000377' ? 10 : 15;
    cadence(svch,[...avIds.slice(0,2),'13040000235','13030000207','0',muzzle,short,mag],
      n,n===10 ? 18.905 : 29.051,(3*60/700+(n-4)*.1)*slow);
  }
  // Ten continuous increments plus four from the loop, with six distinct
  // cadences. The gas block and suppressor interval modifiers are additive.
  for(const [gas,normal,suppressed] of [['13390000001',85,97.75],
      ['13390000002',79.05,91.8],['13390000003',90.95,103.7]]){
    cadence(tenglong,[avIds[0],'13140000021','13040000104','13030000181','0',muzzle,gas],
      15,8.65275,14*(muzzle===quiet ? suppressed : normal)/1000);
  }
}

// Independent svch-fit.mjs --full solver result at the new default threshold.
const sv = Lab.create(svch);
const scope = {filters:['','','','','','','',mag25],limit:320,inclusive:true,pullLimit:1.2,weights};
const qualified = [];
const ranked = sv.query(scope,r=>qualified.push(r));
const order = (a,b)=>b.score-a.score || a.ms-b.ms;
assert.equal(ranked.count,604);
assert.equal(qualified.length,ranked.count);
assert.equal(new Set(qualified.map(r=>r.ids.join('/'))).size,ranked.count);
assert.deepEqual(ranked.rows,qualified.sort(order).slice(0,10));
assert.ok(qualified.every(r=>r.pullRatio<=1.2 && r.pullShots===15));
const best = ranked.rows[0];
close(best.ms,298.74193653749995,'SVCH 25 winner');
close(best.pullSpeed,7.59142,'SVCH 25 winner, rounded speed',1e-5);
assert.deepEqual(best.coverCounts,[1,1,3,0,0]);
assert.equal(best.ids[1],'13140000035');
assert.equal(best.ids[2],'13040000185');
for(const r of ranked.rows){
  const manual = Lab.manual(svch,r.ids,r.picks,weights,r.coverCounts);
  close(manual.pullRatio,r.pullRatio,'SVCH ranked/manual consistency');
  close(manual.score,r.score,'SVCH score replay');
}

// An ADS-only ranking deliberately prefers the fastest front setting.
// The same physical build remains eligible with a slower setting. Brute-force
// the full 101-by-101 grid to check the pre-ranking gate and exact counts.
const ids = ['13210000014','13140000039','13040000235','13030000207','0','13130000168',short,mag25];
const locked = {filters:ids,coverMode:'custom',coverCounts:[1,2,2,0,0],limit:345,weights:[0,0,0,0,1]};
const fast = sv.query(locked).rows[0];
const keys = ids.slice(1,3).map(id=>{
  const t = svch.parts[id].tunes.find(k=>svch.tunes[k].keys.includes('ads'));
  assert.equal(svch.tunes[t].steps.length,101);
  return Lab.token(id,t);
});
const pullLimit = 1.34;
assert.ok(fast.pullRatio>pullLimit);
const brute = [];
for(let i=0;i<=100;i++)for(let j=0;j<=100;j++){
  const picks = {...fast.picks,[keys[0]]:i,[keys[1]]:j};
  const r = Lab.manual(svch,ids,picks,locked.weights,locked.coverCounts);
  if(r.ms<locked.limit && r.pullRatio<=pullLimit)brute.push(r);
}
assert.ok(brute.length>10);
brute.sort(order);
for(const variants of [true,false]){
  const result = sv.query({...locked,pullLimit,variants});
  assert.equal(result.count,1);
  assert.equal(result.variants,brute.length);
  assert.equal(result.rows.length,variants ? 10 : 1);
  for(const [i,r] of result.rows.entries()){
    assert.ok(r.pullRatio<=pullLimit);
    close(r.score,brute[i].score,'filtered calibration score');
    close(r.ms,brute[i].ms,'filtered calibration ADS');
  }
}
assert.deepEqual(sv.query({...locked,pullLimit:null}).rows,[fast]);
for(const entry of avEngine.compare({limit:320,pullLimit:1})){
  const match = avEngine.query({limit:320,pullLimit:1,weights:Lab.presets[entry.id]});
  assert.deepEqual(entry.first,match.rows[0]);
  assert.ok(entry.first.pullRatio<=1+1e-10);
}
for(const invalid of [0,-1,NaN,Infinity])assert.throws(()=>avEngine.query({pullLimit:invalid}));
const legacy = {schema:1,type:'records',id:'legacy',name:'Legacy',rows:[
  {ms:210,h:.6,v:.7,kick:.8,shake:.4}
]};
const old = Lab.create(legacy).query({pullLimit:null}).rows[0];
assert.ok(old.pullRatio==null && old.pullSpeed==null);
assert.equal(Lab.create(legacy).query({pullLimit:1.2}).count,0);
const records = Lab.create({...legacy,pullBase:ref*2,pullShots:15,rows:[
  {...legacy.rows[0],front:'A'}, {...legacy.rows[0],front:'B',pullSpeed:ref,pullShots:10}
]});
const limited = records.query({pullLimit:1.2});
assert.equal(limited.count,1);
assert.equal(limited.rows[0].pullShots,10);
close(limited.rows[0].pullRatio,1,'record override');
const inherited = records.query({pullLimit:null}).rows.find(r=>r.front==='A');
assert.equal(inherited.pullShots,15);
close(inherited.pullRatio,1.4,'inherited base');
console.log('OK · pull reference, all five guns, cadence profiles, hard gate, top 10, variants and replay');
