/* Offline ranking engine. Shared by the UI, the worker, and the Node regression suite. */
const Lab = (() => {
  'use strict';
  const weights = [32, 28, 15, 10, 15];
  // Five weights retain the legacy aggregate. With six weights the two
  // directional terms REPLACE that aggregate. ADS always comes last.
  const presets = {legacy:weights, split:[32,28,15,5,5,15], trial:[34,26,9,10,6,15], pull:[32,0,15,10,15]};
  // Fixed SOL AS Val: Phantom 98, UR 2, Scorpio -20, reverse barrel, 45 rounds.
  // This is independent of the current weapon, its user filters and the ADS cap.
  const pullReference=6.359868826841311;
  const defaultPullLimit=1.2;
  const passesPull=(ratio,q)=>q.pullLimit==null||(ratio!=null&&ratio<=q.pullLimit+1e-12);
  function withPull(profile,r,record=false){
    const pullSpeed=record&&r.pullSpeed!=null?r.pullSpeed:
      profile.pullBase!=null?profile.pullBase*r.v:null;
    return {...r,pullSpeed,pullRatio:pullSpeed==null?null:pullSpeed/pullReference,
      pullShots:pullSpeed==null?null:((record&&r.pullShots)||profile.pullShots||15)};
  }
  const supportsAxes = g => g.type==='model' && g.kickAxes===true;
  const defaults = {limit:250, inclusive:false, rounded:false, top:10, weights,held:false,holdRule:'capacity',holdTarget:30,
    mode:'auto', length:0, filters:['','','','',''], variants:false,
    coverMode:'auto',coverCounts:[0,0,0,0,0]};
  const clamp = x => Math.max(0,Math.min(1,x));
  const validText = x => typeof x === 'string' && x.trim() && x.length <= 240;
  const num = x => Number.isFinite(x) && Math.abs(x) <= 1e6;
  const positive = x => num(x) && x>=0;
  function totalBuilds(g){
    if(g.type==='records')return g.rows.length;
    return (g.extraSlots||[]).reduce((n,s)=>n*s.items.length,g.optics.length*g.assemblies.length);
  }
  function coverLimit(g,ids=[]){
    let cap=g.covers?.slots.length||0;
    if(g.covers?.limits)for(const id of ids)if(id&&Object.hasOwn(g.covers.limits,id))cap=Math.min(cap,g.covers.limits[id]);
    return cap;
  }
  const validRms=rms=>Array.isArray(rms) && rms.length===2 && rms.every(a=>Array.isArray(a)&&a.length>0&&a.length<=10&&a.every(b=>Array.isArray(b)&&b.length===3&&b.every(num)&&b[0]>=0&&b[2]>=0&&Math.abs(b[0]+b[1]+b[2]-1)<0.001&&b[1]**2<=4*b[0]*b[2]+1e-8));
  function check(ok,msg) { if(!ok) throw new Error(msg); }
  function validate(g){
    check(g && g.schema===1 && ['model','records'].includes(g.type),'需要 schema 1 的 model 或 records 数据包');
    check(typeof g.id==='string' && /^[a-zA-Z0-9_-]{1,80}$/.test(g.id) && validText(g.name),'请提供唯一的英文 ID 和枪械名称');
    for(const k of ['version','source','summary','note','mode']) check(!g[k]||validText(g[k]),'无效的说明字段 '+k);
    if(g.rms) check(validRms(g.rms),'RMS 模型系数异常');
    const validPull=p=>(p.pullBase==null||positive(p.pullBase))&&
      (p.pullShots==null||Number.isInteger(p.pullShots)&&p.pullShots>=2&&p.pullShots<=15);
    check(validPull(g),'请检查下拉基准和统计发数');
    const validCapacity=n=>Number.isInteger(n)&&n>0&&n<=10000;
    if(g.hold){
      check(g.type==='model'&&[g.hold.baseSeconds,g.hold.baseRecoil].every(n=>num(n)&&n>0)&&
        (g.hold.sway==null||positive(g.hold.sway)),'屏息参数异常');
      for(const key of ['holdTime','holdRecoil']){
        const c=g.curves?.[key];
        check(Number.isInteger(c?.start)&&Array.isArray(c.values)&&c.values.length&&c.values.every(n=>num(n)&&n>0),'缺少屏息曲线 '+key);
      }
      for(const p of [g,...(g.profiles||[])]){
        const f=p.firing;
        check(validCapacity(f?.capacity)&&num(f.intervalMs)&&f.intervalMs>0&&
          (!f.firstShots||(Number.isInteger(f.firstShots)&&f.firstShots>0&&num(f.firstIntervalMs)&&f.firstIntervalMs>0)),'屏息计算需要弹容量和实际射击间隔');
      }
    }
    if(g.type==='records'){
      check(!g.covers&&!g.extraSlots&&!g.profiles,'附加槽位需要完整配件模型');
      check(Array.isArray(g.rows) && g.rows.length>0 && g.rows.length<=100000,'rows 需要 1 至 100000 条记录');
      for(const [i,r] of g.rows.entries()){
        check(r&&(r.capacity==null||validCapacity(r.capacity))&&['holdSeconds','holdScale','dumpSeconds'].every(k=>r[k]==null||positive(r[k])),'第 '+(i+1)+' 行屏息数据有误');
        check(r && ['ms','h','v','shake','kick'].every(k=>positive(r[k])) && r.ms>0 &&
              ['optic','front','stock','rear','pad','tune'].every(k=>r[k]==null||validText(r[k])) &&
              validPull(r)&&['velocity','walkSpeed','adsMoveSpeed','pullSpeed'].every(k=>r[k]==null||positive(r[k])), '第 '+(i+1)+' 行的属性、下拉速度或配件名有误');
      }
      return;
    }
    check(g.base&&['D3','D4','D5','D6','M5','velocity'].every(k=>num(g.base[k])) && g.rms, '缺少基础面板或压枪模型');
    if(g.movement){
      const {walkSpeed,adsModifier,delta}=g.movement;
      check(positive(walkSpeed)&&num(adsModifier)&&Number.isInteger(delta?.start)&&Array.isArray(delta.values)
        &&delta.values.length&&delta.values.every(num),'持枪移速或开镜移速曲线无效');
    }
    for(const key of ['ads','recoil','kick','shake']){
      const c=g.curves?.[key];
      check(c&&Number.isInteger(c.start)&&Array.isArray(c.values)&&c.values.length&&c.values.every(positive),'缺失曲线 '+key);
    }
    check(g.parts&&g.tunes&&g.assemblies&&Array.isArray(g.fixed)&&Array.isArray(g.optics)&&g.optics.length&&Array.isArray(g.assemblies)&&g.assemblies.length&&g.assemblies.length*g.optics.length<=60000,'配件组合表缺失或过大');
    const idOK = id=>typeof id==='string' && /^[\w-]{1,64}$/.test(id) && Object.hasOwn(g.parts,id);
    if(g.extraSlots){
      check(Array.isArray(g.extraSlots)&&g.extraSlots.length<=5&&g.extraSlots.every(s=>s&&validText(s.name)
        &&Array.isArray(s.items)&&s.items.length&&s.items.every(idOK)&&new Set(s.items).size===s.items.length)
        &&totalBuilds(g)<=600000,'附加槽位无效或组合数过大');
    }
    if(g.profiles){
      check(Array.isArray(g.profiles)&&g.profiles.length<=64&&g.profiles.every(p=>p&&Array.isArray(p.requires)
        &&p.requires.every(idOK)&&validRms(p.rms)&&validPull(p)&&p.firing&&positive(p.firing.capacity)
        &&Array.isArray(p.firing.lengths)&&p.firing.lengths.every(n=>Number.isInteger(n)&&n>0&&n<=p.firing.capacity)),'连射模型或弹匣容量无效');
    }
    if(g.covers){
      const {items,slots}=g.covers;
      check(Array.isArray(slots)&&slots.length>=1&&slots.length<=5&&new Set(slots).size===slots.length&&slots.every(Number.isInteger)
        &&Array.isArray(items)&&items.length===5&&new Set(items).size===5&&items.every(idOK),'护木片槽位或零件无效');
      check(Object.entries(g.covers.limits||{}).every(([i,n])=>idOK(i)&&Number.isInteger(n)&&n>=0&&n<=slots.length),'护木片数量限制无效');
      for(const id of items){
        const {add,mul,tunes}=g.parts[id];
        check(add&&!mul&&!tunes&&Object.keys(add).every(k=>['D3','D4','D5','D6','M3','M5','M6'].includes(k))
          &&[3,5,6].every(i=>add['D'+i]===add['M'+i])&&[0,1].includes(add.M3||0),'护木片属性超出可用范围');
      }
    }
    check(g.fixed.includes(g.barrel) && [...g.fixed,...g.optics].every(idOK) &&
      g.assemblies.every(row=>Array.isArray(row)&&row.length===4&&row.every(idOK)),'配件 ID 缺失或配件表引用错误');
    for(const t of Object.values(g.tunes)){
      check(['length','position','stockPadPosition','cheekRestPosition','thickness','weight'].includes(t.kind) &&
        Array.isArray(t.keys) && t.keys.length && t.keys.every(k=>['h','v','kick','ads','velocity','adsMove'].includes(k)) &&
        Array.isArray(t.steps)&&t.steps.length>0&&t.steps.length<=501&&
        t.steps.some(v=>v[0]===t.default)&&t.steps.every(v=>Array.isArray(v)&&v.length===1+t.keys.length&&v.every(num)), '精校档位不完整');
    }
    for(const p of Object.values(g.parts)){
      check(p.baseSpeed==null||positive(p.baseSpeed),'枪口初速无效');
      check(validText(p.name)&&validText(p.short)&&(!p.tunes||(Array.isArray(p.tunes)&&p.tunes.length<=8&&p.tunes.every(t=>Object.hasOwn(g.tunes,t)))),'配件名称或精校引用错误');
      for(const [k,n] of Object.entries(p.add||{})){
        check(['M3','M5','M6','D3','D4','D5','D6','sh','sv','h','v','kick','ads','velocity','adsMove'].includes(k)&&num(n)&&(!/^[DM]/.test(k)||Number.isInteger(n)),'属性修正有误 '+k);
      }
      for(const [k,n] of Object.entries(p.mul||{}))check(['sh','sv','kick','kh','kv'].includes(k)&&positive(n),'独立乘区有误');
    }
  }
  function normalize(raw){
    check(Array.isArray(raw)&&[5,6].includes(raw.length)&&raw.every(positive),'权重必须为五或六项非负数');
    const s=raw.reduce((a,b)=>a+b,0);
    check(s>0,'请至少保留一项非零权重');
    return raw.map(n=>100*n/s);
  }
  function checkedWeights(g,raw){
    const w=normalize(raw);
    check(w.length===5||supportsAxes(g),'该数据包未声明双轴枪跳，暂只支持原版评分');
    return w;
  }
  function pass(ms,q){
    const t=q.rounded ? Math.round(ms):ms;
    return q.inclusive ? t<=q.limit+1e-9 : t<q.limit-1e-9;
  }
  function fraction(g,axis,m){
    // An imported record pack may provide its own RMS curves. If omitted,
    // h/v are used directly as normalized residuals, never AS Val coefficients.
    if(!g.rms) return clamp((1-m)/.6);
    const a=g.rms[axis];
    let sum=0;
    for(const [x,y,z] of a)sum+=Math.sqrt(Math.max(0,x*m*m+y*m+z));
    return clamp((1-sum/a.length)/.6);
  }
  const kickFraction=k=>clamp((1-k)/.4);
  function score(g,r,w){
    const kick=w.length===6?[kickFraction(r.kickH),kickFraction(r.kickV)]:[kickFraction(r.kick)];
    const points=[fraction(g,0,r.h),fraction(g,1,r.v),clamp((1-r.shake)/.85),
      ...kick,clamp((350-r.ms)/100)].map((f,i)=>f*w[i]);
    return {...r,points,score:points.reduce((a,b)=>a+b,0)};
  }
  function lengthTune(g){
    return g.type==='model'? (g.parts[g.barrel].tunes||[]).map(k=>g.tunes[k]).find(t=>t.kind==='length'):null;
  }
  const token=(id,tid)=>id+':'+tid;
  const rank=(a,b)=>b.score-a.score || a.ms-b.ms;
  const rankNormal=(a,b)=>b.normalScore-a.normalScore || a.ms-b.ms;
  const rankDepth=20;
  // Insert after exact ties so either order retains the enumeration order.
  function keep(list,limit,row,order){
    if(list.length===limit&&order(row,list[limit-1])>=0)return;
    let lo=0,hi=list.length;
    while(lo<hi){
      const mid=(lo+hi)>>1;
      if(order(row,list[mid])<0)hi=mid;else lo=mid+1;
    }
    list.splice(lo,0,row);
    if(list.length>limit)list.pop();
  }
  function describe(g){
    validate(g);
    const cols=Array.from({length:5},()=>new Map());
    if(g.type==='model'){
      for(const id of g.optics)cols[0].set(id,g.parts[id].name);
      for(const ids of g.assemblies)ids.forEach((id,i)=>cols[i+1].set(id,id==='0'&&i===3?'无底座':g.parts[id].name));
      for(const s of g.extraSlots||[])cols.push(new Map(s.items.map(id=>[id,id==='0'?'无'+s.name:g.parts[id].name])));
    }else{
      for(const row of g.rows)recordIds(row).forEach((id,i)=>cols[i].set(id,id));
    }
    return cols.map(c=>[...c]);
  }
  function recordIds(r){return ['optic','front','stock','rear','pad'].map(k=>r[k]||'—');}
  const match=(ids,filters)=>ids.every((id,i)=>!filters[i]||filters[i]===id);
  function lookup(c,v){
    check(Number.isInteger(v)&&v>=c.start && v<c.start+c.values.length,'曲线不覆盖属性值 '+v);
    return c.values[v-c.start];
  }
  // SOL firing starts at time zero. A firstShots group of 4 spans 3 short intervals.
  function holdInfo(g,delta,firing,record=null){
    if(record){
      const {holdSeconds,holdScale,capacity,dumpSeconds=null}=record;
      return holdSeconds!=null&&holdScale!=null&&capacity?{holdSeconds,holdScale,capacity,dumpSeconds}:null;
    }
    if(!g.hold)return null;
    const {capacity,firstShots=0,firstIntervalMs=0,intervalMs}=firing;
    const early=Math.min(capacity-1,Math.max(0,firstShots-1));
    return {capacity,dumpSeconds:(early*firstIntervalMs+(capacity-1-early)*intervalMs)/1000,
      holdSeconds:g.hold.baseSeconds/lookup(g.curves.holdTime,delta),
      holdScale:g.hold.baseRecoil*lookup(g.curves.holdRecoil,delta)};
  }
  const need=(info,q)=>info&&(q.holdRule==='duration'?info.dumpSeconds:q.holdRule==='custom'?q.holdTarget:info.capacity);
  const canHold=(info,q)=>need(info,q)!=null&&info.holdSeconds+1e-9>=need(info,q);
  function acceptHold(info,q,stats){
    stats.checkedHold=true;
    const required=need(info,q);
    if(required==null)return false;
    if(!stats.closest||info.holdSeconds-required>stats.closest.margin)
      stats.closest={...info,required,margin:info.holdSeconds-required};
    if(!canHold(info,q))return false;
    stats.passedHold=true;
    return true;
  }
  // The SOL trajectory scale multiplies both recoil axes, not gun kick or camera shake.
  // Compute both scores for the exact same dials. Only the active score drives ranking.
  function scoredPair(profile,raw,w,info,q,record=false){
    const normal=score(profile,withPull(profile,raw,record),w);
    const held=!!q.held&&!!info;
    const boosted=info?score(profile,{...normal,h:raw.h*info.holdScale,v:raw.v*info.holdScale,
      pullSpeed:normal.pullSpeed==null?null:normal.pullSpeed*info.holdScale,
      pullRatio:normal.pullRatio==null?null:normal.pullSpeed*info.holdScale/pullReference},w):null;
    return {...(held?boosted:normal),...info,held,holdEligible:canHold(info,q),holdRequired:need(info,q),
      normalH:normal.h,normalV:normal.v,normalPull:normal.pullRatio,normalScore:normal.score,
      heldH:boosted?.h,heldV:boosted?.v,heldPull:boosted?.pullRatio,heldScore:boosted?.score};
  }
  function heldFronts(b,info,memo){
    let scales=memo.get(b.fronts);
    if(!scales)memo.set(b.fronts,scales=new Map());
    let fronts=scales.get(info.holdScale);
    if(!fronts){
      fronts=b.fronts.map(f=>{
        const h=f.h*info.holdScale,v=f.v*info.holdScale;
        return {raw:f,h,v,ads:f.ads,fh:fraction(b.profile,0,h),fv:fraction(b.profile,1,v)};
      });
      scales.set(info.holdScale,fronts);
    }
    return fronts;
  }
  function makePlan(g,mode,length,picks=null){
    // Non-trading axes have a shared optimum in all scoring dimensions.
    // Only front/stock trade-offs require a cross product.
    const map=new Map();
    for(const [id,p] of Object.entries(g.parts)){
      const add={...p.add}, chosen={};
      let variable=null;
      for(const tid of p.tunes||[]){
        const t=g.tunes[tid], key=token(id,tid);
        const {keys,kind,steps}=t;
        const neutral=steps.findIndex(v=>v[0]===t.default);
        let i=neutral;
        if(picks){
          i=picks[key]??neutral;
        }else if(mode!=='default'){
          if(kind==='length'&&mode==='length'){
            i=steps.findIndex(v=>v[0]===length);
          }else if(kind==='length'&&mode==='normal'){
            i=neutral;
          }else if(keys.includes('ads') && keys.some(k=>k==='h'||k==='v'||k==='kick')){
            if(mode!=='neutral'){
              check(!variable,'同一配件包含多组需要联合求解的精校');
              variable={key,tid,steps:steps.map((v,j)=>{
                const s={h:0,v:0,ads:0,kick:0,i:j};
                keys.forEach((k,n)=>s[k]=v[n+1]);
                return s;
              })};
              continue;
            }
          }else{
            const indices=keys.map((k,n)=>k==='velocity'||k==='adsMove'?0:n+1).filter(Boolean);
            const mins=indices.map(n=>Math.min(...steps.map(v=>v[n])));
            if(indices.length)i=steps.findIndex(v=>indices.every((n,j)=>v[n]===mins[j]));
          }
        }
        check(steps[i],'精校档位不适用，请检查数据包');
        chosen[key]=i;
        keys.forEach((k,n)=>add[k]=(add[k]||0)+steps[i][n+1]);
      }
      if(variable)variable.min=Math.min(...variable.steps.map(t=>t.ads));
      map.set(id,{add,mul:p.mul,chosen,variable});
    }
    return map;
  }
  const fixedStep=[{i:0,h:0,v:0,kick:0,ads:0}];
  // Free positions offer the same five parts. Enumerate multisets
  // (including vacancies) once. Moving identical covers never changes a stat.
  function coverOptions(g,mode='auto',counts){
    if(!g.covers)return [null];
    const {items,slots}=g.covers;
    const options=[];
    function add(values){
      check(Array.isArray(values)&&values.length===items.length&&values.every(x=>Number.isInteger(x)&&x>=0)
        &&values.reduce((s,x)=>s+x,0)<=slots.length,'护木片最多装 '+slots.length+' 片，请检查数量');
      const delta=k=>values.reduce((s,n,i)=>s+n*(g.parts[items[i]].add[k]||0),0);
      options.push({counts:values.slice(),control:delta('M3'),handling:delta('M5'),stability:delta('M6'),hip:delta('D4')});
    }
    function walk(values,left){
      if(values.length===items.length){add(values);return;}
      for(let i=0;i<=left;i++)walk([...values,i],left-i);
    }
    if(mode==='auto')walk([],slots.length);
    else if(mode==='none')add(items.map(()=>0));
    else if(mode==='custom')add(counts);
    else throw new Error('未知的护木片模式');
    return options;
  }
  function gather(g,plan,ids){
    const [,f,s]=ids;
    const a={M3:0,M5:0,M6:0,D3:0,D4:0,D5:0,D6:0,h:0,v:0,kick:0,ads:0,sh:0,sv:0,velocity:0,adsMove:0};
    const m={kick:1,sh:1,sv:1,kh:1,kv:1};
    const picks={};
    for(const id of [...g.fixed,...ids]){
      const part=plan.get(id);
      for(const k in part.add)a[k]+=part.add[k];
      for(const k in part.mul)m[k]*=part.mul[k];
      Object.assign(picks,part.chosen);
      if(part.variable)check(id===f||id===s,'可变精校需在前握或枪托上');
    }
    const index=g.profiles?.findIndex(p=>p.requires.every(id=>ids.includes(id)))??-1;
    const profile=index<0?g:g.profiles[index];
    return {a,m,picks,profile,index};
  }
  function makeGroup(g,plan,ids,cache,control=0,context=gather(g,plan,ids)){
    const [,f,s]=ids;
    const {a,m,picks,profile,index}=context;
    const panel=[g.base.D3+a.D3+control,g.base.D5+a.D5,g.base.M5+a.M5,g.base.D6+a.D6,g.base.D4+a.D4];
    const d=1000*lookup(g.curves.ads,panel[2]), c=lookup(g.curves.recoil,a.M3+control);
    const k=lookup(g.curves.kick,a.M3+control);
    const shakeScale=((1+a.sh)*m.sh+(1+a.sv)*m.sv);
    const shake=lookup(g.curves.shake,a.M6)*shakeScale/2;
    const fv=plan.get(f).variable, sv=plan.get(s).variable;
    const key=['f',fv?.tid,index,c,a.h,a.v].join('|');
    let fronts=cache.get(key);
    if(!fronts){
      fronts=(fv?.steps||fixedStep).map(t=>{
        const h=c*(1+a.h+t.h),v=c*(1+a.v+t.v);
        check(h>=0&&v>=0&&!t.kick,'前握修正超出模型范围');
        return {i:t.i,ads:t.ads,adsMove:t.adsMove||0,h,v,fh:fraction(profile,0,h),fv:fraction(profile,1,v)};
      });
      fronts.descending=fronts.every((f,i)=>!i||f.v<=fronts[i-1].v);
      cache.set(key,fronts);
    }
    const skey=['s',sv?.tid,k,a.kick,m.kick,m.kh,m.kv].join('|');
    let stocks=cache.get(skey);
    if(!stocks){
      stocks=(sv?.steps||fixedStep).map(t=>{
        const kick=k*(1+a.kick+t.kick)*m.kick;
        check(kick>=0&&!t.h&&!t.v,'枪托修正超出模型范围');
        const kickH=kick*m.kh,kickV=kick*m.kv;
        return {i:t.i,ads:t.ads,adsMove:t.adsMove||0,kick,kickH,kickV,fk:kickFraction(kick),fh:kickFraction(kickH),fv:kickFraction(kickV)};
      });
      cache.set(skey,stocks);
    }
    const minStock=sv?.min||0, minAds=1+a.ads+(fv?.min||0)+minStock;
    check(shake>=0&&d>0&&minAds>0,'开镜或镜晃数据超出范围');
    const baseSpeed=g.parts[ids[5]]?.baseSpeed??g.base.velocity;
    return {ids,picks,panel,profile,shake,shakeScale,stability:a.M6,minStock,minAds,velocity:baseSpeed*(1+a.velocity),
      d,ads:1+a.ads,adsMove:a.adsMove,fronts,stocks,fkey:fv?.key,skey:sv?.key};
  }
  function coverADS(g,b,cover){
    return cover?1000*lookup(g.curves.ads,b.panel[2]+cover.handling):b.d;
  }
  function coverShake(g,b,cover){
    return cover?lookup(g.curves.shake,b.stability+cover.stability)*b.shakeScale/2:b.shake;
  }
  function materialize(g,b,f,s,w,cover=null,q=defaults){
    f=f.raw||f;
    const picks={...b.picks};
    if(b.fkey)picks[b.fkey]=f.i;
    if(b.skey)picks[b.skey]=s.i;
    const panel=b.panel.slice();
    if(cover){
      panel[1]+=cover.handling;panel[2]+=cover.handling;panel[3]+=cover.stability;panel[4]+=cover.hip;
    }
    // Reference values only. Resolve after covers and the selected dials,
    // outside the scoring loop so movement never breaks ties or adds variants.
    const walkSpeed=g.movement?.walkSpeed;
    const adsMoveSpeed=g.movement?walkSpeed*(1+g.movement.adsModifier+
      lookup(g.movement.delta,panel[2]-g.base.M5)+b.adsMove+f.adsMove+s.adsMove):undefined;
    const info=holdInfo(g,b.stability+(cover?.stability||0),b.profile.firing);
    return scoredPair(b.profile,{ids:b.ids,picks,panel,walkSpeed,adsMoveSpeed,firing:b.profile.firing,coverCounts:cover?.counts,shake:coverShake(g,b,cover),velocity:b.velocity,ms:coverADS(g,b,cover)*(b.ads+f.ads+s.ads),
      h:f.h,v:f.v,kick:s.kick,kickH:s.kickH,kickV:s.kickV},w,info,q);
  }
  function manual(g,ids,picks,raw,counts,q=defaults){
    if(g.extraSlots)check(ids.length===5+g.extraSlots.length&&g.extraSlots.every((slot,i)=>slot.items.includes(ids[5+i]))&&
      g.optics.includes(ids[0])&&g.assemblies.some(a=>a.every((id,i)=>ids[i+1]===id)),'配件组合不兼容');
    if(counts)check(counts.reduce((a,n)=>a+n,0)<=coverLimit(g,ids),'护木片数量超过该护木可用槽位');
    const cover=coverOptions(g,counts?'custom':'none',counts)[0];
    const b=makeGroup(g,makePlan(g,'auto',0,picks),ids,new Map(),cover?.control||0);
    return materialize(g,b,b.fronts[0],b.stocks[0],checkedWeights(g,raw),cover,q);
  }
  // Extra sockets multiply the search by up to 108. Stream those combinations
  // instead of retaining a solved object for every combination and cover.
  function extensions(g,plan,filters){
    let tuples=[[]];
    for(const [j,slot] of g.extraSlots.entries()){
      const choices=slot.items.filter(id=>!filters[j+5]||filters[j+5]===id);
      tuples=tuples.flatMap(tuple=>choices.map(id=>[...tuple,id]));
    }
    return tuples.map(ids=>{
      let M5=0,M6=0,sh=1,sv=1;
      for(const id of ids){
        const p=plan.get(id);
        check(!p.variable&&!p.add.ads&&!p.add.sh&&!p.add.sv,'附加槽位不支持独立开镜精校或镜晃加算');
        M5+=p.add.M5||0;M6+=p.add.M6||0;
        sh*=p.mul?.sh??1;sv*=p.mul?.sv??1;
      }
      return {ids,M5,M6,sh,sv,cap:coverLimit(g,ids)};
    });
  }
  // Different guns, calibres and stocks can have identical ADS grids. Count
  // exact legal pairs per handling value once, keeping the game's addition order.
  function adsGrid(g,q,plan,pack,grids){
    const f=plan.get(pack.ids[1]).variable, s=plan.get(pack.ids[2]).variable;
    const start=1+pack.base.a.ads;
    const key=[f?.tid,s?.tid,start].join('|');
    if(grids.has(key))return grids.get(key);
    const fs=f?.steps||fixedStep, ss=s?.steps||fixedStep;
    const min=start+(f?.min||0)+(s?.min||0);
    const values=[];
    function at(handling){
      const idx=handling-g.curves.ads.start;
      if(values[idx])return values[idx];
      const d=1000*lookup(g.curves.ads,handling);
      let n=0;
      const perFront=new Uint32Array(fs.length);
      if(pass(d*min,q))for(const [i,x] of fs.entries())for(const y of ss)if(pass(d*(start+x.ads+y.ads),q)){n++;perFront[i]++;}
      const after=new Uint32Array(fs.length+1);
      let last=-1;
      for(let i=fs.length-1;i>=0;i--){
        after[i]=after[i+1]+perFront[i];
        if(last<0&&perFront[i])last=i;
      }
      return values[idx]={d,n,perFront,after,last,fast:d*min};
    }
    grids.set(key,at);
    return at;
  }
  // A stock dial changes ADS and kick, never the vertical trajectory. Cache
  // the intersection of the ADS grid and the pull cap before any score pruning.
  function qualified(timing,b,q){
    const fronts=b.fronts;
    const memo=timing.pulls??=new WeakMap();
    if(memo.has(fronts))return memo.get(fronts);
    let n=0,min=Infinity;
    if(b.profile.pullBase!=null)for(let i=0;i<fronts.length;i++){
      if(!timing.perFront[i])continue;
      const ratio=fronts[i].v*b.profile.pullBase/pullReference;
      min=Math.min(min,ratio);
      if(passesPull(ratio,q))n+=timing.perFront[i];
    }
    const result={n,min};
    memo.set(fronts,result);
    return result;
  }
  // Avoid constructing an array of fully scored front dials for every
  // stability level just to discover that their ADS and pull ranges do not overlap.
  function heldCount(timing,b,q,info,stats){
    if(q.pullLimit==null)return timing.n;
    const base=b.profile.pullBase,fs=b.fronts,scale=info.holdScale;
    if(base==null||timing.last<0)return 0;
    if(fs.descending){
      const min=fs[timing.last].v*scale*base/pullReference;
      if(stats)stats.minPull=Math.min(stats.minPull,min);
      if(!passesPull(min,q))return 0;
      let lo=0,hi=timing.last;
      while(lo<hi){
        const mid=(lo+hi)>>1;
        if(passesPull(fs[mid].v*scale*base/pullReference,q))hi=mid;
        else lo=mid+1;
      }
      return timing.after[lo];
    }
    let n=0;
    for(let i=0;i<=timing.last;i++)if(timing.perFront[i]){
      const ratio=fs[i].v*scale*base/pullReference;
      if(stats)stats.minPull=Math.min(stats.minPull,ratio);
      if(passesPull(ratio,q))n+=timing.perFront[i];
    }
    return n;
  }
  function* stream(g,groups,plan,q,covers,stats,cache,holdAt){
    if(!g.extraSlots){
      for(const pack of groups)if(match(pack.ids,q.filters))yield pack;
      return;
    }
    const extra=extensions(g,plan,q.filters);
    const grids=new Map(), mix=new Map(), stable=new Map();
    for(const e of extra){
      if(!mix.has(e.cap))mix.set(e.cap,covers.filter(c=>!c||c.counts.reduce((a,b)=>a+b,0)<=e.cap));
    }
    for(const pack of groups){
      if(!match(pack.ids,q.filters))continue;
      const {a,m}=pack.base??=gather(g,plan,pack.ids);
      const get=adsGrid(g,q,plan,pack,grids);
      const cap=coverLimit(g,pack.ids);
      for(const e of extra){
        const slots=Math.min(cap,e.cap);
        if(!mix.has(slots))mix.set(slots,covers.filter(c=>!c||c.counts.reduce((a,b)=>a+b,0)<=slots));
        if(!mix.get(slots).length)continue;
        const scale=(1+a.sh)*(m.sh*e.sh)+(1+a.sv)*(m.sv*e.sv);
        const stab=a.M6+e.M6, handling=g.base.M5+a.M5+e.M5;
        const key=slots+'|'+scale+'|'+stab;
        let legal=stable.get(key);
        if(!legal){
          const bins=new Map();
          for(const c of mix.get(slots)){
            const shake=lookup(g.curves.shake,stab+(c?.stability||0))*scale/2;
            if(shake>=.90)continue;
            // Stability also changes duration and both recoil axes when held.
            const delta=c?.handling||0,key=q.held?delta*10+(c?.stability||0):delta;
            if(!bins.has(key))bins.set(key,[]);
            bins.get(key).push(c);
          }
          legal=Array.from(bins.values(),items=>{
            const delta=items[0]?.handling||0,stability=stab+(items[0]?.stability||0);
            // With equal control and handling, only the shake term changes.
            // Keep all mixes for counts and the separate calibration ranking.
            const best=new Map();
            for(const c of items){
              const k=c?.control||0, old=best.get(k);
              const shake=lookup(g.curves.shake,stab+(c?.stability||0))*scale/2;
              const points=clamp((1-shake)/.85)*q.weights[2];
              if(!old||points>old.points)best.set(k,{c,points});
            }
            const copies=new Map();
            for(const c of items)copies.set(c?.control||0,(copies.get(c?.control||0)||0)+1);
            return {delta,stability,items,copies,kept:q.variants?items:Array.from(best.values(),v=>v.c)};
          });
          stable.set(key,legal);
        }
        stats.total++;
        if(!legal.length){stats.blocked++;continue;}
        let n=0,context,ids,profile,byControl=[];
        const eligible=q.held?[]:legal;
        for(const bin of legal){
          const {delta,items,copies,stability}=bin;
          const timing=get(handling+delta);
          if(!q.held)stats.fastest=Math.min(stats.fastest,timing.fast);
          let info;
          if(q.held){
            ids??=pack.ids.concat(e.ids);
            profile??=g.profiles?.find(p=>p.requires.every(id=>ids.includes(id)))||g;
            info=holdAt(profile,stability);
            if(!timing.n){
              if(canHold(info,q))stats.fastest=Math.min(stats.fastest,timing.fast);
              continue;
            }
            if(!acceptHold(info,q,stats))continue;
            stats.fastest=Math.min(stats.fastest,timing.fast);
            eligible.push(bin);
          }
          if(!timing.n)continue;
          if(q.pullLimit==null){n+=timing.n*items.length;continue;}
          ids??=pack.ids.concat(e.ids);
          context??=gather(g,plan,ids);
          stats.hasAds=true;
          for(const [control,multiplicity] of copies){
            const b=byControl[control]??=makeGroup(g,plan,ids,cache,control,context);
            if(q.held)n+=heldCount(timing,b,q,info,stats)*multiplicity;
            else{
              const valid=qualified(timing,b,q);
              stats.minPull=Math.min(stats.minPull,valid.min);
              n+=valid.n*multiplicity;
            }
          }
        }
        if(!n)continue;
        stats.variants+=n;
        stats.count++;
        ids??=pack.ids.concat(e.ids);
        yield {ids,byControl,context:context??gather(g,plan,ids),legal:eligible,get,handling};
      }
    }
  }
  function* feasible(pack){
    for(const {delta,kept} of pack.legal){
      if(pack.get(pack.handling+delta).n)yield* kept;
    }
  }
  // At a fixed ADS grid and front-grip step, the best stock step depends
  // only on kick and ADS. Retain near-ties for exact full-score tie-breaking.
  function stockRanges(b,timing,q,w){
    const memo=timing.memo??=new WeakMap();
    if(memo.has(b.stocks))return memo.get(b.stocks);
    const ranges=new Uint16Array(2*b.fronts.length), dual=w.length===6;
    for(let i=0;i<b.fronts.length;i++){
      const start=b.ads+b.fronts[i].ads;
      let best=-1;
      for(let j=0;j<b.stocks.length;j++){
        const s=b.stocks[j],ms=timing.d*(start+s.ads);
        if(!pass(ms,q))continue;
        const v=(dual?s.fh*w[3]+s.fv*w[4]:s.fk*w[3])+clamp((350-ms)/100)*w.at(-1);
        if(v<best-1e-10)continue;
        if(v>best+1e-10)ranges[2*i]=j;
        best=Math.max(best,v);
        ranges[2*i+1]=j+1;
      }
    }
    memo.set(b.stocks,ranges);
    return ranges;
  }
  function create(g){
    validate(g);
    let groups=[], lastKey='',plan,cache;
    const automatic=coverOptions(g);
    const records=g.type==='records'?g.rows.map((row,recordIndex)=>({...row,recordIndex,ids:recordIds(row)})):null;
    function prepare(q){
      const key=q.mode+'|'+(q.mode==='length'?q.length:0);
      if(key===lastKey)return;
      plan=makePlan(g,q.mode,q.length);cache=new Map();
      const all=[];
      for(const o of g.optics)for(const a of g.assemblies)all.push({ids:[o,...a],byControl:[]});
      groups=all;
      lastKey=key;
    }
    function query(input={},onBest=null,rerank=false){
      const q={...defaults,...input}, w=checkedWeights(g,q.weights);
      check(typeof q.held==='boolean'&&['capacity','custom','duration'].includes(q.holdRule),'屏息模式或时长规则无效');
      check(q.holdRule!=='custom'||!q.held||(Number.isSafeInteger(q.holdTarget)&&q.holdTarget>=1&&q.holdTarget<=10000),'请填写 1 至 10000 的整数发数');
      const dual=w.length===6,adsWeight=w[w.length-1];
      check(num(q.limit)&&q.limit>0&&q.limit<=5000,'请填写 0 到 5000 之间的开镜上限');
      check(q.pullLimit==null||num(q.pullLimit)&&q.pullLimit>0,'请填写大于 0 的下拉负担上限，或选择不限');
      check(Number.isInteger(q.top)&&q.top>=1&&q.top<=200,'请填写 1 到 200 之间的显示数量');
      let count=0, variants=0, total=0, blocked=0, fastest=Infinity;
      const stats={total:0,count:0,blocked:0,variants:0,fastest:Infinity,minPull:Infinity,hasAds:false,checkedHold:false,passedHold:false,closest:null};
      const cap=coverLimit(g,q.filters);
      let covers=q.coverMode==='auto'?automatic:coverOptions(g,q.coverMode,q.coverCounts);
      if(g.covers&&cap<g.covers.slots.length)covers=covers.filter(c=>c.counts.reduce((a,b)=>a+b,0)<=cap);
      // Both lists see the same objects. On the gear board we must resolve
      // the held winner (including its dials and covers) before either insert.
      const top=[],normalTop=rerank&&q.held?[]:null;
      function insert(r){
        keep(top,q.top,r,rank);
        if(normalTop)keep(normalTop,rankDepth,r,rankNormal);
      }
      if(records){
        const buckets=new Map(),seen=new Set();
        for(const r of records){
          if(!match(r.ids,q.filters))continue;
          const id=JSON.stringify(r.ids);
          seen.add(id);
          if(r.shake>=.9)continue;
          const info=holdInfo(g,0,null,r);
          if(q.held&&!canHold(info,q)){
            if(pass(r.ms,q))acceptHold(info,q,stats);
            continue;
          }
          fastest=Math.min(fastest,r.ms);
          if(!pass(r.ms,q))continue;
          if(q.held)acceptHold(info,q,stats);
          stats.hasAds=true;
          const row=scoredPair(g,r,w,info,q,true);
          if(row.pullRatio!=null)stats.minPull=Math.min(stats.minPull,row.pullRatio);
          if(!passesPull(row.pullRatio,q))continue;
          variants++;
          if(q.variants)insert(row);
          if(!buckets.has(id)||rank(row,buckets.get(id))<0)buckets.set(id,row);
        }
        if(!q.variants)for(const r of buckets.values())insert(r);
        total=seen.size;
        count=buckets.size;
      }else{
        prepare(q);
        const upper=new WeakMap(),scales=new WeakMap(),holdTables=new Map();
        function holdAt(profile,stability){
          let table=holdTables.get(profile);
          if(!table)holdTables.set(profile,table=new Map());
          if(!table.has(stability))table.set(stability,holdInfo(g,stability,profile.firing));
          return table.get(stability);
        }
        function bound(b,fronts){
          if(!upper.has(fronts))upper.set(fronts,Math.max(...fronts.map(f=>f.fh*w[0]+f.fv*w[1])));
          if(!upper.has(b.stocks))upper.set(b.stocks,Math.max(...b.stocks.map(s=>dual?s.fh*w[3]+s.fv*w[4]:s.fk*w[3])));
          return upper.get(fronts)+upper.get(b.stocks);
        }
        for(const pack of stream(g,groups,plan,q,covers,stats,cache,holdAt)){
          total++;
          let best=-1, speed=Infinity, bf,bs,bb,bc,stable=false;
          for(const cover of (pack.legal?feasible(pack):covers)){
            const control=cover?.control||0;
            const b=pack.byControl[control]??=makeGroup(g,plan,pack.ids,cache,control,pack.context);
            const shake=coverShake(g,b,cover);
            if(shake>=.90)continue;
            stable=true;
            const d=coverADS(g,b,cover),min=d*b.minAds;
            let info;
            if(q.held){
              info=holdAt(b.profile,b.stability+(cover?.stability||0));
              if(!pack.legal&&!canHold(info,q)){
                if(pass(min,q))acceptHold(info,q,stats);
                continue;
              }
            }
            if(min<fastest)fastest=min;
            if(!pass(min,q))continue;
            if(q.held&&!pack.legal)acceptHold(info,q,stats);
            if(pack.legal&&q.pullLimit!=null){
              const timing=pack.get(pack.handling+(cover?.handling||0));
              if(!(q.held?heldCount(timing,b,q,info):qualified(timing,b,q).n))continue;
            }
            const fronts=q.held?heldFronts(b,info,scales):b.fronts;
            const cam=clamp((1-shake)/.85)*w[2];
            if(pack.legal){
              // A low held score can still win the normal rerank. Never drop
              // a hardware group's true held winner on a global cutoff.
              const cutoff=(!onBest&&top.length===q.top)?top[top.length-1].score:-1;
              const threshold=q.variants?cutoff:normalTop?best:Math.max(best,cutoff);
              const extra=cam+clamp((350-min)/100)*adsWeight+1e-10;
              if(bound(b,fronts)+extra<threshold){
                if(!normalTop||!q.variants)continue;
                if(normalTop.length===rankDepth&&bound(b,b.fronts)+extra<normalTop[rankDepth-1].normalScore)continue;
              }
            }
            const ranges=pack.legal&&!q.variants&&b.stocks.length>1?
              stockRanges(b,pack.get(pack.handling+(cover?.handling||0)),q,w):null;
            for(let i=0;i<fronts.length;i++){
              const f=fronts[i];
              const ads=b.ads+f.ads;
              if(!pass(d*(ads+b.minStock),q))continue;
              if(q.pullLimit!=null){
                const ratio=b.profile.pullBase==null?null:b.profile.pullBase*f.v/pullReference;
                if(!pack.legal){
                  stats.hasAds=true;
                  if(ratio!=null)stats.minPull=Math.min(stats.minPull,ratio);
                }
                if(!passesPull(ratio,q))continue;
              }
              const partial=f.fh*w[0]+f.fv*w[1]+cam;
              const normalPartial=normalTop&&q.variants?f.raw.fh*w[0]+f.raw.fv*w[1]+cam:0;
              const end=ranges?ranges[2*i+1]:b.stocks.length;
              for(let j=ranges?ranges[2*i]:0;j<end;j++){
                const s=b.stocks[j];
                const ms=d*(ads+s.ads);
                if(!pass(ms,q))continue;
                if(!pack.legal)variants++;
                const subtotal=dual?partial+s.fh*w[3]+s.fv*w[4]:partial+s.fk*w[3];
                const adsPoints=clamp((350-ms)/100)*adsWeight;
                const value=subtotal+adsPoints;
                if(value>best||(value===best&&ms<speed)){
                  best=value;speed=ms;bf=f;bs=s;bb=b;bc=cover;
                }
                if(q.variants){
                  const tail=top[top.length-1];
                  if(top.length===q.top&&(value<tail.score||(value===tail.score&&ms>=tail.ms))){
                    if(!normalTop)continue;
                    if(normalTop.length===rankDepth){
                      const last=normalTop[rankDepth-1];
                      const other=(dual?normalPartial+s.fh*w[3]+s.fv*w[4]:normalPartial+s.fk*w[3])+adsPoints;
                      if(other<last.normalScore||(other===last.normalScore&&ms>=last.ms))continue;
                    }
                  }
                  insert(materialize(g,b,f,s,w,cover,q));
                }
              }
            }
          }
          if(!stable)blocked++;
          if(best>=0){
            count++;
            if(!q.variants||onBest){
              const row=materialize(g,bb,bf,bs,w,bc,q);
              if(onBest)onBest(row);
              if(!q.variants)insert(row);
            }
          }
        }
        if(g.extraSlots)({count,variants,total,blocked,fastest}=stats);
      }
      if(normalTop)for(const r of top){
        const place=normalTop.indexOf(r)+1;
        r.normalRank=place||'20+';
      }
      return {rows:top,count,variants,total,blocked,fastest,weights:w,coverOptions:covers.length,minPull:stats.minPull,hasAds:stats.hasAds,
        holdBlocked:stats.checkedHold&&!stats.passedHold,closest:stats.closest};
    }
    function ranking(input={}){
      return query(input,null,true);
    }
    // Compare hardware ranks under the named presets, with the
    // current hardware and calibration constraints, independent of top N.
    function compare(input={}){
      check(supportsAxes(g),'没有可比较的方向枪跳数据');
      return Object.entries(presets).filter(([id])=>id!=='pull'||input.pullLimit!==undefined).map(([id,weights])=>{
        const all=[],seen=new Set(),leaders=[];
        const res=query({...input,weights,variants:false,top:2},({ids,score,ms,coverCounts,pullRatio})=>all.push({ids,score,ms,coverCounts,pullRatio}));
        all.sort(rank);
        for(const [i,row] of all.entries()){
          if(seen.has(row.ids[1]))continue;
          seen.add(row.ids[1]);
          leaders.push({rank:i+1,ids:row.ids,ms:row.ms,score:row.score,coverCounts:row.coverCounts});
        }
        return {id,count:res.count,first:res.rows[0],second:res.rows[1],leaders};
      });
    }
    return {query,ranking,compare};
  }
  return {defaults,presets,pullReference,defaultPullLimit,passesPull,supportsAxes,validate,normalize,describe,create,lengthTune,token,manual,pass,coverOptions,totalBuilds,coverLimit};
})();
if(typeof module!=='undefined')module.exports=Lab;
