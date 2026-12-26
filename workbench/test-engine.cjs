// Run with node workbench/test-engine.cjs. Only built-in modules are needed.
'use strict';
const assert = require('node:assert/strict');
const lab = require('./engine.js');
const gun = require('./guns/as-val.json');
assert.equal(gun.name,'AS Val');
assert.equal(gun.covers,undefined);
const {query} = lab.create(gun);
const weights = [32, 28, 15, 10, 15];

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-7, actual + ' differs from ' + expected);
}
function dial(id, kind) {
  const tid = gun.parts[id].tunes.find(k => gun.tunes[k].kind === kind);
  assert.ok(tid, 'missing ' + kind + ' on ' + id);
  return {key: lab.token(id, tid), steps: gun.tunes[tid].steps};
}
function value(row, id, kind) {
  const {key, steps} = dial(id, kind);
  return steps[row.picks[key]][0];
}
function pick(id, kind, n) {
  const {key, steps} = dial(id, kind);
  const index = steps.findIndex(step => step[0] === n);
  assert.ok(index >= 0);
  return {[key]: index};
}

// Frozen reference values from the Python solver on 20261210-midseason-balance.1.
const ref = query();
assert.deepEqual(ref.weights, weights);
assert.equal(ref.total, 9648);
assert.equal(ref.blocked, 832);
assert.equal(ref.count, 1939);
assert.equal(ref.variants, 1725003);
close(ref.fastest, 168.456759585);
assert.equal(ref.rows.length, 10);
assert.equal(new Set(ref.rows.map(r => r.ids.join('|'))).size, 10);
const scores250 = [72.619933323, 71.157369956, 70.602398745, 70.587695461, 70.536100698,
  70.510609497, 70.394502408, 70.212637049, 69.744555604, 69.512656348];
for (const [i, r] of ref.rows.entries()) {
  close(r.score, scores250[i]);
  assert.ok(r.ms < 250 && r.shake < 0.9);
  assert.equal(r.points[4], 15);
  close(r.score, r.points.reduce((a,b) => a+b));
  const replay = lab.manual(gun, r.ids, r.picks, weights);
  for (const k of ['score', 'ms', 'h', 'v', 'kick', 'shake', 'velocity','walkSpeed','adsMoveSpeed']) close(replay[k], r[k]);
}
const [first, second] = ref.rows;
const [micro, phantom, anchor, scorpio] = first.ids;
const [, resonance, skeleton] = second.ids;
assert.deepEqual(first.ids.map(id => gun.parts[id].name),
  ['微型瞄具增高架', '幻影垂直握把', '锚点导轨后托', '天蝎座后握把', '默认']);
assert.deepEqual(first.panel, [67, 57, 49, 59, 45]);
close(first.ms, 249.761749963);
close(first.h, 0.571491458);
close(first.v, 0.571491458);
close(first.shake, 0.32448);
close(first.kick, 0.869294899);
close(first.velocity, 354.9);
// DFTTK SOL handling.walkSpeed and handling.adsMoveSpeed, preservePrecision.
close(first.walkSpeed,3.520);
close(first.adsMoveSpeed,1.846208146938183);
const thin=lab.manual(gun,first.ids,{...first.picks,...pick(phantom,'thickness',-20)},weights);
close(thin.adsMoveSpeed,1.987008146938183);
close(thin.ms,first.ms);
close(thin.score,first.score);
const sample=[micro,'13140000039','13040000185',scorpio,'0'];
const cheek=pick(sample[2],'cheekRestPosition',0);
close(lab.manual(gun,sample,{},weights).adsMoveSpeed,2.2901320915968);
close(lab.manual(gun,sample,cheek,weights).adsMoveSpeed,2.4309320915968);
close(lab.manual(gun,[micro,'13140000022',sample[2],scorpio,'0'],{},weights).adsMoveSpeed,1.82512);
const oldGun={...gun};
delete oldGun.movement;
assert.equal(lab.manual(oldGun,first.ids,first.picks,weights).adsMoveSpeed,undefined);
assert.equal(value(first, phantom, 'position'), 26);
assert.equal(value(first, anchor, 'position'), 2);
assert.equal(value(first, anchor, 'weight'), 50);
assert.equal(value(first, scorpio, 'thickness'), -20);
assert.equal(value(first, scorpio, 'weight'), 50);
assert.equal(value(first, gun.barrel, 'length'), -10);
assert.equal(value(first, gun.barrel, 'weight'), 50);

// Previous CSV reports used a strict 260 boundary and inclusive 280/320.
for (const [limit, inclusive, count, ms, score, pos] of [
  [260, false, 2573, 258.85950295, 72.89424177, 58],
  [280, true,  4185, 279.72767882, 73.77078295, 42],
  [320, true,  7708, 297.23997621, 73.79414764, 98],
]) {
  const out = query({limit, inclusive, top: 1});
  assert.equal(out.count, count);
  assert.equal(out.rows.length, 1);
  close(out.rows[0].ms, ms);
  close(out.rows[0].score, score);
  assert.equal(value(out.rows[0], phantom, 'position'), pos);
}
const all = query({variants: true});
assert.equal(all.count, ref.count);
assert.equal(all.variants, ref.variants);
assert.deepEqual(all.rows[0], first);
assert.deepEqual(all.rows[1].ids, first.ids);
assert.equal(value(all.rows[1], phantom, 'position'), 18);
assert.deepEqual(query({rounded: true}).rows[0], all.rows[1]);
assert.equal(query({filters: [micro, '', '', '', '']}).count, 1149);
assert.deepEqual(query({filters: second.ids}).rows, [second]);
assert.deepEqual(query({limit: 150}).rows, []);

// Reweight before selecting a tune, rather than reranking prior winners.
assert.deepEqual(lab.normalize(weights.map(n => n / 2)), weights);
const cam = query({weights: [10, 10, 45, 20, 15]}).rows[0];
close(cam.ms, 249.273432871);
close(cam.score, 76.475756567);
const equal = query({limit: 280, weights: [1, 1, 1, 1, 1]}).rows[0];
close(equal.ms, 267.218894973);
close(equal.score, 72.052964164);
assert.equal(value(equal, phantom, 'position'), 2);
const speed = query({weights: [0, 0, 0, 0, 1]}).rows[0];
assert.equal(speed.score, 100);
close(speed.ms, ref.fastest);

const untuned = query({mode: 'default'});
assert.equal(untuned.count, 228);
assert.equal(untuned.variants, untuned.count);
close(untuned.rows[0].ms, 248.739188334);
close(untuned.rows[0].score, 56.686139536);
assert.equal(value(untuned.rows[0], gun.barrel, 'length'), 0);
assert.equal(value(query({mode:'normal'}).rows[0], gun.barrel, 'length'), 0);
const neutral = query({mode:'neutral'}).rows[0];
assert.equal(value(neutral, resonance, 'weight'), 0);
close(neutral.ms, 238.8407174475);
const longer = query({mode:'length', length:-9.8}).rows[0];
close(longer.velocity, 355.602);
close(longer.score, first.score);
assert.ok(longer.ms > first.ms && longer.ms < 250);
assert.deepEqual(query().rows[0], first); // No stale plan after switching modes.

// Three observed sets of integer ADS readings with stock and grip swaps.
const ur = '13040000110';
const reverse = {...pick(gun.barrel, 'length', -10), ...pick(scorpio, 'thickness', -20)};
for (const [stock, picks, expected] of [
  [skeleton, {}, [296,257,249]],
  [skeleton, reverse, [275,239,228]],
  [ur, reverse, [342,310,283]],
]) {
  const readings = ['0', resonance, phantom].map(front =>
    Math.round(lab.manual(gun, [micro,front,stock,scorpio,'0'], picks, weights).ms));
  assert.deepEqual(readings, expected);
}

// A small synthetic records pack has no dependence on the AS Val model.
const base = {front:'F', h:0.7, v:0.7, shake:0.575, kick:0.8};
const pack = {schema:1, type:'records', id:'sample', name:'Sample', rows:[
  {...base, ms:249.5, tune:'B'}, {...base, ms:249.4, tune:'A'},
  {...base, ms:250, front:'G'}, {...base, ms:250.1, front:'H'},
  {...base, ms:190, front:'I', shake:0.9},
]};
const records = lab.create(pack);
const record = records.query();
assert.equal(record.rows[0].walkSpeed,undefined);
const moved=lab.create({...pack,rows:[{...base,ms:249.4,walkSpeed:3.8,adsMoveSpeed:2.5}]}).query().rows[0];
assert.equal(moved.walkSpeed,3.8);
assert.equal(moved.adsMoveSpeed,2.5);
close(moved.score, record.rows[0].score);
assert.equal(record.total, 4);
assert.equal(record.count, 1);
assert.equal(record.variants, 2);
assert.equal(record.rows[0].tune, 'A');
close(record.rows[0].score, 57.5);
assert.equal(records.query({variants:true}).rows.length, 2);
assert.equal(records.query({rounded:true}).variants, 1);
assert.equal(records.query({inclusive:true}).count, 2);
assert.equal(records.query({rounded:true, inclusive:true}).count, 3);
assert.equal(records.query({filters:['','G','','',''], inclusive:true}).rows[0].ms, 250);

for (const bad of [
  {top: 0}, {top: 1.5}, {top: 201}, {limit: 0}, {limit: NaN}, {limit: 5001},
  {weights:[0,0,0,0,0]}, {weights:[0,-1,0,0,1]}, {weights:[NaN,1,1,1,1]}, {weights:[1]},
  {mode:'length', length:-9.9},
]) assert.throws(() => query(bad));
for (const bad of [
  {...gun, assemblies:[['missing','0','0','0']]}, {...gun, curves:{}},
  {...gun,movement:{...gun.movement,delta:{start:-1,values:[NaN]}}},
  {...pack,rows:[{...base,ms:210,walkSpeed:-1}]},
  {...pack, schema:2}, {...pack, id:'../a'}, {...pack, rows:[]},
  {...pack, rows:[{...base,ms:-1}]}, {...pack, rows:[{...base,ms:100,h:Infinity}]},
]) assert.throws(() => lab.create(bad));

console.log('OK · AS Val reference ranks, tuning, filters, manual ADS, custom weights, records and validation');
