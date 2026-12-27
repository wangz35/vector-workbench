'use strict';
const $=id=>document.getElementById(id);
const many=selector=>[...document.querySelectorAll(selector)];
const icon=id=>`<svg class="ico" aria-hidden="true"><use href="#${id}"/></svg>`;
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const int=n=>n.toLocaleString('en-US');
const fmt=(n,d=2)=>Number(n).toFixed(d);
const speed=n=>n==null?'—':fmt(n,3);
const speedText=r=>`持枪行走 ${speed(r.walkSpeed)} m/s　开镜移动 ${speed(r.adsMoveSpeed)} m/s`;
const signed=v=>(v>0?'+':'')+v;
const idx=n=>String(n).padStart(2,'0');
const modelLabels={pull:'下拉优先',legacy:'原版',split:'双轴对照',trial:'双轴实验'};
const modelHelp={pull:'垂直只筛选，水平优先计分',legacy:'合并计算枪跳',split:'只拆分枪跳方向',trial:'提高水平控枪权重'};
const pullTag=(r,n=3)=>r.pullRatio==null?'—':fmt(r.pullRatio,n)+'×';
const pullDescription=r=>r.pullRatio==null?'缺少弹道或下拉速度':`前 ${r.pullShots} 发 · 均速 ${fmt(r.pullSpeed,4)} 单位/秒 · 满改 AS Val 的 ${pullTag(r,6)}`;
const pullRule=()=>q.pullLimit==null?'下拉不限':'下拉 ≤ '+Number(q.pullLimit)+'×';
const pullHelp=`<h3>满改 AS Val · 固定为 1.00×</h3>
 <p>海啸长枪管 −10 mm / +50 g，45 发，幻影位置 98，UR 特种位置 2 / +50 g，天蝎座厚度 −20 mm / +50 g。双增高、全景红点、镭指关闭。开镜 297.24 ms，前 15 发平均下拉 ${fmt(Lab.pullReference,4)} 单位/秒。更换当前枪械或筛选条件不会改变参照。</p>
 <h3>平均下拉负担</h3>
 <p>累计基础垂直上移 ÷ 首发到末发的实际秒数 ÷ 参照均速。统计前 15 发，SVCH 10 发弹匣取前 10 发。按实际射速分段计算，含变速枪口和导气箍。1.20× 允许平均下拉速度高出参照 20%。只比较同一灵敏度与视角设置下的基础轨迹，枪跳和单次峰值不参与这条限制。</p>
 <p>所有预设在排名之前按未取整倍数筛选。关闭「下拉负担」可查看全部倍数和缺数据的记录。「下拉优先」默认将垂直后坐权重设为 0，避免重复计分，其他权重仍可调整。</p>`;
$('pullInfo').onclick=()=>show('下拉负担',pullHelp);
const holdRuleName=()=>q.holdRule==='custom'?(Number.isInteger(q.holdTarget)&&q.holdTarget>0?`自定 ${q.holdTarget} 发 · 屏息 ≥ ${q.holdTarget} 秒`:'请填写发数'):q.holdRule==='duration'?'屏息时长 ≥ 清匣耗时':'屏息秒数 ≥ 弹匣发数';
const shootMode=()=>q.held?'屏息':'非屏息';
const holdHelpText=`<h3>同一套配装，两种射击状态</h3>
  <p>非屏息页按原始弹道排名，屏息页在同样的配件、精校和权重条件下重新搜索。两页共用固定的非屏息满改 AS Val 下拉参照，便于直接比较。</p>
  <h3>非屏息排名</h3>
  <p>只把屏息榜已入围的全部方案切换到非屏息状态，按原权重重新排名。下拉负担与开镜耗时不再筛选，开镜耗时仍按原权重计分。同分时开镜更快的靠前。单独打开的非屏息页仍按该页的筛选条件计算。</p>
  <p>配装榜保留每组屏息得分最高的那套精校与护木片，精校榜保留所有入围档位。即使只显示前 10 行，入围的 2,000 组也会全部参加重排。金色显示前 20 名，20+ 表示第 21 名及以后。</p>
  <h3>屏息入榜条件</h3>
  <p>默认按你的规则，每 1 发预留 1 秒，45 发至少要 45 秒，等于也通过。只比较未取整的时长。这个条件是筛选偏好，未实测每发消耗。</p>
  <p>点 30、35 或 45 发可切换到「自定义发数」，也可手输整数。选 30 发时所有配装只需满足屏息 ≥ 30 秒。该值只改时长门槛，不改变真实弹匣、射速、下拉窗口或评分权重。如需限制实际弹容量，请使用「限定配件」。</p>
  <p>可选「清空弹匣耗时」以首发至末发的射击间隔之和为准，计算变速、枪口和导气箍，不含预先屏息、换弹、射击额外消耗。此选项只估算连续射击所需时间。</p>
  <h3>后坐与独立评分</h3>
  <p>按实际据枪稳定性增量查烽火曲线。基础时长除以消耗倍率得到可用秒数。水平及垂直后坐分别乘以屏息系数，再重新计算下拉负担、两轴残差和综合分。系数 0.76 表示两轴各减少 24%。不额外奖励时长。开火镜晃、枪跳、移速和开镜耗时保留各自参数。</p>
  <p>默认「下拉优先」通过门槛筛选垂直后坐，垂直项权重为 0。要把两轴都计入分数，可以切换为「原版」或自定义权重。详情里的对照数值来自相同的硬件和精校，未达条件的屏息预估不进入屏息榜。</p>`;
$('holdHelp').onclick=()=>show('屏息模式说明',holdHelpText);
let names,colors,model='legacy',modelMemory={},compareId=0;
const dual=()=>q.weights.length===6;
const customized=()=>q.weights.some((n,i)=>n!==Lab.presets[model][i]);
const modelName=()=>modelLabels[model]+(customized()?' · 自定义':'');
const factors=r=>dual()?[r.h,r.v,r.shake,r.kickH,r.kickV]:[r.h,r.v,r.shake,r.kick];
const factorNames=()=>dual()?['水平后坐','垂直后坐','镜晃','水平枪跳','垂直枪跳']:['水平后坐','垂直后坐','镜晃','枪跳'];
const validWeights=(values,n)=>Array.isArray(values)&&values.length===n&&values.every(v=>Number.isFinite(v)&&v>=0&&v<=100)&&values.some(v=>v>0);
const coreSockets=['镜架','前握把','枪托','后握把','底座'];
let sockets;
const extended=()=>sockets.length>coreSockets.length;
const prefsKey='vector-lab-1';
const builtins=JSON.parse($('data').textContent);
const guns=new Map(builtins.map(g=>[g.id,g]));
// The MK47 profiles share one library entry. Their handguards, grip
// compatibility and ammo profiles change together with the barrel.
const mkProfiles=['mk47','mk47-aozhan'].filter(id=>guns.has(id));
const isMK=id=>mkProfiles.includes(id);
const arPads=id=>isMK(id)||id==='k416'||id==='k437';
function libraryList(){
  const active=isMK(gun?.id)?gun.id:isMK(preferences.mkBarrel)?preferences.mkBarrel:mkProfiles[0];
  return [...guns.values()].filter(g=>!isMK(g.id)||g.id===active);
}
let gun, options, db, q, result, timer, worker, localEngine, current=0, toastTimer, preferences={};
let pendingQuery=null, working=false;
try{preferences=JSON.parse(localStorage.getItem(prefsKey)||'{}')||{}}catch{}
for(const [id,values] of Object.entries(Lab.presets)){
  const saved=preferences.modelMemory?.[id];
  modelMemory[id]=validWeights(saved,values.length)?[...saved]:[...values];
}
if(!preferences.modelMemory&&validWeights(preferences.q?.weights,5))modelMemory.legacy=[...preferences.q.weights];
function savePrefs(){
  modelMemory[model]=[...q.weights];
  const covers={...preferences.covers};
  if(gun.covers)covers[gun.id]={mode:q.coverMode,counts:[...q.coverCounts]};
  preferences={id:gun.id,mkBarrel:isMK(gun.id)?gun.id:preferences.mkBarrel,q:structuredClone(q),model,modelMemory:structuredClone(modelMemory),
    covers,lastAxes:Lab.supportsAxes(gun)?model:preferences.lastAxes};
  try{localStorage.setItem(prefsKey,JSON.stringify(preferences))}catch{}
}
function flash(text,err=false){
  const t=$('toast');
  if($('modal').open)$('modal').append(t);else document.body.append(t);
  t.hidden=false;t.className=err?'error':'';t.textContent=text;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>t.hidden=true,3200);
}
function show(title,html,drawer=false){
  $('modal').className=drawer?'drawer':'';
  $('modalTitle').textContent=title;
  $('modalBody').innerHTML=html;
  $('modalBody').scrollTop=0;
  $('toast').hidden=true;
  if(!$('modal').open)$('modal').showModal();
  $('closeModal').focus({preventScroll:true});
}
$('closeModal').onclick=()=>$('modal').close();
$('modal').addEventListener('click',event=>{
  if(event.target!==$('modal'))return;
  const b=$('modal').getBoundingClientRect();
  if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)$('modal').close();
});
function download(name,data,type='application/json'){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([data],{type}));
  link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);
}
function bar(el){
  el.style.setProperty('--fill',100*(+el.value-Number(el.min))/(Number(el.max)-Number(el.min))+'%');
}
function filterChoices(){
  $('filterForm').innerHTML=options.map((list,i)=>`<label>${esc(sockets[i])}<select id="filter${i}"><option value="">全部</option>${list.map(([id,n])=>`<option value="${esc(id)}">${esc(slotName(i,id,n))}</option>`).join('')}</select></label>`).join('');
  options.forEach((list,i)=>{
    $('filter'+i).parentElement.hidden=gun.type==='model'&&i===4&&list.length===1&&list[0][0]==='0';
    if(!list.some(([id])=>id===q.filters[i]))q.filters[i]='';
    $('filter'+i).value=q.filters[i];
    $('filter'+i).onchange=e=>{q.filters[i]=e.target.value;syncFilters();run();};
  });
}
function syncFilters(){
  q.filters.forEach((id,i)=>$('filter'+i).value=id);
  const n=q.filters.filter((id,i)=>id&&!$('filter'+i).parentElement.hidden).length;
  $('filterCount').textContent=n?`已限定 ${n} 项`:'全部';
  syncCovers();
}
function syncThreshold(){
  $('operator').value=q.inclusive?'le':'lt';
  $('msRange').value=q.limit;bar($('msRange'));
  $('rounded').checked=q.rounded;
  many('.presets button').forEach(btn=>btn.classList.toggle('active',+btn.textContent===q.limit));
}
function syncPull(editing=false){
  const enabled=q.pullLimit!=null, value=q.pullLimit??q.lastPull??Lab.defaultPullLimit;
  $('pullEnabled').checked=enabled;
  if(!editing)$('pullLimit').value=Number.isFinite(value)?String(+value.toFixed(2)===value?value.toFixed(2):value):'';
  $('pullLimit').disabled=$('pullRange').disabled=!enabled;
  $('pullRange').value=value;bar($('pullRange'));
  $('pullHint').textContent=enabled?value>0?'≤ '+fmt(value*Lab.pullReference,2)+'/秒':'需大于 0':'不限';
}
function togglePull(enabled){
  q.pullLimit=enabled?(q.lastPull??Lab.defaultPullLimit):null;
  syncPull();weightInfo();run();
}
$('pullEnabled').onchange=e=>togglePull(e.target.checked);
$('pullLimit').oninput=$('pullRange').oninput=e=>{
  q.pullLimit=e.target.valueAsNumber;
  if(q.pullLimit>0&&Number.isFinite(q.pullLimit))q.lastPull=q.pullLimit;
  syncPull(e.target.id==='pullLimit');run(120);
};
$('pullLimit').onblur=()=>{if(q.pullLimit!=null&&!(q.pullLimit>0))togglePull(true);else syncPull();};
function syncMode(){
  const t=Lab.lengthTune(gun);
  $('strategy').hidden=gun.type!=='model';
  $('mode').value=q.mode;
  $('mode').querySelectorAll('[value=normal],[value=length]').forEach(o=>o.disabled=!t);
  $('lengthBox').hidden=q.mode!=='length'||!t;
  if(t){
    let i=t.steps.findIndex(v=>v[0]===q.length);
    if(i<0){i=t.steps.findIndex(v=>v[0]===t.default);q.length=t.default;}
    $('length').min=0;$('length').max=t.steps.length-1;$('length').value=i;bar($('length'));
    $('lengthOutput').textContent=signed(q.length)+' mm';
  }
}
const coverLabels={auto:'自动混搭',none:'无贴片',custom:'自选数量'};
function coverText(row,full=false){
  if(!gun.covers)return '';
  return row.coverCounts.map((n,i)=>n?gun.parts[gun.covers.items[i]][full?'name':'short']+'×'+n:'')
    .filter(Boolean).join(full?'、':' · ')||'无贴片';
}
function coverEffect(a){
  return [['D3','控制'],['D5','操控'],['D6','据枪'],['D4','腰射']].filter(([k])=>a[k])
    .map(([k,n])=>n+signed(a[k])).join('　');
}
function setupCovers(keep=false){
  $('coverBox').hidden=!gun.covers;
  $('rearHead').textContent=gun.covers&&!extended()?'后握 / 护木片':'后握把';
  if(!gun.covers)return;
  const saved=!keep&&preferences.covers?.[gun.id];
  if(Array.isArray(saved?.counts)){q.coverMode=saved.mode;q.coverCounts=[...saved.counts];}
  try{
    Lab.coverOptions(gun,'custom',q.coverCounts);
    if(!Object.hasOwn(coverLabels,q.coverMode))q.coverMode='auto';
  }catch{
    if(q.coverMode!=='none')q.coverMode='auto';
    q.coverCounts=gun.covers.items.map(()=>0);
  }
  $('coverRows').innerHTML=gun.covers.items.map((id,i)=>{
    const p=gun.parts[id];
    return `<label><span>${esc(p.name)}<small>${coverEffect(p.add)}</small></span>
      <select id="cover${i}" aria-label="${esc(p.name)}数量">${Array.from({length:gun.covers.slots.length+1},(_,j)=>`<option>${j}</option>`).join('')}</select></label>`;
  }).join('');
  gun.covers.items.forEach((_,i)=>$('cover'+i).onchange=e=>{
    q.coverCounts[i]=+e.target.value;syncCovers();run();
  });
}
const coverCount=counts=>counts.reduce((s,n)=>s+n,0);
function coverLimits(){
  if(gun.id==='svch')return '原装护木最多 3 片，短护木最多 5 片。';
  return Object.entries(gun.covers.limits||{}).map(([id,n])=>`${gun.parts[id].name}最多 ${n} 片，超过时自动排除该配件。`).join('');
}
function syncCovers(){
  if(!gun.covers)return;
  const custom=q.coverMode==='custom',max=Lab.coverLimit(gun,q.filters);
  const used=coverCount(q.coverCounts);
  many('[data-cover]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.cover===q.coverMode));
  $('coverCustom').hidden=!custom;
  $('coverHint').textContent=q.coverMode==='auto'?`0–${max} 片 · ${Lab.coverOptions(gun).filter(c=>coverCount(c.counts)<=max).length} 种`:`已装 ${custom?used:0} / ${max}`;
  const burstNote=gun.id==='svch'&&(!q.filters[7]||q.filters[7]==='13120000377')?
    '10 发弹匣只评前 10 发。想比较 15 发连射，可在下方限定 25 或 40 发弹匣。':'';
  $('coverNote').textContent=custom&&used>max?`所选配件最多可装 ${max} 片，请减少数量或解除配件限制。`:coverLimits()+burstNote;
  $('coverNote').hidden=!$('coverNote').textContent;
  $('coverNote').classList.toggle('warning',custom&&used>max);
  if(gun.covers.limits)for(const option of many('#filterForm option')){
    const limit=gun.covers.limits[option.value];
    option.disabled=custom&&limit!=null&&used>limit&&!option.selected;
  }
  if(!custom)return;
  q.coverCounts.forEach((n,i)=>{
    const el=$('cover'+i);el.value=n;
    for(const option of el.options)option.disabled=+option.value>Math.max(0,max-used+n);
  });
  const [a]=Lab.coverOptions(gun,'custom',q.coverCounts);
  $('coverStats').textContent=coverEffect({D3:a.control,D5:a.handling,D6:a.stability,D4:a.hip})||'无属性变化';
}
many('[data-cover]').forEach(btn=>btn.onclick=()=>{
  q.coverMode=btn.dataset.cover;syncCovers();run();
});
$('clearCovers').onclick=()=>{q.coverCounts=gun.covers.items.map(()=>0);syncCovers();run();};
function syncTab(){
  $('gearTab').setAttribute('aria-pressed',!q.variants);
  $('variantTab').setAttribute('aria-pressed',q.variants);
}
function syncBreath(editing=false){
  $('normalPage').setAttribute('aria-pressed',!q.held);
  $('heldPage').setAttribute('aria-pressed',q.held);
  document.body.classList.toggle('heldMode',q.held);
  $('holdSettings').hidden=!q.held;
  $('holdRule').value=q.holdRule;
  $('targetInput').hidden=q.holdRule!=='custom';
  if(!editing)$('holdTarget').value=q.holdTarget;
  many('[data-target]').forEach(b=>b.setAttribute('aria-pressed',q.holdRule==='custom'&&q.holdTarget===+b.dataset.target));
  $('pageStatus').textContent=q.held?holdRuleName():'常规连射 · 点击配装可对比屏息效果';
  $('scoreTitle').textContent=q.held?'屏息分':'综合分';
  $('normalRankHead').hidden=!q.held;
  $('bestTitle').textContent=q.held?'最高屏息分':'最高评分';
}
function selectBreath(held){
  if(q.held===held)return;
  q.held=held;syncBreath();run();
}
$('normalPage').onclick=()=>selectBreath(false);
$('heldPage').onclick=()=>selectBreath(true);
$('holdRule').onchange=e=>{q.holdRule=e.target.value;syncBreath();run();};
many('[data-target]').forEach(b=>b.onclick=()=>{
  q.holdRule='custom';q.holdTarget=+b.dataset.target;syncBreath();run();
});
$('holdTarget').oninput=e=>{
  q.holdTarget=e.target.valueAsNumber;syncBreath(true);run(200);
};
$('holdTarget').onblur=()=>{
  if(!Number.isInteger(q.holdTarget)||q.holdTarget<1||q.holdTarget>10000){
    q.holdTarget=preferences.q?.holdTarget||30;syncBreath();run();
  }
};
function syncInputs(){
  $('ms').value=q.limit;$('topN').value=q.top;
  syncThreshold();syncPull();syncMode();syncTab();syncFilters();syncBreath();
}
function weightInfo(){
  $('modelDesc').textContent=customized()?'当前方案已自定义':model==='pull'&&q.pullLimit==null?'下拉不限，水平优先计分':modelHelp[model];
  const sum=q.weights.reduce((s,n)=>s+n,0);
  $('weightSum').textContent='合计 '+Number(sum.toFixed(3));
  $('stack').innerHTML=q.weights.map((w,i)=>w?`<i style="flex:${w};background:${colors[i]}" title="${names[i]} ${fmt(100*w/sum,1)}%"></i>`:'').join('');
}
function weightInputs(){
  $('modelBar').hidden=!Lab.supportsAxes(gun);
  many('[data-model]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.model===model));
  names=[...factorNames(),'开镜速度'];
  colors=['#64efcd','#4ecbda','#84a8ff','#b19bfa',...(dual()?['#e6a4da']:[]),'#fbbe72'];
  $('weightBox').innerHTML=names.map((name,i)=>`<div class="weight" style="--accent:${colors[i]}">
    <label for="w${i}">${name}</label><input type="range" class="bar" min="0" max="100" aria-label="${name}权重" id="bar${i}" value="${q.weights[i]}">
    <input type="number" step="1" min="0" max="100" aria-label="${name}权重数值" id="w${i}" value="${q.weights[i]}"></div>`).join('');
  names.forEach((_,i)=>{
    const range=$('bar'+i), n=$('w'+i);
    bar(range);
    range.oninput=()=>{n.value=range.value;n.oninput();};
    n.oninput=()=>{
      if(n.value!==''&&(+n.value<0||+n.value>100))n.value=Math.max(0,Math.min(100,+n.value));
      q.weights[i]=+n.value;range.value=n.value;bar(range);weightInfo();run(75);
    };
    n.onblur=()=>{n.value=q.weights[i];};
  });
  weightInfo();
}
$('operator').onchange=e=>{q.inclusive=e.target.value==='le';run();};
$('ms').oninput=e=>{q.limit=+e.target.value;syncThreshold();run(140);};
$('msRange').oninput=e=>{$('ms').value=e.target.value;q.limit=+e.target.value;syncThreshold();run(65);};
$('rounded').onchange=e=>{q.rounded=e.target.checked;run();};
many('.presets button').forEach(btn=>btn.onclick=()=>{
  q.limit=Number(btn.textContent);$('ms').value=q.limit;syncThreshold();run();
});
$('topN').oninput=e=>{q.top=+e.target.value;run(120);};
$('mode').onchange=e=>{q.mode=e.target.value;syncMode();run();};
$('length').oninput=e=>{q.length=Lab.lengthTune(gun).steps[+e.target.value][0];syncMode();run(100);};
$('gearTab').onclick=()=>{q.variants=false;syncTab();run();};
$('variantTab').onclick=()=>{q.variants=true;syncTab();run();};
many('[data-model]').forEach(btn=>btn.onclick=()=>{
  if(model===btn.dataset.model)return;
  if(validWeights(q.weights,Lab.presets[model].length))modelMemory[model]=[...q.weights];
  model=btn.dataset.model;q.weights=[...modelMemory[model]];weightInputs();run();
});
$('resetWeights').onclick=()=>{q.weights=[...Lab.presets[model]];weightInputs();run();};
function defaultQuery(){
  const query=structuredClone(Lab.defaults);
  query.pullLimit=query.lastPull=Lab.defaultPullLimit;
  query.filters=options.map(()=>'');
  if(gun.covers)query.coverCounts=gun.covers.items.map(()=>0);
  return query;
}
$('clearParts').onclick=()=>{q.filters=options.map(()=>'');syncFilters();run();};
$('resetFilter').onclick=()=>{
  q={...defaultQuery(),weights:q.weights,held:q.held};$('filters').open=false;
  syncInputs();run();
};

many('[data-barrel]').forEach(btn=>btn.onclick=()=>{
  const next=guns.get(btn.dataset.barrel);
  if(!isMK(gun.id)||!next||next===gun)return;
  activate(next,false,true);
});
function activate(g,restore=false,switchBarrel=false){
  const prior=switchBarrel?structuredClone(q):null;
  options=Lab.describe(g);
  gun=g;
  sockets=[...coreSockets,...(g.extraSlots||[]).map(s=>s.name)];
  if(arPads(g.id))sockets[4]='底座/握把片';
  const saved=prior||(restore&&preferences.q);
  q=defaultQuery();
  if(saved&&validWeights(saved.weights,saved.weights?.length===6?6:5)
    &&Array.isArray(saved.filters)&&saved.filters.length===options.length){
    Object.assign(q,structuredClone(saved));
  }else if(preferences.q){
    const prev=preferences.q;
    for(const k of ['limit','inclusive','rounded','top'])if(prev[k]!=null)q[k]=prev[k];
    for(const k of ['pullLimit','lastPull','held','holdRule','holdTarget'])if(Object.hasOwn(prev,k))q[k]=prev[k];
  }
  q.held=q.held===true;
  if(!['custom','duration','capacity'].includes(q.holdRule))q.holdRule='capacity';
  if(!Number.isInteger(q.holdTarget)||q.holdTarget<1||q.holdTarget>10000)q.holdTarget=30;
  const last=switchBarrel?model:preferences.lastAxes||preferences.model;
  const oldDefault=!Object.hasOwn(preferences.q||{},'pullLimit')&&last==='legacy'&&
    modelMemory.legacy.every((v,i)=>v===Lab.presets.legacy[i]);
  model=Lab.supportsAxes(g)?(!oldDefault&&Object.hasOwn(Lab.presets,last)?last:'pull'):'legacy';
  q.weights=[...(prior?.weights||modelMemory[model])];
  if(g.type!=='model'||!['auto','normal','length','neutral','default'].includes(q.mode))q.mode='auto';
  $('gunName').textContent=g.name;
  $('gameMode').textContent=g.mode||'烽火地带 · PC';
  $('gunInfo').textContent=g.summary||(g.type==='model'?'本地模型':int(g.rows.length)+' 条本地配装记录');
  $('gunInfo').title=$('gunInfo').textContent;
  $('fixedCount').textContent=g.type==='model'?`固定配件 · ${g.fixed.length} 项`:'查看数据说明';
  for(const art of many('#gunArt>[data-art]'))art.hidden=art.dataset.art!==g.art;
  $('gunArt').hidden=!$('gunArt').querySelector('[data-art]:not([hidden])');
  $('genericArt').hidden=!$('gunArt').hidden;
  $('dataStamp').textContent=[g.source||'本地录入',g.version,g.type==='model'?'完整模型':(g.rms?'记录 · RMS':'记录 · 线性估算')].filter(Boolean).join('   /   ');
  $('libCount').textContent=idx(libraryList().length);
  $('barrelBox').hidden=!isMK(g.id)||mkProfiles.length<2;
  if(!$('barrelBox').hidden){
    $('barrelHint').textContent=`${options[1].length-1} 种前握 · ${g.covers.slots.length} 片`;
    many('[data-barrel]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.barrel===g.id));
  }
  filterChoices();setupCovers(switchBarrel);syncInputs();weightInputs();$('filters').open=q.filters.some(Boolean);
  if(prior){
    const changes=[];
    if(prior.filters[1]&&!q.filters[1])changes.push('已解除不兼容的前握把限制');
    if(prior.coverMode==='custom'&&q.coverMode!=='custom')changes.push('护木片超出容量，已改为自动混搭');
    if(changes.length)flash(changes.join(' · '));
  }
  if($('modal').open)$('modal').close();
  result=null;$('rows').innerHTML='';$('best').textContent='—';$('bestTime').textContent='—';
  if(worker)worker.terminate();
  worker=localEngine=null;pendingQuery=null;working=false;
  // Make a self-contained local worker. If blob workers are disabled, the
  // exact same code can run on the main thread, with no localhost server.
  try{
    const code=$('engine').textContent+`
      let engine;
      self.onmessage=({data})=>{
        try{
          if(data.gun){engine=Lab.create(data.gun);return}
          if(data.compare){self.postMessage({compare:data.compare,out:engine.compare(data.query)});return}
          self.postMessage({id:data.id,out:engine.ranking(data.query)});
        }catch(e){self.postMessage({id:data.id,compare:data.compare,error:e.message})}
      };`;
    const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
    worker=new Worker(url);URL.revokeObjectURL(url);
    worker.onmessage=({data})=>data.compare?renderCompare(data):finish(data);
    worker.onerror=e=>{
      e.preventDefault();worker.terminate();worker=null;working=false;pendingQuery=null;run();
    };
    worker.postMessage({gun:g});
  }catch{worker=null;}
  run();
}
function run(delay=0){
  $('rankLegend').hidden=true;
  if(result&&result.rows[0]&&result.rows[0].held!==q.held){
    $('rows').replaceChildren();$('best').textContent='—';$('bestTime').textContent='计算中…';
  }
  $('empty').hidden=true;
  compareId++;$('compareBtn').disabled=true;
  clearTimeout(timer);
  const request={id:++current,query:structuredClone(q)};
  pendingQuery=null;
  document.querySelector('.board').classList.add('busy');
  $('resultCount').textContent='计算中…';$('exportBtn').disabled=true;
  timer=setTimeout(()=>{
    if(working)pendingQuery=request;else send(request);
  },delay);
}
function send(request){
  working=true;
  if(worker)worker.postMessage(request);
  else{
    try{localEngine??=Lab.create(gun);finish({id:request.id,out:localEngine.ranking(request.query)});}
    catch(e){finish({id:request.id,error:e.message});}
  }
}
function finish({id,out,error}){
  working=false;
  if(id===current){
    document.querySelector('.board').classList.remove('busy');
    result=out||null;
    if(result)savePrefs();
    render(error);
  }
  if(pendingQuery){const next=pendingQuery;pendingQuery=null;send(next);}
}
$('compareBtn').onclick=()=>{
  const request={compare:++compareId,query:structuredClone(q)};
  show(shootMode()+' · 前握把排名对照','<p id="comparison">正在按四套预设重新筛选精校…</p>');
  if(worker)worker.postMessage(request);
  else setTimeout(()=>{
    try{localEngine??=Lab.create(gun);renderCompare({compare:request.compare,out:localEngine.compare(request.query)});}
    catch(e){renderCompare({compare:request.compare,error:e.message});}
  },15);
};
function renderCompare({compare,out,error}){
  if(compare!==compareId||!$('modal').open||!$('comparison'))return;
  if(error){$('comparison').textContent=error;return;}
  const maps=out.map(o=>new Map(o.leaders.map(r=>[r.ids[1],r])));
  const ids=[...maps[2].keys()];
  const axes=out.map(o=>`<th>${modelLabels[o.id]}</th>`).join('');
  const rows=ids.map(id=>`<tr><td>${esc(gun.parts[id].short)}</td>${maps.map(m=>{
    const r=m.get(id);
    return `<td title="${esc([part(r,0,true),combo(r),extraText(r)].filter(Boolean).join(' / '))} · ${fmt(r.ms)} ms"><b>#${r.rank}</b><small>${fmt(r.score)}</small></td>`;
  }).join('')}</tr>`).join('');
  show(shootMode()+' · 前握把排名对照',`
    <p>${q.rounded?'面板整数':'取整前'} ${q.inclusive?'≤':'&lt;'} ${q.limit} ms · ${pullRule()} · ${int(out[0].count)} 组配装入围。保留当前配件限制和精校策略，按四套预设各自重算。这里不使用自定义权重。</p>
    <h3>每套预设的第一名</h3>
    ${out.map(o=>`<div class="choiceLine"><span>${modelLabels[o.id]}</span><span>${esc(part(o.first,0,true)+' / '+combo(o.first))}${extraText(o.first)?'<br>'+esc(extraText(o.first)):''}</span><b>${fmt(o.first.ms)} ms<br>${o.second?'领先 '+fmt(o.first.score-o.second.score,3)+' 分':'仅此一套'}</b></div>`).join('')}
    <h3>各前握把的最佳配装名次</h3>
    <p class="tip">按双轴实验的名次排列。每个数字是该前握最佳方案在整张配装榜中的名次，灰字为对应得分。比较名次时，其他配件和精校可能不同。</p>
    <div class="comparisonWrap"><table class="comparison"><thead><tr><th>前握把</th>${axes}</tr></thead><tbody>${rows}</tbody></table></div>
    <p class="tip">原版把枪跳合并为 10 分。双轴对照拆成水平 5 分、垂直 5 分。双轴实验进一步调整权重。不同预设的绝对分数不宜直接比较。</p>`);
}
const kindLabel={position:'位置',stockPadPosition:'托垫位置',cheekRestPosition:'贴腮板位置',length:'长度',thickness:'厚度',weight:'配重'};
const moveOnly=t=>t.keys.every(k=>k==='adsMove');
function tuneName(t,i,brief=false){
  const v=t.steps[i][0],delta=i-t.steps.findIndex(s=>s[0]===t.default),label=kindLabel[t.kind];
  if(moveOnly(t)&&t.kind.includes('osition'))return (brief?'':label+' ')+v+(delta?'':' · 默认位置');
  if(t.kind==='position'||t.kind==='stockPadPosition'){
    const lead=brief?'':label+' '+v+' · ';
    const end=t.keys.includes('kick')?'减枪跳':'控枪';
    return lead+(delta?((delta<0?'快开镜':end)+' '+Math.abs(delta)+' 格'):'默认位置');
  }
  return (brief?'':label+' ')+signed(v)+(t.kind==='weight'?' g':' mm');
}
function dials(row,id){
  return (gun.parts[id].tunes||[]).map(tid=>{
    const t=gun.tunes[tid],key=Lab.token(id,tid);
    return {t,key,i:row.picks[key]};
  });
}
function setting(row,id,brief=false){
  if(gun.type!=='model')return '';
  const a=dials(row,id).filter(d=>!moveOnly(d.t)||d.t.steps[d.i][0]!==d.t.default);
  if(brief){
    const dial=a.find(d=>d.t.keys.includes('ads'))||a[0];
    return dial?tuneName(dial.t,dial.i,true):'';
  }
  return a.map(d=>tuneName(d.t,d.i)).join('，');
}
function slotName(i,id,name,row){
  if(gun.type!=='model'||id!=='0')return name;
  if(gun.id==='k416'&&i===3){
    if(!row)return '默认 / 随一体托';
    if(gun.parts[row.ids[2]].name.includes('一体枪托'))return '随枪托';
  }
  if(i===4&&arPads(gun.id))return '无底座或握把片';
  if(i>=4)return '无'+sockets[i];
  return name;
}
const part=(row,i,short=false)=>gun.type==='model'?slotName(i,row.ids[i],gun.parts[row.ids[i]][short?'short':'name'],row):row.ids[i];
const hasPad=row=>row.ids[4]!==(gun.type==='model'?'0':'—');
const padLabel=r=>arPads(gun.id)&&part(r,4).includes('握把片')?'握把片':'底座';
const combo=r=>[1,2,3].map(i=>part(r,i,true)).join('  /  ');
function extraParts(r,full=false){
  const parts=[];
  for(let i=coreSockets.length;i<sockets.length;i++)parts.push([sockets[i],part(r,i,!full)]);
  if((gun.id==='tenglong'||isMK(gun.id)||gun.id==='k437')&&hasFiringData(r))parts.push(['射速',Math.round(r.firing.sustainedRpm)+' 发/分']);
  if(hasPad(r))parts.push([padLabel(r),part(r,4,!full)]);
  if(gun.covers)parts.push(['护木片',coverText(r,full)]);
  return parts;
}
const extraText=r=>extraParts(r).map(([label,value])=>label+' '+value).join(' / ');
function extraLine(r){
  if(!extended())return '';
  const full=extraParts(r,true);
  return `<span class="extras">${extraParts(r).map(([label,value],i)=>`<span title="${esc(full[i][1])}"><em>${esc(label)}</em>${esc(value)}</span>`).join('')}</span>`;
}
const hasFiringData=({firing:f})=>Array.isArray(f?.lengths)&&[f.capacity,f.firstShots,f.firstRpm,f.sustainedRpm].every(Number.isFinite);
function firingText(row){
  const f=row.firing;
  if(!hasFiringData(row))return '';
  const first=Math.round(f.firstRpm),sustained=Math.round(f.sustainedRpm);
  const rate=f.firstShots>0&&first!==sustained?`前 ${f.firstShots} 发 ${first}，随后 ${sustained} 发/分`:`${sustained} 发/分`;
  return `${f.capacity} 发弹匣　·　${rate}　·　评估前 ${f.lengths.join('、')} 发`;
}
function cell(r,i){
  const full=part(r,i),name=part(r,i,true);
  let hint=setting(r,r.ids[i],true);
  if(gun.type==='records'&&i===1)hint=r.tune||'';
  if(i===3&&!extended())hint=gun.covers?coverText(r):hasPad(r)?part(r,4).replace('握把',''):'';
  const info=[full,setting(r,r.ids[i]),i===3&&!extended()&&gun.covers?coverText(r,true):''].filter(Boolean).join(' · ');
  return `<td class="name" title="${esc(info)}"><span>${esc(name)}</span>${hint?`<span class="sub">${esc(hint)}</span>`:''}</td>`;
}
function nextLimit(fastest){
  if(!Number.isFinite(fastest))return null;
  const threshold=Math.max(q.limit,q.rounded?Math.round(fastest):fastest);
  let next=Math.ceil(threshold/10)*10;
  if(next<=q.limit||!Lab.pass(fastest,{...q,limit:next}))next+=10;
  return next<=5000?next:null;
}
const rankPool=()=>int(q.variants?result.variants:result.count)+(q.variants?' 档':' 组');
function normalRankNote(r){
  const place=r.normalRank==='20+'?'第 20 名之后':'第 '+r.normalRank+' 名';
  return `屏息入围 ${rankPool()}，原配装与精校不变，非屏息重排${place}`;
}
function normalBadge(r){
  const hit=Number.isInteger(r.normalRank);
  return `<span class="rankBadge${hit?' rankHit':''}">${hit?'#'+r.normalRank:'20+'}</span>`;
}
function rankDetail(r){
  if(!r.held)return '';
  if(r.normalRank==null)return '<small>当前为手动试调，恢复榜单方案后可查看非屏息排名。</small>';
  return `<div class="rankDetail">${normalBadge(r)}<span>${esc(normalRankNote(r))}</span></div>`;
}
function render(error){
  const first=result?.rows[0];
  $('best').textContent=first?fmt(first.score):'—';
  $('bestTime').innerHTML=first?`开镜 <b>${fmt(first.ms)}</b> ms`:'暂无入围配装';
  $('resultCount').innerHTML=result?`<b>${int(q.variants?result.variants:result.count)}</b> ${q.variants?'档':'组'}入围`:'等待有效输入';
  $('resultCount').title=result?`当前配件范围 ${int(result.total)} 组，入围 ${int(result.count)} 组，${int(result.variants)} 个${gun.covers?'护木片与':''}精校组合`:'';
  $('exportBtn').disabled=!first;
  const cutoff=q.rounded?(q.inclusive?Math.floor(q.limit)+.5:Math.ceil(q.limit)-.5):q.limit;
  $('compareBtn').disabled=!first;
  $('capNote').hidden=!first||cutoff>250||q.weights.at(-1)===0;
  const filter=(q.rounded?'面板整数':'未取整')+(q.inclusive?' ≤ ':' < ')+q.limit+' ms';
  $('rule').textContent=filter+'  ·  '+(!q.variants?'同配装仅取最高分':gun.type==='model'?'逐档比较前握与枪托':'逐条比较精校记录');
  if(gun.covers)$('rule').textContent=filter+'  ·  '+coverLabels[q.coverMode]+'  ·  '+(q.variants?'逐档列出组合':'每套配装取最高分');
  $('rule').textContent+='  ·  '+pullRule();
  if(q.held)$('rule').textContent+='  ·  '+holdRuleName();
  $('rowHint').innerHTML=gun.type==='model'?'点击任意一行试调精校 <b>↗</b>':'点击任意一行查看得分 <b>↗</b>';
  $('empty').hidden=!!first;
  $('rankLegend').hidden=!q.held||!first;
  if(q.held&&first){
    $('rankLegend').innerHTML=`<b>非屏息重排 · ${rankPool()}</b><span>保留屏息入围方案，不再筛下拉和开镜</span><span>20+ 为第 21 名及以后</span>`;
  }
  if(!first){
    const excess=gun.covers&&q.coverMode==='custom'&&coverCount(q.coverCounts)>Lab.coverLimit(gun,q.filters);
    const gated=q.pullLimit!=null&&result?.hasAds&&!excess;
    const suggested=gated&&Number.isFinite(result.minPull)?Math.ceil(result.minPull*100)/100:null;
    const relax=!gated&&!excess&&nextLimit(result?.fastest);
    const near=result?.closest;
    const short=q.held&&result?.holdBlocked;
    const holdMessage=near?`当前开镜条件下最接近的配装可屏息 ${fmt(near.holdSeconds,3)} 秒。入榜需 ${fmt(near.required,3)} 秒，还差 ${fmt(-near.margin,3)} 秒。`:'当前候选缺少屏息时长、后坐系数或所需的弹匣与射速数据。';
    const desc=excess?$('coverNote').textContent:short?holdMessage:gated?(suggested?`满足其他条件的最低下拉负担为 ${fmt(result.minPull,5)}×，超出 ${q.pullLimit}×。`:'当前配装缺少下拉数据。可关闭限制查看记录，或补充下拉速度。'):error||(Number.isFinite(result?.fastest)?`满足${q.held?'屏息与':''}镜晃要求的最快方案为 ${fmt(result.fastest)} ms。`:
      result?.total?'当前候选的镜晃倍率均达到或超过 0.90。':'这些配件无法同时装配，请放宽限定条件。');
    $('empty').innerHTML=`${icon('aim')}<strong>${error?'暂时无法计算':'没有符合条件的方案'}</strong>${esc(desc)}<br>
      ${relax?`<button class="primary" id="emptyRelax">放宽至 ${relax} ms</button>`:''}
      ${q.held&&!error?'<button class="thin" id="emptyNormal">查看非屏息榜</button>':''}
      ${gated?`<button class="primary" id="emptyPull">${suggested?'放宽至 '+fmt(suggested)+'×':'下拉不限'}</button>`:''}
      <button class="thin" id="emptyReset">${excess?'改用自动混搭':error?'恢复默认值':'重置筛选条件'}</button>`;
    if(relax)$('emptyRelax').onclick=()=>{q.limit=relax;$('ms').value=relax;syncThreshold();run();};
    if($('emptyNormal'))$('emptyNormal').onclick=()=>selectBreath(false);
    if(gated)$('emptyPull').onclick=()=>{if(suggested)q.lastPull=suggested;togglePull(!!suggested);};
    $('emptyReset').onclick=()=>{
      if(excess){document.querySelector('[data-cover=auto]').click();return;}
      if(error)$('resetWeights').click();
      $('resetFilter').click();
    };
  }
  $('rows').innerHTML=(result?.rows||[]).map((r,i)=>{
    const same=Math.abs(r.h-r.v)<1e-7;
    return `<tr tabindex="0" data-row="${i}" class="${extended()?'hasExtra':''}" aria-label="第 ${i+1} 名，${esc([part(r,0,true),combo(r),extraText(r)].filter(Boolean).join('，'))}，${r.held?esc(normalRankNote(r))+'，':''}查看详情">
    <td><span class="ordinal">${idx(i+1)}</span></td>
    <td><span class="scope ${part(r,0,true)==='MEO'?'meo':''}" title="${esc(part(r,0))}">${esc(part(r,0,true))}</span>${extraLine(r)}</td>
    ${cell(r,1)}${cell(r,2)}${cell(r,3)}
    <td class="ads num" title="未取整 ${fmt(r.ms,6)} ms，面板约 ${Math.round(r.ms)} ms">${fmt(r.ms)}</td>
    <td class="num pullCell" title="${pullDescription(r)}">${pullTag(r)}</td>
    <td class="num muted" title="水平 ${fmt(r.h,5)} · 垂直 ${fmt(r.v,5)}">${same?fmt(r.h,4):fmt(r.h,3)+'<span class="axisSep"> / </span><span class="axisV">'+fmt(r.v,3)+'</span>'}</td>
    <td class="num muted">${fmt(r.shake,4)}</td>
    <td class="num holdCell" title="${esc(holdText(r))}">${r.heldScore==null?'—':`<span>${fmt(r.holdSeconds,2)}s</span><small>${r.capacity} 发${q.held?' · '+holdEffect(r):''}</small>`}</td>
    <td class="num move" title="${speedText(r)} · 不计分"><span>${speed(r.walkSpeed)}</span><i> / </i><b>${speed(r.adsMoveSpeed)}</b></td>
    ${r.held?`<td class="normalRank" title="${esc(normalRankNote(r))}">${normalBadge(r)}</td>`:''}
    <td class="score num">${fmt(r.score)}<i><i style="width:${r.score}%"></i></i></td><td>${icon('next')}</td></tr>`;
  }).join('');
}
function chooseRow(e){
  const tr=e.target.closest('tr');
  if(!tr||$('exportBtn').disabled)return;
  detail(+tr.dataset.row);
}
$('rows').onclick=chooseRow;
$('rows').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();chooseRow(e);}};


function labels(row){
  const list=sockets.map((label,i)=>[i===4?padLabel(row):label,row.ids[i],part(row,i)]);
  if(!hasPad(row))list.splice(4,1);
  if(gun.type==='model')list.unshift(['枪管',gun.barrel,gun.parts[gun.barrel].name]);
  return list;
}
const holdEffect=r=>r.holdScale==null?'—':(r.holdScale>1?'+':'−')+fmt(Math.abs(1-r.holdScale)*100,1)+'%';
function holdText(r){
  if(r.heldScore==null)return '缺少屏息数据';
  return `屏息 ${fmt(r.holdSeconds,4)} 秒 · ${r.capacity} 发 · 两轴 ${holdEffect(r)} · ${r.holdEligible?'满足时长条件':r.holdRequired==null?'缺少清匣耗时':'屏息时长不足'}`;
}
function holdPanel(r){
  if(r.heldScore==null)return '<p class="tip">缺少屏息数据，当前配装仅计算非屏息分数。</p>';
  const dump=r.dumpSeconds==null?'未知':fmt(r.dumpSeconds,3)+' 秒';
  const bars=(held,h,v,ratio,points)=>`<div class="axisLine ${r.held===held?'selected':''}">
    <span>${held?'屏息':'非屏息'}</span><span>${fmt(h,4)}</span><span>${fmt(v,4)}</span><span>${ratio==null?'—':fmt(ratio,3)+'×'}</span>
    <b>${fmt(points)}${held&&!r.holdEligible?'*':''}</b></div>`;
  return `<div class="stateCompare">
    <div class="spread"><b>屏息 ${fmt(r.holdSeconds,2)} 秒 · ${r.capacity} 发</b>
     <span class="${r.holdEligible?'ok':'warning'}">${r.holdEligible?'通过时长条件':r.holdRequired==null?'缺少清匣耗时':'时长不足'}</span></div>
    <div class="axisLine"><span>同配装</span><span>水平</span><span>垂直</span><span>下拉</span><span>得分</span></div>
    ${bars(false,r.normalH,r.normalV,r.normalPull,r.normalScore)}
    ${bars(true,r.heldH,r.heldV,r.heldPull,r.heldScore)}
    ${rankDetail(r)}
    <small>${r.holdRequired==null?'':`门槛 ${fmt(r.holdRequired,2)} 秒 · `}清匣 ${dump} · 两轴后坐 ${holdEffect(r)}${gun.hold?.sway!=null?' · 呼吸晃幅剩余 '+fmt(100*gun.hold.sway,0)+'%':''}</small>
    ${r.holdEligible?'':`<small class="warning">* 仅预估屏息效果，不入屏息榜。${r.holdRequired==null?'':`按当前规则需 ${fmt(r.holdRequired,3)} 秒。`}</small>`}
  </div>`;
}
function buildText(r){
  const base=[gun.name+'  '+(gun.mode||''), '综合 '+fmt(r.score)+' 分  /  开镜 '+fmt(r.ms)+' ms'+(r.velocity?'  /  初速 '+fmt(r.velocity,1)+' m/s':'')];
  base.push(shootMode()+'模式 · '+holdText(r));
  if(r.held&&r.normalRank!=null)base.push(normalRankNote(r));
  if(r.heldScore!=null)base.push(`同配装非屏息 ${fmt(r.normalScore)} 分 / 屏息 ${fmt(r.heldScore)} 分${r.holdEligible?'':'（预估，不入榜）'} · ${holdRuleName()}`);
  if(r.walkSpeed!=null||r.adsMoveSpeed!=null)base.push(speedText(r));
  if(hasFiringData(r))base.push(firingText(r));
  if(gun.type==='model'){
    for(const [key,id,name] of labels(r))base.push([key+' · '+name,setting(r,id)].filter(Boolean).join('　'));
    if(gun.covers)base.push('护木片 · '+coverText(r,true));
    base.push('固定 · '+gun.fixed.filter(i=>i!==gun.barrel).map(i=>gun.parts[i].name).join('，'));
    base.push('其余精校默认。',gun.note||'');
  }else{
    base.push(r.ids.join(' / '),r.tune||'');
  }
  base.push('下拉负担 · '+pullDescription(r)+' · '+pullRule(),
    factorNames().join(' / ')+'   '+factors(r).map(x=>fmt(x,4)).join(' / '),
    modelName()+' 权重（'+names.join('、')+'） '+q.weights.join(' / '),gun.version||'');
  return base.filter(Boolean).join('\n');
}
async function copyText(text){
  try{await navigator.clipboard.writeText(text);flash('已复制配件和精校参数');}
  catch{
    const area=document.createElement('textarea');area.value=text;$('modalBody').append(area);area.select();
    if(document.execCommand('copy')){area.remove();flash('已复制');}
    else flash('已选中文本，可按 Ctrl+C 复制');
  }
}
function breakdown(r){
  return r.points.map((n,i)=>{
    const w=result.weights[i];
    return `<div class="breakdown" style="--accent:${colors[i]}"><span>${names[i]}</span>
      <i><i style="width:${w?n/w*100:0}%"></i></i><b>${fmt(n)} / ${Number(fmt(w,2))}</b></div>`;
  }).join('');
}
function strip(r,original){
  const diff=r.score-original.score;
  const within=Lab.pass(r.ms,q);
  const pullOK=Lab.passesPull(r.pullRatio,q);
  return `<div class="metricStrip">
    <span>${shootMode()}评分<b>${fmt(r.score)} <em>${Math.abs(diff)>.00001?signed(Number(fmt(diff,3))):'/ 100'}</em></b></span>
    <span>开镜耗时<b class="${within?'':'warning'}">${fmt(r.ms)} <em>ms</em></b></span>
    <span>初速<b>${r.velocity!=null?fmt(r.velocity,1):'—'} <em>m/s</em></b></span></div>
    <div class="moveLine" title="移速仅作参考，不影响排名">
      <span>持枪行走 <b>${speed(r.walkSpeed)}</b> m/s</span>
      <span>开镜移动 <b>${speed(r.adsMoveSpeed)}</b> m/s</span>
    </div>
    <p class="tip">面板约 ${Math.round(r.ms)} ms　·　${within?'<strong>符合开镜限制</strong>':'<span class="warning">超出开镜限制</span>'}　·　${q.rounded?'按面板整数':'按取整前耗时'} ${q.inclusive?'≤':'&lt;'} ${q.limit} ms</p>
    <div class="pullDetail"><div class="spread"><span>下拉负担　<b class="${pullOK?'':'warning'}">${pullTag(r,4)}</b></span><span class="${pullOK?'':'warning'}">${pullOK?pullRule():'未通过 · '+pullRule()}</span></div>
    <small>${r.pullSpeed==null?'此记录没有下拉数据':`前 ${r.pullShots} 发 · ${fmt(r.pullSpeed,4)} 单位/秒　/　满改 AS Val ${fmt(Lab.pullReference,4)}`}</small></div>
    ${hasFiringData(r)?`<p class="tip firing">${esc(firingText(r))}</p>`:''}
    <div class="metrics">${factorNames().map((n,i)=>`<span>${n}<b>${fmt(factors(r)[i],4)}</b></span>`).join('')}</div>`;
}
function detail(index){
  const original=result.rows[index],isModel=gun.type==='model';
  let row=original;
  const panel=original.panel;
  show(`#${idx(index+1)}　${gun.name} · 配装详情`,`
    <h3>${esc(combo(row))}</h3>
    <div id="projections">${strip(row,original)}</div>
    <div id="holdPanel">${holdPanel(row)}</div>
    <div class="actions"><button class="primary" id="copyBuild">${icon('copy')}复制方案</button>
    <button id="lockCombo" class="thin">${icon('pin')}只看这套的精校</button></div>
    <div id="buildList"></div>
    ${isModel?`<div class="actions">
      <button class="thin" id="manualBtn">${icon('sliders')}手动试调</button>
      <button class="quiet" id="manualReset" hidden>恢复榜单精校</button></div>
      <div id="manualBox" hidden></div>`:''}
    <h3>分项得分 · ${modelName()}</h3><div id="breakdown">${breakdown(row)}</div>
    ${dual()?'<p class="tip">两轴枪跳倍率均含基础枪跳和方向修正。镜晃单独计分，枪跳不再合并加分。</p>':''}
    ${isModel?`<h3>面板属性</h3><div class="metrics">${['后坐控制','面板操控','主操控','据枪','腰射'].map((n,i)=>`<span>${n}<b>${panel[i]}</b></span>`).join('')}</div>
      <p class="tip">开镜按主操控查曲线，再叠加只影响开镜的修正。未列出的精校保持默认。</p>
      <h3>其他固定配件</h3><p>${gun.fixed.filter(i=>i!==gun.barrel).map(i=>esc(gun.parts[i].name)).join('、')}。${esc(gun.note)}</p>`:''}
  `,true);
  function showPick(){
    $('buildList').innerHTML=isModel?`<h3>${row===original?'配件与精校':'试调参数 · 不改变榜单'}</h3>`+labels(row).map(([key,id,name])=>{
      const t=setting(row,id);
      return `<div class="fine"><span class="kind">${esc(key)}</span><b>${esc(name)}</b>${t?`<small>${esc(t)}</small>`:''}</div>`;
    }).join(''):`<h3>录入的精校</h3><p>${esc(row.tune||'未填写精校备注')}</p>`+sockets.map((n,i)=>`<div class="fine"><span class="kind">${esc(n)}</span>${esc(row.ids[i])}</div>`).join('');
    if(gun.covers){
      const bare=Lab.manual(gun,row.ids,row.picks,q.weights,null,q);
      const meets=Lab.pass(bare.ms,q)&&bare.shake<.9&&Lab.passesPull(bare.pullRatio,q)&&(!q.held||bare.holdEligible);
      $('buildList').insertAdjacentHTML('beforeend',`<div class="fine"><span class="kind">护木片</span><b>${esc(coverText(row,true))}</b>
        ${row.coverCounts.some(Boolean)?`<small>同精校拆掉护木片　${fmt(bare.ms)} ms · ${fmt(bare.score)} 分 · ${meets?'仍入围':'不入围'}${bare.adsMoveSpeed!=null?' · 开镜移动 '+speed(bare.adsMoveSpeed)+' m/s':''}</small>`:''}</div>`);
    }
  }
  showPick();
  $('copyBuild').onclick=()=>copyText(buildText(row));
  $('lockCombo').onclick=()=>{
    if(gun.covers){q.coverMode=row.coverCounts.some(Boolean)?'custom':'none';q.coverCounts=[...row.coverCounts];}
    q.filters=[...row.ids];q.variants=true;syncInputs();$('filters').open=true;
    $('modal').close();run();
  };
  if(!isModel)return;
  const controls=labels(row).flatMap(([label,id])=>dials(row,id).map(v=>({...v,label})));
  function refresh(){
    $('holdPanel').innerHTML=holdPanel(row);
    $('projections').innerHTML=strip(row,original);$('breakdown').innerHTML=breakdown(row);showPick();
    controls.forEach(({key,t},i)=>{
      const v=row.picks[key],el=$('tune'+i);
      el.value=v;bar(el);
      const n=t.steps[v][0];
      $('val'+i).textContent=t.kind.includes('osition')?n+' / '+t.steps.at(-1)[0]:tuneName(t,v,true);
      el.title=tuneName(t,v);
    });
  }
  $('manualBox').innerHTML=controls.map(({t,label},i)=>`<label class="manual">${esc(label)} · ${kindLabel[t.kind]}<input id="tune${i}" class="bar" type="range" min="0" max="${t.steps.length-1}" step="1"><output id="val${i}"></output></label>`).join('')+`
    <div class="actions"><button class="thin" id="neutralBtn">全部默认</button><button id="maxVelocity" class="thin" ${Lab.lengthTune(gun)?'':'hidden'}>同分下最高初速</button></div>
    <p class="tip">试调仅影响此面板和复制内容。位置为数据刻度，格数从默认位置算起。${gun.movement?'前握厚度和部分枪托的贴腮板位置可改变开镜移速，也可能影响移动时的晃动或呼吸。移速不参与评分。':''}</p>`;
  controls.forEach(({key},i)=>{
    $('tune'+i).oninput=e=>{row=Lab.manual(gun,row.ids,{...row.picks,[key]:+e.target.value},q.weights,row.coverCounts,q);refresh();};
  });
  $('manualReset').onclick=()=>{row=original;refresh();};
  $('neutralBtn').onclick=()=>{row=Lab.manual(gun,row.ids,{},q.weights,row.coverCounts,q);refresh();};
  $('maxVelocity').onclick=()=>{
    const {t,key}=controls.find(d=>d.t.kind==='length'&&d.key.startsWith(gun.barrel+':'));
    let best=null;
    for(let i=0;i<t.steps.length;i++){
      const candidate=Lab.manual(gun,row.ids,{...row.picks,[key]:i},q.weights,row.coverCounts,q);
      if(Lab.pass(candidate.ms,q)&&Lab.passesPull(candidate.pullRatio,q)&&Math.abs(candidate.score-row.score)<1e-8&&(!best||candidate.velocity>best.velocity))best=candidate;
    }
    if(best){row=best;refresh();flash('已保留当前得分并选取最高初速的枪管长度');}
    else flash('当前得分下没有满足上限的枪管长度',true);
  };
  $('manualBtn').onclick=()=>{
    const open=$('manualBox').hidden;
    $('manualBox').hidden=$('manualReset').hidden=!open;
    $('manualBtn').innerHTML=icon('sliders')+(open?'收起试调':'手动试调');
    if(open){refresh();$('manualBox').scrollIntoView({block:'nearest'});}
  };
}
function csvValue(v){
  let s=String(v??'');
  if(typeof v==='string'&&/^\s*[=+@-]/.test(s))s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
}
$('exportBtn').onclick=()=>{
  if(!result?.rows.length)return;
  const hasFiring=result.rows.every(hasFiringData);
  const tunable=extended()?sockets.map((_,i)=>i).filter(i=>(i===0||i>=4)&&options[i].some(([id])=>gun.parts[id].tunes?.length)):[];
  const header=['名次','枪械','评分方案','评分','开镜ms','面板ms','下拉负担倍数','下拉上限倍数','下拉统计发数','平均下拉单位每秒','满改ASVal单位每秒',...factorNames().map(n=>n+'倍率'),'初速m/s','持枪行走m/s','开镜移动m/s',...sockets,
    ...(gun.covers?['护木片策略','护木片组合']:[]),
    ...(hasFiring?['弹容量','起始段发数','起始射速RPM','持续射速RPM','评估发数']:[]),
    '枪管精校','前握精校','枪托精校','后握精校',...tunable.map(j=>sockets[j]+'精校'),'精校备注','后坐控制','面板操控','主操控','据枪','腰射',
    ...names.map(n=>n+'得分'),...names.map(n=>n+'权重'),'开镜限制','筛选依据','精校策略','模式','版本','固定配件','装配说明'];
  const lines=result.rows.map((r,i)=>[i+1,gun.name,modelName(),+fmt(r.score,8),+fmt(r.ms,8),Math.round(r.ms),r.pullRatio??'',q.pullLimit??'不限',r.pullShots??'',r.pullSpeed??'',Lab.pullReference,...factors(r).map(n=>+fmt(n,8)),r.velocity==null?'':+fmt(r.velocity,4),
    ...[r.walkSpeed,r.adsMoveSpeed].map(v=>v==null?'':fmt(v,6)),
    ...sockets.map((_,j)=>j===4&&!hasPad(r)?'—':part(r,j)),...(gun.covers?[coverLabels[q.coverMode],coverText(r,true)]:[]),
    ...(hasFiring?[r.firing?.capacity,r.firing?.firstShots,r.firing?.firstRpm,r.firing?.sustainedRpm,r.firing?.lengths.join('、')]:[]),
    ...[gun.barrel,...r.ids.slice(1,4),...tunable.map(j=>r.ids[j])].map(id=>setting(r,id)),r.tune||'',
    ...(gun.type==='model'?r.panel:['','','','','']),...r.points.map(n=>+fmt(n,8)),...q.weights,
    (q.inclusive?'≤':'<')+q.limit+' ms',q.rounded?'面板整数':'未取整',gun.type==='model'?$('mode').selectedOptions[0].textContent:'录入档位',gun.mode,gun.version,
    gun.type==='model'?gun.fixed.map(i=>gun.parts[i].name).join('、'):'',gun.note]);
  header.push('射击状态','屏息规则','屏息要求秒','实际弹匣发数','清匣耗时秒','屏息时长秒','屏息后坐系数','屏息时长达标','非屏息水平','非屏息垂直','非屏息下拉倍数','非屏息分','屏息水平','屏息垂直','屏息下拉倍数','屏息预估分');
  result.rows.forEach((r,i)=>lines[i].push(shootMode(),holdRuleName(),r.holdRequired,r.capacity,r.dumpSeconds,r.holdSeconds,r.holdScale,
    r.holdRequired==null?'未知':r.holdEligible?'是':'否',r.normalH,r.normalV,r.normalPull,r.normalScore,r.heldH,r.heldV,r.heldPull,r.heldScore));
  if(q.held){
    header.push('非屏息排名','非屏息重排说明');
    result.rows.forEach((r,i)=>lines[i].push(r.normalRank,normalRankNote(r)));
  }
  const scope=q.held&&q.holdRule==='custom'?q.holdTarget+'发':'';
  download(`${gun.id}-${shootMode()}${scope}-${model}-${q.limit}ms-${q.variants?'精校':'配装'}榜.csv`,'\ufeff'+[header,...lines].map(row=>row.map(csvValue).join(',')).join('\r\n'),'text/csv;charset=utf-8');
};
const selectableSlots=()=>sockets.filter((_,i)=>!$('filter'+i).parentElement.hidden).join('、');
$('partsBtn').onclick=()=>{
  const model=gun.type==='model';
  const list=model?gun.fixed.map(id=>{
    const p=gun.parts[id];
    const a=p.add||{};
    return `<div class="fine"><b>${esc(p.name)}</b>
    <div class="tip">${[['D3','控制'],['D5','操控'],['D6','据枪'],['D4','腰射']].filter(([k])=>a[k]).map(([k,n])=>n+' '+signed(a[k])).join('　')}</div></div>`;
  }).join(''):'';
  show(gun.name+' · '+(model?'固定配件':'录入说明'),`<p>${esc(gun.note||gun.summary||'本地配装记录')}</p>${list}
    <p>${model?`可在「限定配件」中选择${esc(selectableSlots())}。`:'仅比较已录入的组合与精校。'}</p>
    ${gun.covers?`<p>最多 ${gun.covers.slots.length} 个护木片槽位。${esc(coverLimits())}可以混搭、留空或重复安装同一种。下表列出每片的面板变化。</p>`:''}
    ${gun.covers?gun.covers.items.map(id=>`<div class="fine"><b>${esc(gun.parts[id].name)}</b>　${coverEffect(gun.parts[id].add)}</div>`).join(''):''}
    <p class="tip">${esc(gun.source)}　${esc(gun.version)}</p>`);
};
$('helpBtn').onclick=()=>show('计算说明',`
 ${holdHelpText}
 ${pullHelp}
 <h3>用开镜上限筛选</h3>
 <p>默认按取整前的耗时严格筛选。249.76 ms 能通过 &lt; 250，游戏面板可能显示 250。勾选「按游戏面板整数筛选」后先四舍五入。点 &lt; 可切换为 ≤。镜晃倍率达到 0.90 的组合会排除。</p>
 <h3>两种榜单</h3>
 <p><strong>配装榜</strong>按${esc(selectableSlots())}分组，每组只显示最高分精校。<strong>精校榜</strong>将存在取舍的档位分别排名，同一组配件可以重复。点击任一行可查看详情、锁定该套或复制精校。两个榜单均按未取整得分排序，同分优先开镜更快。导出范围为当前榜单显示的前 1 至 200 名。</p>
 <h3>持枪与开镜移速</h3>
 <p>左侧为普通持枪行走，右侧为开镜移动，单位均为米/秒。两项只作参考，不计分，不影响排序。内置枪械用主操控相对裸枪的变化查移速曲线，再叠加配件和精校修正。只影响开镜时间的加成不会直接加快移动。缺少数据时显示「—」。</p>
 <h3>精校如何计算</h3>
 ${gun.covers?`<p>自动混搭最多尝试 0 至 ${gun.covers.slots.length} 片的 ${Lab.coverOptions(gun).length} 种数量组合，交换相同属性的位置只计一次。${esc(coverLimits())}配装榜每组硬件只保留最高分的护木片和精校。精校榜分开列出各组合。点「只看这套的精校」会同时锁定护木片，点「重置」可恢复自动混搭。腰射不参与评分。</p>`:''}
 <p>自动模式下，初速不计分。只用初速换开镜速度的枪管会选开镜最快的一档。前握和枪托的开镜与后坐或枪跳取舍逐档计算。只影响移速、呼吸、镜距等未评分维度的档位合并为默认。</p>
 <p>想保留初速，可选择枪管原长、指定长度，或在「手动试调」中点「同分下最高初速」，只调整枪管长度。选择「前握与枪托的取舍项默认」时，配重等单向收益仍保留。「全默认」关闭所有精校。</p>
 <h3>评分与边界</h3>
 <p>原版为水平 32、垂直 28、镜晃 15、综合枪跳 10、开镜 15。双轴对照只将枪跳分成水平 5、垂直 5，并分别乘入方向修正。双轴实验使用水平 34、垂直 26、镜晃 9、水平枪跳 10、垂直枪跳 6、开镜 15，偏向减少难以预测的横向误差。</p>
 <p>两个双轴方案分别以共享枪跳倍率乘 GGunkickH 或 GGunkickV 计分，方向乘数默认为 1。镜晃和后坐曲线保持独立。该方法近似描述单独的枪跳幅度。权重用于测试偏好，尚未使用真人命中率校准。旧数据包或手动记录没有双轴数据，使用原版。</p>
 <p>各预设分别记忆你的修改，点「默认」仅重置当前预设。点「对比排名」可在同一套筛选条件下按四个预设的默认值比较。权重按占比折算到百分制。开镜 ≤ 250 ms 得满分，≥ 350 ms 得零分，中间线性计分。因此在低于 250 ms 时，单独提高开镜权重通常不会改变排序。</p>
 <p>后坐倍率、镜晃和枪跳越低越好。水平与垂直相等时表格只显示一个倍率。每项得分比例限制在 0 到 1，后坐用 (1 − 相对残差) / 0.60，镜晃用 (1 − 倍率) / 0.85，枪跳用 (1 − 倍率) / 0.40。</p>
 ${builtin(gun.id)?`<p>${esc(gun.source)}　${esc(gun.version)}。内置模型按弹匣容量评估前 10 发或前 10 发和前 15 发，每个窗口模拟 500 次，采用 80 ms 垂直补偿延迟、±15% 力度误差、延迟三发的部分水平修正和手抖，比较相对基准的均方根偏差。${gun.id==='as-val'?'AS Val 的三组开镜读数与玩家反馈吻合。':gun.id==='thompson'?'汤姆逊的开镜只与公开模型核对过，随机后坐范围借用旧版同类冲锋枪估计。':gun.id==='svch'?'SVCH 随机量参考旧版同类射手步枪估算。':['k416','tenglong'].includes(gun.id)?esc(gun.name)+' 随机量参考旧版 PC 数据。':''}分数不代表实测命中率。</p>`:'<p>缺少压枪模型时，直接按录入的水平和垂直相对倍率估算。分数不代表实测命中率。</p>'}
 ${gun.id==='tenglong'?'<h3>腾龙导气箍</h3><p>不装死寂时，原装约 706 发/分，高速约 759 发/分，稳固约 660 发/分。稳固导气箍同时影响水平后坐、水平镜晃、枪跳和面板属性。长连射进入循环段后，水平缩放从 4 调整为 2。可在「限定配件」中单独锁定导气箍。</p>':''}
 ${isMK(gun.id)?'<h3>MK47 · 40 发</h3><p>余烬和鏖战分别采用 700、525 m/s 基础初速，均为 625 发/分。切换时保留兼容的配件和精校策略，前握与护木片上限按对应护木计算。两根枪管都使用 MK47 专属后坐与枪跳曲线。随机幅度参考旧版 PC 表前 15 发。</p>':''}
 ${gun.id==='k437'?'<h3>K437 · 45 发</h3><p>长矛手长枪管的未精校初速为 862.5 m/s，标准射速约 780 发/分。开镜时间使用 K437 的操控曲线。机匣 1 片、护木 2 片，共 3 片。随机幅度参考旧版 PC 表。</p>':''}
 ${gun.extraSlots?.[0]?.items.includes('13130000169')?`<p>${gun.id==='svch'?'SVCH 长枪管搭配爆发枪机，前 4 发射速更高。10 发弹匣仅计算前 10 发，较大弹匣同时计算前 10 和 15 发。若要按相同发数比较，可先锁定弹匣。':''}死寂消音器会延长开火间隔，模型按实际射击节奏计算压枪误差。详情中列出射速与评估发数，容量和射速本身不额外加分。</p>`:''}
 <h3>本地数据</h3><p>内置数据随此页面离线保存。自导入枪械存放在当前浏览器的本地数据库，筛选与权重单独保存。移动文件、切换浏览器、清空浏览数据或退出隐私模式可能无法再访问这些数据。请在枪械库中导出 JSON 备份。页面不连接游戏或服务器。</p>`);


function builtin(id){return builtins.some(g=>g.id===id);}
function openStore(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('vector-workbench-1',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('guns',{keyPath:'id'});
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
function storeOp(method,arg){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('guns',method==='getAll'?'readonly':'readwrite');
    const store=tx.objectStore('guns');
    const req=arg===undefined?store[method]():store[method](arg);
    tx.oncomplete=()=>resolve(req.result);tx.onabort=tx.onerror=()=>reject(tx.error);
  });
}
function library(){
  const list=libraryList();
  show('本地枪械库',`
   ${list.map((g,i)=>`<div class="item ${g.id===gun.id?'selected':''}">
     <div class="spread"><strong>${esc(g.name)}</strong><span>${g.id===gun.id?'使用中':esc(g.mode||'本地')}</span></div>
     <p>${g.type==='model'?int(Lab.totalBuilds(g))+' 组配装 · 可自动精校':int(g.rows.length)+' 条配装记录'}　/　${builtin(g.id)?'内置':db?'浏览器本地':'仅本次'}<br>${isMK(g.id)?(g.id==='mk47'?'余烬':'鏖战')+' · 40 发 · 可在筛选区切换枪管<br>':g.id==='k437'?'长矛手长枪管 · 45 发<br>':''}${esc(g.source||'本地录入')}　${esc(g.version)}</p>
     <div class="actions">
      ${g.id===gun.id?'':`<button class="primary" data-go="${i}">切换</button>`}
      <button class="thin" data-out="${i}">${icon('export')}导出${isMK(g.id)?'本枪管':''} JSON</button>
      ${builtin(g.id)?'':`${g.type==='records'?`<button class="thin" data-edit="${i}">补充记录</button>`:''}<button class="quiet" data-del="${i}">移除</button>`}
     </div></div>`).join('')}
   <div class="actions"><button class="primary" id="importBtn">${icon('plus')}导入枪械 JSON</button>
    <button class="thin" id="newGun">手动录入</button><button class="quiet" id="sampleBtn">下载记录模板</button></div>
   <div id="errorMsg"></div>
   <p>支持模型包和记录包。模型包包含可兼容配件、属性曲线与精校数据。记录包只比较已录入的方案，适合逐步补充其他枪械。</p>
   <p class="tip">${db?'新枪械保存于当前浏览器。移动页面或清理浏览数据前，请导出 JSON 备份。':'浏览器本地数据库不可用，新枪械仅在本次页面有效。请导出 JSON 自行保存。'}</p>`);
  many('[data-go]').forEach(b=>b.onclick=()=>activate(list[b.dataset.go]));
  many('[data-out]').forEach(b=>b.onclick=()=>{
    const g=list[b.dataset.out];download(g.id+'.json',JSON.stringify(g,null,g.type==='records'?2:0));
  });
  many('[data-edit]').forEach(b=>b.onclick=()=>manualEntry(list[b.dataset.edit]));
  many('[data-del]').forEach(b=>b.onclick=async()=>{
    const g=list[b.dataset.del];
    if(!confirm('确认从本地枪械库移除「'+g.name+'」及其记录？已导出的文件会保留。'))return;
    try{
      if(db)await storeOp('delete',g.id);
      guns.delete(g.id);
      if(gun.id===g.id)activate(builtins[0]);
      $('libCount').textContent=idx(libraryList().length);library();
    }catch{flash('未能移除，本地记录已保留',true);}
  });
  $('newGun').onclick=()=>manualEntry();
  $('sampleBtn').onclick=()=>download('record-template.json',JSON.stringify({
    schema:1,type:'records',id:'replace-me',name:'示例数据 · 请替换',mode:'烽火地带 · PC',source:'示例数值，并非游戏数据',
    pullBase:10,pullShots:15,
    rows:[{optic:'镜架A',front:'前握A',stock:'枪托A',rear:'后握A',tune:'示例精校 1',ms:249,h:.6,v:.65,shake:.5,kick:.85},
      {optic:'镜架A',front:'前握A',stock:'枪托A',rear:'后握A',tune:'示例精校 2',ms:240,h:.63,v:.68,shake:.5,kick:.85}]
  },null,2));
  $('importBtn').onclick=()=>{$('importInput').value='';$('importInput').click();};
}
function manualEntry(base){
  const fields=[['optic','镜架'],['front','前握把'],['stock','枪托'],['rear','后握把'],['pad','底座'],['tune','精校备注']];
  const numbers=[['ms','开镜耗时 ms'],['h','水平后坐倍率'],['v','垂直后坐倍率'],['shake','镜晃倍率'],['kick','枪跳倍率'],
    ['velocity','初速 m/s（可空）',true],['walkSpeed','持枪行走 m/s（可空）',true],['adsMoveSpeed','开镜移动 m/s（可空）',true],
    ['pullSpeed','下拉均速 单位/秒（可空）',true],['pullShots','统计发数 2–15（默认 15）',true],
    ['capacity','实际弹容量（发）',true],['holdSeconds','屏息时长（秒）',true],['holdScale','屏息后坐系数（如 0.76）',true],['dumpSeconds','首发至末发耗时（秒）',true]];
  show(base?'补充记录 · '+base.name:'手动录入枪械',`
   <form id="recordForm">
    ${base?'':`<label>枪械名称<input name="weapon" type="text" required maxlength="60" placeholder="输入枪械名称"></label>`}
    <h3>配装和精校</h3>
    <div class="recordGrid">${fields.map(([k,v])=>`<label>${v}<input type="text" name="${k}" maxlength="160" placeholder="选填"></label>`).join('')}</div>
    <h3>评分输入</h3>
    <div class="recordGrid">${numbers.map(([k,v,optional])=>`<label>${v}<input type="number" name="${k}" step="any" min="0" ${optional?'':'required'}></label>`).join('')}</div>
    <p class="tip">请录入相对于基准的倍率。例如 0.6 表示基准的 60%。记录包不推算其他精校或配件，若无独立模型，将使用线性估算。可在枪械库里继续补充记录。</p>
    <p class="tip">下拉均速填该配装累计上跳除以首末发间隔秒数，须与内置模型同单位。缺少数据时，关闭下拉限制可查看该记录。</p>
    <p class="tip">请录入非屏息状态的后坐和下拉。参与屏息榜需填写弹容量、屏息时长和屏息后坐系数。按清匣耗时筛选还需填首发至末发耗时。</p>
    <div id="errorMsg"></div>
    <div class="actions"><button class="primary" type="submit">保存并查看</button><button type="button" class="thin" id="cancelEntry">返回</button></div>
   </form>`);
  $('cancelEntry').onclick=library;
  $('recordForm').onsubmit=async e=>{
    e.preventDefault();
    const data=new FormData(e.target);
    const row={};
    for(const [k] of fields)if(data.get(k).trim())row[k]=data.get(k).trim();
    for(const [k] of numbers)if(data.get(k)!=='')row[k]=Number(data.get(k));
    const g=base?{...base,rows:[...base.rows,row]}:{schema:1,type:'records',id:'local-'+Date.now(),name:data.get('weapon').trim(),
      source:'手动录入',mode:'烽火地带 · PC',rows:[row]};
    try{await addGun(g,!!base);}catch(e){flash(e.message,true);}
  };
}
async function addGun(g,append=false){
  Lab.validate(g);
  if(builtin(g.id))throw Error('内置数据受保护，请使用新的枪械 ID 导入');
  if(g.type==='model')Lab.create(g).query({top:1});
  if(!append&&guns.has(g.id)&&!confirm('本地已有相同 ID，确认用新文件替换「'+guns.get(g.id).name+'」？'))return;
  if(db)await storeOp('put',g);
  guns.set(g.id,g);activate(g);
  flash(db?'已保存到本地枪械库':'仅本次页面可用，请导出 JSON 备份',!db);
}
$('importInput').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
    if(file.size>24*1024*1024)throw Error('请导入小于 24 MB 的 JSON 文件');
    await addGun(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));
  }catch(e){
    const text='导入失败 · '+e.message;
    if($('errorMsg'))$('errorMsg').textContent=text;else flash(text,true);
  }
};
$('libraryBtn').onclick=$('switchGun').onclick=library;
(async()=>{
  try{
    db=await openStore();
    for(const item of await storeOp('getAll')){
      try{Lab.validate(item);if(!builtin(item.id))guns.set(item.id,item);}catch{}
    }
  }catch{db=null;}
  activate(guns.get(preferences.id)||builtins[0],true);
})();
