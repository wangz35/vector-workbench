'use strict';
const Lab = require('./engine.js');
const assert = require('node:assert/strict');
const cases = [
  ['as-val', {limit:250,pullLimit:1.2}],
  ['thompson', {limit:250,pullLimit:1.2}],
  ['svch', {limit:320,pullLimit:1,filters:['','','','','','','','13120000378']}]
];
for(const [id,settings] of cases){
  const gun=require('./guns/'+id+'.json');
  const config={...settings,held:true,top:10,weights:Lab.presets.pull};
  const time=()=>performance.now();
  const start=time(), engine=Lab.create(gun), ready=time();
  const sample=engine.ranking(config), first=time()-ready;
  const runs=[];
  for(let i=0;i<5;i++){
    const t=time(), r=engine.ranking(config);
    runs.push(time()-t);
    assert.deepEqual(r.rows,sample.rows);
  }
  console.log({id,groups:sample.count,variants:sample.variants,setupMs:Math.round(ready-start),firstMs:Math.round(first),repeatMs:runs.map(Math.round),medianMs:Math.round(runs.sort((a,b)=>a-b)[2])});
}
