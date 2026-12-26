// Offline check: node workbench/test-rank-map.cjs
'use strict';
const assert = require('node:assert/strict');
const Lab = require('./engine.js');
const records = rows => Lab.create({schema:1,type:'records',id:'mapping',name:'Rank mapping',rows});
const horizontal = [100,0,0,0,0];
const base = {ms:230,shake:.4,kick:.75,holdSeconds:45,holdScale:.9,capacity:45,v:.7};
const options = {held:true,top:10,weights:horizontal};
const ranks = result => result.rows.map(r=>r.normalRank);
const display = place => place<=20?place:'20+';

// Exactly 2,000 held entries. The first two are #20 and #21 when released.
// Neither a better short-breath entry nor a slow-ADS one can join the rerank.
const edge = records([
  ...Array.from({length:2000},(_,i)=>({
    ...base,front:'f'+i,stock:i<3?'A':'B',ms:i===0?249.8:230,
    h:.50+i*.00012,holdScale:i===19?.80:i===20?.81:.9
  })),
  {...base,front:'short',h:.48,holdSeconds:30},
  {...base,front:'slow',h:.47,ms:300}
]);
for(const variants of [false,true]){
  const q={...options,variants};
  for(const top of [1,2,10,200]){
    const result=edge.ranking({...q,top});
    assert.equal(result.count,2000);
    assert.equal(result.variants,2000);
    for(const r of result.rows)assert.equal(r.normalRank,display(r.recordIndex+1));
    assert.deepEqual(ranks(result).slice(0,2),[20,'20+'].slice(0,top));
  }
  assert.deepEqual(ranks(edge.ranking({...q,rounded:true,top:2})),[19,20]);
  assert.deepEqual(ranks(edge.ranking({...q,rounded:true,inclusive:true,top:2})),[20,'20+']);
  assert.deepEqual(ranks(edge.ranking({...q,filters:['','','B'],top:2})),[17,18]);
  assert.equal(edge.ranking({...q,limit:320}).rows[0].normalRank,'20+');
  assert.equal(edge.ranking({...q,holdRule:'custom',holdTarget:30}).rows[0].normalRank,'20+');
  assert.equal(edge.ranking({...q,holdRule:'custom',holdTarget:46}).rows.length,0);
  assert.equal(edge.ranking(q).rows[0].normalRank,20);
}

// A's best held dial has worse unheld stats and exceeds the pull limit.
// Keep this exact choice in the hardware cohort. Only the variant board
// includes both A dials (even though the imported display names match).
const mixed = records([
  {...base,front:'A',tune:'same',h:.74,holdScale:.6,pullSpeed:Lab.pullReference*1.5},
  {...base,front:'A',tune:'same',h:.53,pullSpeed:Lab.pullReference},
  {...base,front:'B',h:.63,pullSpeed:Lab.pullReference*1.05},
  {...base,front:'C',h:.50,pullSpeed:Lab.pullReference*1.4}
]);
const gated={...options,pullLimit:1};
const held=mixed.ranking(gated);
assert.deepEqual(held.rows.map(r=>r.recordIndex),[0,2]);
assert.ok(held.rows.every(r=>r.normalPull>1));
assert.deepEqual(ranks(held),[2,1]);
assert.deepEqual(ranks(mixed.ranking({...gated,variants:true})),[3,1,2]);
assert.deepEqual(ranks(mixed.ranking({...gated,pullLimit:null})),[3,1,2]);
assert.deepEqual(mixed.ranking({...gated,held:false}),mixed.query({...gated,held:false}));

// Equal unheld scores prefer lower ADS, then original enumeration order,
// independent of which entry appeared highest in the held ranking.
const tied=records([.95,.8,.75].map((holdScale,i)=>({
  ...base,front:'t'+i,h:.6,ms:i===2?235:230,holdScale
})));
assert.deepEqual(ranks(tied.ranking(options)),[3,2,1]);

// Full untruncated reference set. The hardware callback visits each held
// winner. For each locked weapon, the dial count per plate mix fits under
// 200, so independent per-mix queries enumerate *all* eligible variants.
const normalOrder=(a,b)=>b.normalScore-a.normalScore||a.ms-b.ms;
const key = r=>JSON.stringify([r.ids,r.coverCounts,r.picks]);
const params={held:true,top:10,pullLimit:1.2,weights:Lab.presets.pull};
function verify(gun,extra={}){
  const q={...params,...extra};
  const engine=Lab.create(gun),raw=engine.query(q);
  const all=[];
  if(q.variants){
    for(const cover of Lab.coverOptions(gun,q.coverMode,q.coverCounts)){
      const part=engine.query({...q,top:200,coverMode:'custom',coverCounts:cover.counts});
      assert.equal(part.rows.length,part.variants);
      all.push(...part.rows);
    }
    assert.equal(all.length,raw.variants);
  }else{
    engine.query(q,row=>all.push(row));
    assert.equal(all.length,raw.count);
  }
  const expected=new Map(all.sort(normalOrder).map((r,i)=>[key(r),display(i+1)]));
  assert.equal(expected.size,all.length);
  const actual=engine.ranking(q);
  assert.equal(actual.count,raw.count);
  assert.equal(actual.variants,raw.variants);
  assert.ok(actual.rows.length);
  assert.deepEqual(actual.rows.map(key),raw.rows.map(key));
  for(const [i,r] of actual.rows.entries()){
    assert.equal(r.score,raw.rows[i].score);
    assert.equal(r.normalScore,raw.rows[i].normalScore);
    assert.equal(r.normalRank,expected.get(key(r)));
  }
  return actual;
}
const gun=require('./guns/thompson.json');
const builds=verify(gun);
assert.deepEqual(ranks(builds),[2,1,7,11,17,13,19,9,4,'20+']);
const filters=builds.rows[1].ids;
const variants=verify(gun,{filters,variants:true});
assert.equal(variants.variants,1173);
assert.deepEqual(ranks(variants),['20+','20+','20+','20+','20+','20+',1,'20+','20+',2]);
verify(gun,{filters,variants:true,coverMode:'custom',coverCounts:builds.rows[1].coverCounts});
verify(gun,{filters,variants:true,mode:'default',limit:350,weights:Lab.presets.split});
verify(gun,{filters,pullLimit:1.09,top:1});
const av=verify(require('./guns/as-val.json'));
assert.ok(av.rows.every(r=>r.normalPull>params.pullLimit));
const rifle=require('./guns/svch.json');
const svch=verify(rifle,{
  filters:['','13140000033','13040000183','','','','','13120000378'],
  limit:320,pullLimit:1
});
assert.deepEqual(ranks(svch),[1,2]);
assert.ok(svch.rows.every(r=>r.normalPull>1.5));
// Extra slots use the streamed search. A cutoff based only on the held
// top three would lose qualifying rows in the secondary leaderboard.
verify(rifle,{filters:svch.rows[0].ids,mode:'default',limit:350,variants:true,top:3});
console.log('OK · same held cohort reranked unheld, 2,000 rows, 20/21 boundary, frozen dials, covers and filters');
