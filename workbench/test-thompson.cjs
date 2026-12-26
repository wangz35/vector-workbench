// Run with node workbench/test-thompson.cjs. No server or dependencies.
'use strict';
const assert=require('node:assert/strict');
const Lab=require('./engine.js');
const gun=require('./guns/thompson.json');
const close=(actual,expected,tolerance=1e-7)=>assert.ok(
  Math.abs(actual-expected)<tolerance,String(actual)+' differs from '+expected
);
const ordinary='13210000012', meo='13210000014', skeleton='13040000185';
const polymer='13030000212', resonance='13140000039', phantom='13140000033';
const empty=[ordinary,'0','0','0','0'];
const standard=[ordinary,resonance,skeleton,polymer,'0'];
const dd=[0,0,5,0,0], mixed=[1,1,1,1,1];
assert.equal(gun.type,'model');
assert.equal(gun.name,'汤姆逊');
assert.equal(gun.art,'thompson');
assert.equal(gun.barrel,'13020000607');
assert.equal(gun.base.M5,67);
assert.ok(Lab.supportsAxes(gun));
for(const id of [gun.barrel,'13130000172','13050000410','13120000389',
                 '13340000002','13210000013','13110000043','13160000007','13160000010']){
  assert.ok(gun.fixed.includes(id),'Missing fixed item '+id);
}
assert.equal(gun.assemblies.length,1536);
assert.equal(new Set(gun.assemblies.map(ids=>ids.join('/'))).size,1536);
assert.deepEqual(Lab.describe(gun).map(list=>list.length),[2,24,16,4,1]);
const stockTune=gun.parts['13040000247'].tunes.map(id=>gun.tunes[id]).find(t=>t.kind==='position');
// On the kit's slot 67 this control is enabled, unlike its default context.
assert.deepEqual(stockTune.steps.map(v=>v[0]),[2,18,34,50,66,82,98]);
function dial(id,kind,value){
  const tid=gun.parts[id].tunes.find(k=>gun.tunes[k].kind===kind);
  const i=gun.tunes[tid].steps.findIndex(v=>v[0]===value);
  assert.ok(i>=0);
  return {[Lab.token(id,tid)]:i};
}
// Independent references from the frozen DFTTK V3 SOL JS calculator.
// Use the raw GAiming_ADSTime for boundary checks, not a formatted integer.
function reference(ids,counts,reverse,panel,ms,h,v,shake,kick,kh=1,kv=1){
  const picks=reverse?{...dial(gun.barrel,'length',-10),...dial(ids[3],'thickness',-20)}:{};
  const row=Lab.manual(gun,ids,picks,Lab.presets.trial,counts);
  assert.deepEqual(row.panel,panel);
  close(row.ms,ms);close(row.velocity,reverse?728:800,1e-4);
  close(row.h,h);close(row.v,v);close(row.shake,shake);close(row.kick,kick);
  close(row.kickH,kick*kh);close(row.kickV,kick*kv);
  assert.equal(row.points.length,6);
  close(row.score,row.points.reduce((a,b)=>a+b,0));
}
reference(empty,undefined,false,[54,44,44,58,20],390.89949528,
  .7395588613789332,.7395588613789332,.275808,.951808);
reference(standard,undefined,false,[59,67,67,56,4],244.292558402,
  .6835062072139445,.6835062072139445,.32448,.911248);
reference(standard,dd,false,[59,72,72,56,4],223.005640288,
  .6835062072139445,.6835062072139445,.32448,.911248);
reference([ordinary,phantom,skeleton,polymer,'0'],mixed,true,[59,68,60,58,8],
  223.3,.6835062072139445,.6835062072139445,.275808,.911248);
reference([meo,'13140000030','13040000247','13030000213','0'],mixed,true,
  [70,38,38,74,28],416.5079048832,.5117392035328,.67334105728,.109824,.8684,.88,1);
reference([meo,'13140000034','13040000110','13030000210','0'],[2,2,1,0,0],false,
  [74,37,37,68,28],458.38221238962956,.6355554470414425,.4830221397514963,.109824,.8372,1,.92);
const {query}=Lab.create(gun);
const bare=query({mode:'default',coverMode:'none',limit:250});
assert.equal(bare.total,3072);
assert.equal(bare.blocked,48);
assert.equal(bare.count,6);
const locked={filters:standard,mode:'default',limit:250};
const pick=counts=>query({...locked,coverMode:'custom',coverCounts:counts}).rows[0];
close(pick(dd).ms,223.005640288);
close(query({...locked,coverMode:'none'}).rows[0].ms,244.292558402);
for(const weights of Object.values(Lab.presets)){
  const result=query({weights,coverMode:'custom',coverCounts:dd,limit:250});
  assert.equal(result.total,3072);
  assert.equal(result.rows.length,10);
  for(const [i,row] of result.rows.entries()){
    assert.ok(row.ms<250&&row.shake<.90);
    assert.ok(!i||result.rows[i-1].score>=row.score);
    const replay=Lab.manual(gun,row.ids,row.picks,weights,dd);
    for(const k of ['score','ms','h','v','kickH','kickV','velocity'])close(row[k],replay[k]);
  }
}
const covers=Lab.coverOptions(gun);
assert.equal(covers.length,252);
assert.equal(new Set(covers.map(c=>c.counts.join('/'))).size,252);
assert.deepEqual(covers[0].counts,[0,0,0,0,0]);
assert.deepEqual(Lab.coverOptions(gun,'custom',mixed)[0],{
  counts:mixed,control:2,handling:-1,stability:2,hip:4
});
for(const bad of [[1,1,1,1,2],[1,1,1,1,-1],[1,1.5,0,0,0],[1,0,0,0]]){
  assert.throws(()=>Lab.coverOptions(gun,'custom',bad),/护木片/);
}
const winner=[meo,phantom,'13040000110',polymer,'0'];
const automatic=query(),without=query({coverMode:'none'});
assert.deepEqual([automatic.total,automatic.count,automatic.variants],[3072,437,2696189]);
assert.deepEqual([without.count,without.variants],[129,9140]);
assert.equal(automatic.coverOptions,252);
assert.deepEqual(automatic.rows[0].ids,winner);
assert.deepEqual(automatic.rows[0].coverCounts,[2,0,3,0,0]);
close(automatic.rows[0].ms,249.47744518216);
close(automatic.rows[0].score,78.4643985,1e-6);
assert.deepEqual(without.rows[0].ids,[ordinary,phantom,'13040000234',polymer,'0']);
assert.deepEqual(without.rows[0].coverCounts,[0,0,0,0,0]);
close(without.rows[0].ms,248.9210509531);
const noTrial=query({coverMode:'none',weights:Lab.presets.trial}).rows[0];
assert.deepEqual(noTrial.ids,[ordinary,phantom,'13040000110',polymer,'0']);
close(noTrial.score,71.42465448155);
const mixTrial=query({weights:Lab.presets.trial}).rows[0];
assert.deepEqual(mixTrial.ids,winner);
assert.deepEqual(mixTrial.coverCounts,[2,0,3,0,0]);
close(mixTrial.score,76.7770735138);
const detached=Lab.manual(gun,winner,automatic.rows[0].picks,Lab.presets.legacy);
close(detached.ms,263.32664,1e-5);
// Independent movement reads from the SOL JS attribute calculator.
close(automatic.rows[0].walkSpeed,3.686);
close(automatic.rows[0].adsMoveSpeed,2.2078639333627774);
close(detached.adsMoveSpeed,2.067720302736473);
close(without.rows[0].adsMoveSpeed,2.281487509822896);
const testMove=(picks,counts)=>Lab.manual(gun,standard,picks,Lab.presets.legacy,counts);
close(testMove({}).adsMoveSpeed,2.6388074);
const cheek=dial(skeleton,'cheekRestPosition',0);
close(testMove(cheek).adsMoveSpeed,2.7862474);
close(testMove({...cheek,...dial(resonance,'thickness',-20)}).adsMoveSpeed,2.9336874);
assert.ok(testMove({},dd).adsMoveSpeed>testMove({}).adsMoveSpeed);
close(testMove({},dd).walkSpeed,3.686);
const quick=Lab.manual(gun,winner,{...automatic.rows[0].picks,...dial(phantom,'thickness',-20)},
  Lab.presets.legacy,automatic.rows[0].coverCounts);
close(quick.adsMoveSpeed,2.355303933362778);
close(quick.score,automatic.rows[0].score);
close(quick.ms,automatic.rows[0].ms);
assert.ok(!Lab.pass(detached.ms,Lab.defaults));
// Compare the joint ranking to an explicit merge of all 252 fixed-cover rankings.
const scope={filters:winner,variants:true,weights:Lab.presets.trial,top:10};
const byCover=covers.map(c=>query({...scope,coverMode:'custom',coverCounts:c.counts}));
const merged=byCover.flatMap(o=>o.rows).sort((a,b)=>b.score-a.score||a.ms-b.ms);
const joint=query(scope);
assert.deepEqual(joint.rows,merged.slice(0,10));
assert.equal(joint.variants,byCover.reduce((n,o)=>n+o.variants,0));
assert.equal(joint.count,1);
for(const row of joint.rows){
  const manual=Lab.manual(gun,row.ids,row.picks,scope.weights,row.coverCounts);
  assert.deepEqual(row.panel,manual.panel);
  for(const k of ['score','ms','h','v','shake','kickH','kickV','velocity','walkSpeed','adsMoveSpeed'])close(row[k],manual[k]);
}
const normal=query({mode:'normal',filters:winner}).rows[0];
close(normal.ms,249.2);
close(normal.velocity,800,1e-5);
assert.deepEqual(normal.coverCounts,[1,0,4,0,0]);
const relaxed=query({limit:260,filters:winner}).rows[0];
assert.deepEqual(relaxed.coverCounts,[5,0,0,0,0]);
close(relaxed.velocity,728,1e-5);
console.log('OK · Thompson SOL, 3072 configurations, DFTTK reference, 252 cover mixes, rankings and tune replay');
