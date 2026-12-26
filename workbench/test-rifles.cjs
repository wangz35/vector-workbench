// Run with node workbench/test-rifles.cjs. No server or download required.
// The fixtures come from the independent SOL calculator in rifle-refs.mjs.
'use strict';
const assert=require('node:assert/strict');
const Lab=require('./engine.js');
const refs=require('./rifle-refs.json');
const k416=require('./guns/k416.json'), svch=require('./guns/svch.json');
const weights=Lab.presets.trial;
const phantom='13140000033', short='13050000402', standard='13050000399';
const metrics=['ms','velocity','walkSpeed','adsMoveSpeed','h','v','shake','kick','kickH','kickV'];
function close(actual,expected,label,tolerance=1e-7){
  assert.ok(Math.abs(actual-expected)<tolerance,label+' · '+actual+' differs from '+expected);
}
function checkRow(row,ref,label){
  assert.deepEqual(row.panel,ref.panel,label);
  for(const key of metrics)close(row[key],ref[key],label+' '+key,key==='velocity'?1e-4:1e-7);
  assert.equal(row.points.length,weights.length);
  close(row.score,row.points.reduce((a,b)=>a+b,0),label+' total');
}
function dial(g,id,kind){
  return g.parts[id].tunes?.find(t=>g.tunes[t].kind===kind);
}
function picksFor(g,values){
  const picks={};
  for(const [id,tunes] of Object.entries(values))for(const [kind,value] of Object.entries(tunes)){
    const tid=dial(g,id,kind);
    assert.ok(tid,g.id+' missing '+id+' '+kind);
    const i=g.tunes[tid].steps.findIndex(([x])=>Math.abs(x-value)<1e-8);
    assert.ok(i>=0,id+' '+kind+' '+value);
    picks[Lab.token(id,tid)]=i;
  }
  return picks;
}
function hardware(g,c){
  const ids=[c['11/50'],c['4/8']||'0',c['3']||c['38']||'0',c['1']||'0',
    c['1/30']||c['1/43']||'0',c['2/6']||'0'];
  if(g===svch)ids.push(c['4']||standard,c['5']||'13120000377');
  return ids;
}
function replay(g,row){
  const manual=Lab.manual(g,row.ids,row.picks,weights,row.coverCounts);
  checkRow(manual,row,g.id+' replay');
  assert.deepEqual(manual.firing,row.firing);
  close(manual.score,row.score,g.id+' replay score');
}
assert.equal(refs.length,11);
assert.deepEqual(k416.tunes[dial(k416,phantom,'position')].steps.map(v=>v[0]),
  [2,14,26,38,50,62,74,86,98]);
assert.equal(dial(svch,phantom,'position'),undefined);
assert.ok(dial(svch,phantom,'thickness'));
for(const [g,key,size,fixed] of [
  [k416,'k416',170544,['13020000493','13120000234','13340000001']],
  [svch,'svch',279936,['13020000599','13420000005']]
]){
  assert.ok(Lab.supportsAxes(g));
  assert.equal(Lab.totalBuilds(g),size);
  const cols=Lab.describe(g);
  assert.equal(cols.length,g===svch?8:6);
  if(g===svch)assert.deepEqual(cols[6].map(([id])=>id).sort(),[standard,short]);
  for(const id of [...fixed,'13210000013','13160000007','13160000010','13110000043'])
    assert.ok(g.fixed.includes(id),key+' missing '+id);
  assert.equal(g.barrel,fixed[0]);
  const {query}=Lab.create(g);
  const baseRank=query();
  assert.deepEqual([baseRank.total,baseRank.count,baseRank.variants],g===k416?
    [170544,11011,266093766]:[279936,12149,250876697]);
  close(baseRank.rows[0].score,g===k416?74.700108594:80.808721297,key+' default winner');
  for(const r of baseRank.rows){
    assert.ok(r.ms<250&&r.shake<.9);
    close(Lab.manual(g,r.ids,r.picks,Lab.presets.legacy,r.coverCounts).score,r.score,key+' default replay');
  }
  // With hardware locked, compare the accelerated grid to the original
  // exhaustive loop. Include 101 x 101 front and stock settings.
  const chosen=g.assemblies.find(([f,s])=>
    g.parts[f].tunes?.some(t=>g.tunes[t].keys.includes('ads')&&g.tunes[t].steps.length===101)&&
    g.parts[s].tunes?.some(t=>g.tunes[t].keys.includes('ads')&&g.tunes[t].steps.length===101));
  const extra=['13130000224',...(g===svch?[short,'13120000378']:[])];
  const filters=[g.optics[1],...chosen,...extra];
  const compact={...g,optics:[filters[0]],assemblies:[chosen],fixed:g.fixed.concat(extra)};
  const profile=g.profiles.find(p=>p.requires.every(i=>extra.includes(i)));
  if(profile)compact.rms=profile.rms;
  delete compact.extraSlots;
  delete compact.profiles;
  const brute=Lab.create(compact);
  for(const [limit,rounded,inclusive] of [[320,true,true],[420,false,false]]){
    const opts={limit,rounded,inclusive,weights,coverMode:'custom',coverCounts:[1,1,1,0,0]};
    const direct=brute.query(opts),accelerated=query({...opts,filters});
    assert.equal(accelerated.variants,direct.variants);
    assert.equal(accelerated.count,direct.count);
    if(direct.count){
      close(accelerated.rows[0].ms,direct.rows[0].ms,key+' exact grid ms');
      close(accelerated.rows[0].score,direct.rows[0].score,key+' exact grid score');
    }
  }
  if(g===svch){
    const five=query({coverMode:'custom',coverCounts:[0,0,5,0,0]});
    assert.equal(five.total,size/2);
    assert.ok(five.rows.length&&five.rows.every(r=>r.ids[6]===short));
    for(const [mag,n] of [['13120000378',2688],['13120000379',2024]]){
      const scope=['','','','','','','',mag];
      const r=query({filters:scope});
      assert.equal(r.count,n);
      assert.ok(r.rows.every(row=>row.ids[7]===mag&&row.firing.lengths.length===2));
    }
  }
  const cases=refs.filter(r=>r.gun===key);
  assert.equal(cases.length,g===svch?6:5);
  for(const ref of cases){
    const {config:c,label}=ref, ids=hardware(g,c);
    const counts=g.covers.items.map(id=>Object.values(c).filter(x=>x===id).length);
    const limit=g===k416?4:ids[6]===short?5:3;
    assert.equal(Lab.coverLimit(g,ids),limit,label+' slots');
    const picks=picksFor(g,ref.tunes);
    const row=Lab.manual(g,ids,picks,weights,counts);
    checkRow(row,ref,label);
    assert.equal(row.firing.capacity,ref.capacity,label);
    assert.deepEqual(row.firing.lengths,ref.capacity===10?[10]:[10,15],label);
    const intervalScale=ids[5]==='13130000169'?1.15:1;
    assert.equal(row.firing.firstShots,g===k416?0:4,label);
    close(row.firing.firstRpm,(g===k416?60/.0682:700)/intervalScale,label+' opening RPM',1e-5);
    close(row.firing.sustainedRpm,(g===k416?60/.0682:600)/intervalScale,label+' sustained RPM',1e-5);
    replay(g,row);
    const locked={filters:ids,mode:'default',weights,coverMode:'custom',coverCounts:counts,limit:1000};
    const result=query(locked);
    assert.equal(result.total,1,label+' legal hardware');
    // The manual calculator also shows builds rejected by the camera cutoff.
    const base=Lab.manual(g,ids,{},weights,counts);
    assert.equal(result.count,base.shake<.9?1:0,label+' camera cutoff');
    if(result.count){
      checkRow(result.rows[0],base,label+' locked');
      assert.equal(query({...locked,limit:base.ms,inclusive:false}).count,0,label);
      assert.equal(query({...locked,limit:base.ms,inclusive:true}).count,1,label);
    }
    if(['phantom-ur','default-40','short-10'].includes(label)){
      assert.throws(()=>Lab.manual(g,ids,{},weights,[limit+1,0,0,0,0]),/护木片/);
      // Check the full cover search against a separate enumeration of the
      // five types and empty slots, with all calibration dials neutral.
      const manual=[];
      let mixes=0;
      function enumerate(values,left){
        if(values.length===5){
          mixes++;
          const r=Lab.manual(g,ids,{},weights,values);
          if(r.shake<.9&&r.ms<1000)manual.push(r);
          return;
        }
        for(let n=0;n<=left;n++)enumerate([...values,n],left-n);
      }
      enumerate([],limit);
      assert.equal(mixes,({3:56,4:126,5:252})[limit]);
      manual.sort((a,b)=>b.score-a.score||a.ms-b.ms);
      const scope={filters:ids,weights,limit:1000,coverMode:'auto',variants:true,top:10};
      const all=query({...scope,mode:'default'});
      assert.equal(all.variants,manual.length,label+' covers');
      assert.equal(all.rows.length,10);
      for(const [i,r] of all.rows.entries()){
        close(r.score,manual[i].score,label+' cover score');
        close(r.ms,manual[i].ms,label+' cover ADS');
        replay(g,r);
      }
      const tuned=query({...scope,mode:'auto'});
      assert.equal(tuned.rows.length,10);
      for(const r of tuned.rows){
        assert.deepEqual(r.ids,ids);
        assert.ok(r.coverCounts.reduce((a,b)=>a+b,0)<=limit);
        replay(g,r);
      }
    }
  }
}
console.log('OK · K416 and SVCH · 11 SOL references, firing cadence, cover limits, filtered rankings and replay');
