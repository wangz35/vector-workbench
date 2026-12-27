// Run node workbench/test-mk.cjs offline. The fixtures were computed
// independently by the snapshot's SOL JS in mk-refs.mjs.
'use strict';
const assert=require('node:assert/strict');
const Lab=require('./engine.js');
const {version,refs}=require('./mk-refs.json');
const models={
  'mk47':require('./guns/mk47.json'),
  'mk47-aozhan':require('./guns/mk47-aozhan.json'),
  'k437':require('./guns/k437.json')
};
const weights=Lab.presets.trial;
const close=(a,b,label,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<tolerance,label+' '+a+' vs '+b);
function picks(g,dials){
  const output={};
  for(const [id,values] of Object.entries(dials))for(const [kind,value] of Object.entries(values)){
    const t=g.parts[id].tunes.find(k=>g.tunes[k].kind===kind);
    assert.ok(t,id+' '+kind);
    const i=g.tunes[t].steps.findIndex(s=>Math.abs(s[0]-value)<1e-8);
    assert.ok(i>=0,id+' '+kind+' '+value);
    output[Lab.token(id,t)]=i;
  }
  return output;
}
function assertStats(row,c,label){
  assert.deepEqual(row.panel,c.panel,label);
  for(const key of ['ms','walkSpeed','adsMoveSpeed','h','v','shake','kick','kickH','kickV','holdScale','holdSeconds','pullSpeed']){
    close(row[key],c[key],label+' '+key);
  }
  close(row.velocity,c.velocity,label+' velocity',1e-4);
  assert.equal(row.capacity,c.capacity);
  assert.equal(row.firing.capacity,c.capacity);
  assert.equal(row.firing.mode,'Auto');
  assert.deepEqual(row.firing.lengths,[10,15]);
  assert.equal(row.firing.firstShots,0);
  for(const key of ['intervalMs','firstIntervalMs'])close(row.firing[key],c.intervalMs,label+' '+key);
  for(const key of ['firstRpm','sustainedRpm'])close(row.firing[key],c.rpm,label+' '+key,1e-6);
  close(row.dumpSeconds,(c.capacity-1)*c.intervalMs/1000,label+' clear');
  assert.equal(row.pullShots,15);
  close(row.pullRatio,c.pullSpeed/Lab.pullReference,label+' unheld pull');
  close(row.heldPull,c.pullSpeed*c.holdScale/Lab.pullReference,label+' held pull');
  close(row.heldH,c.h*c.holdScale,label+' held horizontal');
  close(row.heldV,c.v*c.holdScale,label+' held vertical');
  assert.equal(row.holdEligible,c.holdSeconds>=c.capacity);
  close(row.score,row.points.reduce((a,b)=>a+b,0),label+' score');
}
assert.deepEqual(refs.map(r=>r.gun),Object.keys(models));
for(const {gun,barrel,platePaths,slots,cases} of refs){
  const g=models[gun],engine=Lab.create(g);
  assert.equal(g.id,gun);
  assert.equal(g.version,version);
  assert.equal(g.barrel,barrel);
  assert.ok(Lab.supportsAxes(g));
  assert.equal(Lab.totalBuilds(g),{'mk47':268128,'mk47-aozhan':201096,'k437':204288}[gun]);
  assert.deepEqual(g.covers.slots,platePaths.map(path=>Number(path.split('/').at(-1))));
  const choices=Lab.describe(g);
  assert.equal(choices.length,6);
  for(const [slot,i] of [['1',3],['3',2],['4/8',1],['2/6',5]]){
    assert.deepEqual(choices[i].map(([id])=>id).sort(),['0',...slots[slot]].sort(),gun+' '+slot);
  }
  assert.ok(cases.length>=6);
  for(const c of cases){
    const label=gun+' '+c.label,cfg=c.config;
    for(const path of ['2','5','5/44','4/19','11','11/14','11/50/11','11/50/41']){
      if(cfg[path])assert.ok(g.fixed.includes(cfg[path]),label+' fixed '+path);
    }
    const ids=[cfg['11/50'],cfg['4/8'],cfg['3'],cfg['1'],cfg['1/43']||cfg['1/30'],cfg['2/6']].map(i=>i||'0');
    const counts=g.covers.items.map(id=>platePaths.filter(path=>cfg[path]===id).length);
    const dials=picks(g,c.dials);
    const row=Lab.manual(g,ids,dials,weights,counts);
    assertStats(row,c,label);
    const held=Lab.manual(g,ids,dials,weights,counts,{held:true,holdRule:'duration'});
    assert.ok(held.held&&held.holdEligible);
    close(held.score,row.heldScore,label+' held score');
    close(held.pullRatio,row.heldPull,label+' held ratio');
    close(held.ms,row.ms,label+' held ADS');
    close(held.kickV,row.kickV,label+' held kick');
    const locked={filters:ids,mode:'default',limit:1000,coverMode:'custom',coverCounts:counts,weights};
    const full=engine.query(locked);
    assert.equal(full.total,1,label);
    if(!Object.keys(c.dials).length){
      assert.equal(full.count,c.shake<.90?1:0,label);
      if(full.count){
        assertStats(full.rows[0],c,label+' locked');
        assert.equal(engine.query({...locked,limit:c.ms}).count,0);
        assert.equal(engine.query({...locked,limit:c.ms,inclusive:true}).count,1);
      }
    }
    if(c.label==='tower'){
      const hold={...locked,held:true,holdRule:'custom',holdTarget:Math.floor(c.holdSeconds)};
      assert.equal(engine.query(hold).count,1);
      assert.equal(engine.query({...hold,holdTarget:hold.holdTarget+1}).count,0);
      const r=engine.ranking({...hold,mode:'auto',coverMode:'auto',variants:true,top:8});
      assert.equal(r.rows.length,8);
      assert.ok(r.variants>=8);
      for(const candidate of r.rows){
        const replay=Lab.manual(g,ids,candidate.picks,weights,candidate.coverCounts,hold);
        close(replay.score,candidate.score,label+' replay');
        close(replay.pullRatio,candidate.pullRatio,label+' replay ratio');
        assert.ok(candidate.normalRank==='20+'||(candidate.normalRank>=1&&candidate.normalRank<=20));
      }
      assert.throws(()=>Lab.manual(g,ids,{},weights,[platePaths.length+1,0,0,0,0]),/护木片/);
    }
  }
}
// Exercise the unfiltered streamed search as well as locked fixture rows.
for(const [id,normal,held] of [['mk47',500,76],['mk47-aozhan',26948,10850],['k437',2115,46]]){
  const g=models[id],e=Lab.create(g);
  for(const state of [false,true]){
    const q={weights:Lab.presets.pull,limit:250,pullLimit:1.2,top:10,held:state};
    const board=e.ranking(q);
    assert.equal(board.count,state?held:normal);
    for(const r of board.rows){
      assert.ok(r.ms<250 && r.pullRatio<=1.2);
      const check=Lab.manual(g,r.ids,r.picks,q.weights,r.coverCounts,q);
      close(check.score,r.score,id+' winning dials');
      close(check.pullRatio,r.pullRatio,id+' winner pull');
      if(state)assert.ok(r.holdSeconds>=r.capacity && (r.normalRank==='20+'||r.normalRank>=1&&r.normalRank<=20));
    }
  }
}
console.log('OK · MK47 and K437 · 19 SOL fixtures, three barrels, six leaderboards, ADS, recoil, cadence, movement and hold');
