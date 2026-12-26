// Run with node workbench/test-axes.cjs. No network or third-party modules.
'use strict';
const assert = require('node:assert/strict');
const Lab = require('./engine.js');
const gun = require('./guns/as-val.json');
const {legacy, split, trial} = Lab.presets;
const {query} = Lab.create(gun);
const key = r => r.ids.join('/');
const close = (x, y) => assert.ok(Math.abs(x-y)<1e-7, x+' differs from '+y);
const fraction = k => Math.min(1,Math.max(0,(1-k)/.4));

assert.deepEqual(legacy,[32,28,15,10,15]);
assert.deepEqual(split,[32,28,15,5,5,15]);
assert.deepEqual(trial,[34,26,9,10,6,15]);
assert.deepEqual(Lab.normalize(trial.map(x=>x*2)),trial);
assert.equal(gun.version,'20261210-midseason-balance.1');
assert.ok(Lab.supportsAxes(gun));
assert.equal(gun.fixed.length,8);
assert.equal(Object.keys(gun.parts).length,63);
assert.equal(Object.values(gun.tunes).filter(t=>t.keys.some(k=>k!=='adsMove')).length,11);
assert.equal(Object.values(gun.tunes).filter(t=>t.keys.every(k=>k==='adsMove')).length,4);
assert.deepEqual(Lab.describe(gun).map(a=>a.length),[2,24,21,8,3]);
assert.equal(gun.assemblies.length,4824);
assert.equal(new Set(gun.assemblies.map(a=>a.join('/'))).size,4824);

// Independent references from the SOL part library. No directional multiplier
// should be imported for a scope, stock, rear grip or inactive tactical effect.
const modifiers = {
  '13140000029':[1,.92],  // RK-0
  '13140000030':[.88,1],  // 密令
  '13140000034':[1,.92],  // 共振一代
  '13140000036':[.92,1],  // K1
};
const actual = {};
for(const [id,{mul}] of Object.entries(gun.parts)){
  if(mul?.kh!=null||mul?.kv!=null)actual[id]=[mul.kh??1,mul.kv??1];
}
assert.deepEqual(actual,modifiers);
const ranks = [];
for(const weights of [legacy,split,trial]){
  const all = [];
  const result = query({weights}, r=>all.push(r));
  assert.deepEqual(result.weights,weights);
  assert.equal(result.total,9648);
  assert.equal(result.blocked,832);
  assert.equal(result.count,1939);
  assert.equal(result.variants,1725003);
  assert.equal(all.length,1939);
  assert.equal(new Set(all.map(key)).size,1939);
  all.sort((a,b)=>b.score-a.score || a.ms-b.ms);
  assert.deepEqual(result.rows,all.slice(0,10));
  for(const row of all){
    assert.ok(row.ms<250 && row.shake<.90);
    const [h,v] = modifiers[row.ids[1]] || [1,1];
    close(row.kickH,row.kick*h);
    close(row.kickV,row.kick*v);
    assert.equal(row.points.length,weights.length);
    close(row.score,row.points.reduce((a,b)=>a+b,0));
    close(row.points.at(-1),15);
    if(weights===legacy)close(row.points[3],10*fraction(row.kick));
    else {
      close(row.points[3],weights[3]*fraction(row.kickH));
      close(row.points[4],weights[4]*fraction(row.kickV));
    }
  }
  for(const r of result.rows){
    const replay=Lab.manual(gun,r.ids,r.picks,weights);
    for(const k of ['score','h','v','shake','kick','kickH','kickV','ms'])close(replay[k],r[k]);
  }
  ranks.push(all);
}

const [old,control,experimental]=ranks;
const baseline = new Map(old.map(r=>[key(r),r]));
for(const r of control){
  const ref=baseline.get(key(r));
  assert.ok(ref);
  // Splitting the original 10 points must not introduce another 10.
  if(!modifiers[r.ids[1]])close(r.score,ref.score);
  else assert.ok(r.score>=ref.score-1e-7);
}
const bestRank = id => ranks.map(rows=>rows.findIndex(r=>r.ids[1]===id)+1);
assert.deepEqual(bestRank('13140000030'),[19,9,1]);
assert.deepEqual(bestRank('13140000034'),[41,29,41]);
const expected = [70.12358141,69.807742,69.16288188,69.15486758,68.99501075,
  68.81040726,68.14591971,68.03269682,67.75979285,67.64297187];
expected.forEach((s,i)=>close(experimental[i].score,s));
const winner=experimental[0];
assert.deepEqual(winner.ids,['13210000012','13140000030','13040000224','13030000168','0']);
close(winner.ms,249.273432871);
close(winner.kickH,.84337803264);
close(winner.kickV,.958384128);
assert.deepEqual(query({weights:trial,filters:winner.ids}).rows,[winner]);
assert.deepEqual(query({weights:trial,filters:['','13140000034','','','']}).rows,
  experimental.filter(r=>r.ids[1]==='13140000034').slice(0,10));
const variants=query({weights:trial,filters:winner.ids,variants:true});
assert.ok(variants.rows.length>1);
assert.deepEqual(variants.rows[0],winner);
for(const r of variants.rows)close(Lab.manual(gun,r.ids,r.picks,trial).score,r.score);

// Equalizing the two directional weights can reverse a close winner.
for(const [limit,inclusive,count,ms,score] of [
  [260,false,2573,258.60967735,70.82505962],
  [280,true,4185,279.72767882,71.83893756],
  [320,true,7708,312.75880570,72.18085879],
]){
  const result=query({limit,inclusive,weights:trial});
  assert.equal(result.count,count);
  close(result.rows[0].ms,ms);
  close(result.rows[0].score,score);
}
for(const limit of [250,320]){
  const opts={limit,inclusive:limit===320};
  assert.equal(query({...opts,weights:trial}).rows[0].ids[1],'13140000030');
  assert.equal(query({...opts,weights:[34,26,9,8,8,15]}).rows[0].ids[1],'13140000033');
}
const oldPack={...gun,kickAxes:false};
assert.equal(Lab.supportsAxes(oldPack),false);
assert.throws(()=>Lab.create(oldPack).query({weights:trial}));
assert.throws(()=>Lab.manual(oldPack,winner.ids,winner.picks,split));
assert.throws(()=>query({weights:[0,0,0,0,0,0]}));
assert.throws(()=>query({weights:[34,26,9,10,-6,15]}));
assert.deepEqual(query({weights:legacy}).rows,old.slice(0,10));
const dashboard=Lab.create(gun).compare({variants:true,top:1,weights:[1,0,0,0,0]});
assert.deepEqual(dashboard.map(x=>x.id),['legacy','split','trial']);
for(const [i,x] of dashboard.entries()){
  assert.deepEqual(x.first,ranks[i][0]);
  assert.deepEqual(x.second,ranks[i][1]);
  assert.equal(x.leaders.find(r=>r.ids[1]==='13140000030').rank,[19,9,1][i]);
}
const custom=query({weights:[34,26,10,9,6,15]});
assert.equal(custom.rows[0].ids[1],'13140000033');
console.log('OK · AS Val directional modifiers, presets, 1,939 builds, top 10, manual, filtering and sensitivity');
