// Run from the project root with node workbench/test-tenglong.cjs.
'use strict';
const assert=require('node:assert/strict');
const Lab=require('./engine.js');
const g=require('./guns/tenglong.json');
const refs=require('./tenglong-refs.json');
const gas=['13390000001','13390000002','13390000003'];
const quiet='13130000169', phantom='13140000033';
const metrics=['ms','velocity','walkSpeed','adsMoveSpeed','h','v','shake','kick','kickH','kickV'];
function close(a,b,label,eps=1e-7){
  assert.ok(Math.abs(a-b)<eps,label+' differs: '+a+' vs '+b);
}
function getDial(id,kind){
  const key=g.parts[id].tunes?.find(t=>g.tunes[t].kind===kind);
  assert.ok(key,'Missing '+id+' '+kind);
  return key;
}
function fromRef(ref){
  const c=ref.config,picks={};
  const ids=[c['11/50'],c['4/8']||'0',c['3']||'0',c['1']||'0','0',c['2/6']||'0',c['2/47']||gas[0]];
  const counts=g.covers.items.map(id=>Object.values(c).filter(v=>v===id).length);
  for(const [id,values] of Object.entries(ref.tunes)){
    for(const [kind,value] of Object.entries(values)){
      const t=getDial(id,kind),i=g.tunes[t].steps.findIndex(s=>Math.abs(s[0]-value)<1e-8);
      assert.ok(i>=0,'Missing calibration step '+id+' '+kind+' '+value);
      picks[Lab.token(id,t)]=i;
    }
  }
  return {ids,picks,counts};
}
function compare(a,b,label){
  assert.deepEqual(a.panel,b.panel,label);
  for(const key of metrics)close(a[key],b[key],label+' '+key,key==='velocity'?1e-4:1e-7);
}
const columns=Lab.describe(g);
assert.deepEqual(columns.map(c=>c.length),[2,24,16,4,1,16,3]);
assert.deepEqual(columns[6].map(c=>c[0]),gas);
assert.equal(Lab.totalBuilds(g),147456);
assert.equal(Lab.coverOptions(g).length,252);
assert.deepEqual(g.covers.slots,[17,20,32,34,35]);
assert.deepEqual(g.tunes[getDial(phantom,'position')].steps.map(v=>v[0]),[0,25,50,75,100]);
for(const i of ['13020000514','13120000343','13340000001','13210000013','13160000007','13160000010','13110000043']){
  assert.ok(g.fixed.includes(i),'Missing mandatory part '+i);
}
const {query}=Lab.create(g);
assert.equal(refs.length,16);
const rates=new Set();
for(const ref of refs){
  const {ids,picks,counts}=fromRef(ref);
  const r=Lab.manual(g,ids,picks,Lab.presets.trial,counts);
  compare(r,ref,ref.label);
  assert.equal(r.firing.capacity,45);
  assert.deepEqual(r.firing.lengths,[10,15]);
  close(r.firing.intervalMs,ref.intervalMs,ref.label+' interval');
  close(r.firing.sustainedRpm,ref.rpm,ref.label+' RPM',1e-6);
  assert.equal(Math.round(r.firing.firstRpm),ref.panelRpm);
  rates.add(ref.panelRpm);
  const locked={filters:ids,mode:'default',coverMode:'custom',coverCounts:counts,limit:1000};
  const base=Lab.manual(g,ids,{},Lab.presets.legacy,counts);
  const result=query(locked);
  assert.equal(result.total,1,ref.label);
  assert.equal(result.count,base.shake<.90?1:0,ref.label+' shake');
  if(result.count){
    compare(result.rows[0],base,ref.label+' default');
    assert.equal(query({...locked,limit:base.ms}).count,0);
    assert.equal(query({...locked,limit:base.ms,inclusive:true}).count,1);
  }
}
assert.deepEqual(Array.from(rates).sort(),[579,614,654,660,706,759]);
const rank=query(),first=rank.rows[0];
assert.deepEqual([rank.total,rank.count,rank.variants],[147456,9063,305152525]);
assert.equal(rank.rows.length,10);
assert.deepEqual(first.ids,['13210000014',phantom,'13040000224','13030000180','0','13130000168',gas[2]]);
assert.deepEqual(first.coverCounts,[0,5,0,0,0]);
compare(first,refs.find(r=>r.label==='legacy-winner'),'independent winner verification');
close(first.ms,249.47744518216,'winner ADS');
close(first.score,90.8052960141,'winner score');
for(const [i,r] of rank.rows.entries()){
  assert.ok(r.ms<250&&r.shake<.9&&(!i||rank.rows[i-1].score>=r.score));
  const replay=Lab.manual(g,r.ids,r.picks,Lab.presets.legacy,r.coverCounts);
  compare(replay,r,'top 10 replay');
  close(replay.score,r.score,'top 10 replay score');
}
for(const [j,id] of gas.entries()){
  const filters=['','','','','','',id];
  const x=query({filters});
  assert.equal(x.total,49152);
  assert.equal(x.count,[4472,2153,2438][j]);
  assert.ok(x.rows.every(r=>r.ids[6]===id));
  for(const muzzle of ['0',quiet]){
    const ids=first.ids.slice(0,5).concat(muzzle,id);
    const t=query({filters:ids,limit:800,mode:'default',coverMode:'none'});
    assert.equal(t.total,1);
    const ref=Lab.manual(g,ids,{},Lab.presets.legacy);
    if(t.count)close(t.rows[0].score,ref.score,'cached firing profile');
    assert.equal(Math.round(ref.firing.sustainedRpm),(muzzle==='0'?[706,759,660]:[614,654,579])[j]);
  }
}
const tuned=query({filters:first.ids,variants:true,coverMode:'custom',coverCounts:first.coverCounts});
close(tuned.rows[0].score,first.score,'locked calibration');
assert.equal(query({rounded:true}).count,8987);
const dual=query({weights:Lab.presets.trial}).rows[0];
close(dual.score,92.031891717,'dual winner');
assert.equal(dual.points.length,6);
console.log('OK · Tenglong · '+refs.length+' SOL references, six firing profiles, calibrated rankings, gates, export data and manual replay');
