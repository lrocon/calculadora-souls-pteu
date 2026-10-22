// PT EU — Calculadora de Árvore de Souls
const IMG='';
let SOULS=[], NODE_DEFS=[], FRAMES={};
Promise.all([
  fetch('data/souls.json').then(r=>r.json()),
  fetch('data/nodes.json').then(r=>r.json()),
  fetch('data/frames.json').then(r=>r.json())
]).then(([s,n,f])=>{ SOULS=s; NODE_DEFS=n; FRAMES=f; boot(); })
 .catch(e=>{ document.body.innerHTML='<p style="color:#e8edf3;font-family:sans-serif;padding:20px">Erro ao carregar dados. Rode via servidor (ex.: <code>npx serve</code> ou Vercel), não abrindo o arquivo direto.</p>'; console.error(e); });

function boot(){

// Cap de Fusion Level: +3 no dia 1 de cada mês (tabela até dez/2027).
// Ago/2026 = 204 · Set = 207 · Out = 210 · … · Dez/2027 = 252.
const FUSION_CAP_SCHEDULE={
  '2026-07':201,'2026-08':204,'2026-09':207,'2026-10':210,'2026-11':213,'2026-12':216,
  '2027-01':219,'2027-02':222,'2027-03':225,'2027-04':228,'2027-05':231,'2027-06':234,
  '2027-07':237,'2027-08':240,'2027-09':243,'2027-10':246,'2027-11':249,'2027-12':252
};
function fusionCapKey(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); }
function fusionCapMax(d=new Date()){
  const keys=Object.keys(FUSION_CAP_SCHEDULE).sort();
  const k=fusionCapKey(d);
  if(FUSION_CAP_SCHEDULE[k]!=null) return FUSION_CAP_SCHEDULE[k];
  if(k<keys[0]) return FUSION_CAP_SCHEDULE[keys[0]];
  return FUSION_CAP_SCHEDULE[keys[keys.length-1]];
}
function applyFusionCap(){
  const max=fusionCapMax(), el=document.getElementById('fusionLevel'), lbl=document.getElementById('flMax');
  el.max=max; if(lbl) lbl.textContent='Máx: '+max;
  if(+el.value>max) el.value=max;
}
applyFusionCap();

function frameFor(n){ const r=FRAMES[n.rarity]||{}; return r[n.cat]||Object.values(r)[0]||''; }
const M_BY_RAR={COMMON:18,RARE:26,LEGENDARY:34}, COST={COMMON:1,RARE:2,LEGENDARY:3};
// raridades de soul aceitas por raridade de node
const ALLOW={COMMON:['COMMON','RARE','LEGENDARY'],RARE:['RARE','LEGENDARY'],LEGENDARY:['LEGENDARY']};
const ALLOW_LBL={COMMON:'Todas',RARE:'Raro e Lendário',LEGENDARY:'Lendário'};
function rarFits(soulRar,nodeRar){ return (ALLOW[nodeRar]||[]).includes(soulRar); }
const QTY={COMMON:[1,25,50],RARE:[1,15,30],LEGENDARY:[1,5,10]}, PBASE={COMMON:25,RARE:15,LEGENDARY:5};
const CATGROUP={Offensive:["Attack Power","Attack Rating","Critical","Mana","Stamina","Movement Speed"],Defensive:["Abs","Defense","Block","Evade","Health"],Utility:["Aging Success","Exp","Own Spec Chance","Own Item Type"]};
const CAT_ICON={Offensive:'⚔️',Defensive:'🛡️',Utility:'📜',PVP:'⚡',Wildcard:'✳️'};
const CAT_PT={Offensive:'Ofensivo',Defensive:'Defensivo',Utility:'Utilidade',PVP:'PvP',Wildcard:'Coringa'};
const RAR={COMMON:{n:'Comum',c:'--com',c2:'--com2'},RARE:{n:'Raro',c:'--rare',c2:'--rare2'},LEGENDARY:{n:'Lendário',c:'--leg',c2:'--leg2'}};
const FOCUS=[{key:'Attack Power',label:'Atk Power',color:'--atk'},{key:'Health',label:'HP',color:'--hp'},{key:'Abs',label:'Absorb',color:'--abs'},{key:'Movement Speed',label:'Move',color:'--move'},{key:'Exp',label:'XP',color:'--exp'}];
function cvar(v){return getComputedStyle(document.documentElement).getPropertyValue(v).trim();}
function sid(k){return k.replace(/[^A-Za-z]/g,'_');}
function skey(s){return s.name+'|'+s.rarity;}
function soulStatVal(s,k,lv){const st=s.stats.find(x=>x.stat===k);return st?st['lv'+lv]:null;}
function soulGroup(s){ if(s.pvp)return 'PVP'; for(const g in CATGROUP){ if(s.stats.some(x=>CATGROUP[g].includes(x.stat))) return g; } return 'Utility'; }
function nodeAccepts(cat,s){ return cat==='Wildcard'||cat===soulGroup(s)||(CATGROUP[cat]&&s.stats.some(x=>CATGROUP[cat].includes(x.stat))); }
function Yf(base,level,rar){ const c=Math.max(1,level),u=M_BY_RAR[rar]||18; return base*((u*(c-1)+100)/100)/(1+(c-1)/21); }

const CX=x=>66+x*112, CY=y=>50+y*104;
function buildTree(){ return NODE_DEFS.map(d=>({id:d.id,cat:d.category,rarity:d.rarity,x:CX(d.x),y:CY(d.y),gx:d.x,gy:d.y,soul:null,level:0,rank:1,qty:0})); }
let NODES=buildTree(); let selectedId=null;
// conexões reais da árvore (extraídas do site): tronco/central, barra superior,
// colunas esquerda/direita, barra do meio e 3 verticais inferiores (col 2/3/4).
const CONN=[
  ['t1','t2'],['t2','h1_3'],['h1_3','cv_3'],['cv_3','cv_4'],['cv_4','cv_5'],['cv_5','cv_6'],['cv_6','h2_3'],
  ['h1_0','h1_1'],['h1_1','h1_2'],['h1_2','h1_3'],['h1_3','h1_4'],['h1_4','h1_5'],['h1_5','h1_6'],
  ['h1_0','lv_3'],['lv_3','lv_4'],['lv_4','lv_5'],['lv_5','lv_6'],['lv_6','h2_0'],
  ['h1_6','rv_3'],['rv_3','rv_4'],['rv_4','rv_5'],['rv_5','rv_6'],['rv_6','h2_6'],
  ['h2_0','h2_1'],['h2_1','h2_2'],['h2_4','h2_5'],['h2_5','h2_6'],
  ['h2_0','bv0_8'],['h2_2','bv2_8'],['bv2_8','bv2_9'],['h2_3','bv3_8'],['bv3_8','bv3_9'],['h2_4','bv4_8'],['bv4_8','bv4_9'],['h2_6','bv6_8']
];
function edges(){ const by={}; NODES.forEach(n=>by[n.id]=n); return CONN.map(([a,b])=>[by[a],by[b]]).filter(p=>p[0]&&p[1]); }

function limit(){ return (+document.getElementById('fusionLevel').value||1)+16; }
function nodeCost(n){ return (n.soul&&n.level>0)? n.level*(COST[n.rarity]||1) : 0; }
function used(){ return NODES.reduce((s,n)=>s+nodeCost(n),0); }
function nodeContribs(n){ if(!n.soul||n.level<=0)return []; const s=SOULS.find(x=>skey(x)===n.soul); if(!s)return []; const rk=n.rank||1;
  return s.stats.filter(x=>x.stat!=='N/A'&&x['lv'+rk]).map(x=>({stat:x.stat,val:{n:Yf(x['lv'+rk].n,n.level,n.rarity),pct:x['lv'+rk].pct},pvp:!!s.pvp})); }
function totals(pvp){ const t={}; NODES.forEach(n=>nodeContribs(n).forEach(c=>{ if(!!c.pvp!==!!pvp)return; if(!t[c.stat])t[c.stat]={flat:0,pct:0}; if(c.val.pct)t[c.stat].pct+=c.val.n; else t[c.stat].flat+=c.val.n; })); return t; }

// pesos
function getW(){ const w={}; FOCUS.forEach(f=>w[f.key]=+document.getElementById('w_'+sid(f.key)).value); return w; }
function wSum(){ const w=getW(); return FOCUS.reduce((s,f)=>s+w[f.key],0); }
function renderWeights(){ const box=document.getElementById('weights'); box.innerHTML='';
  FOCUS.forEach(f=>{ const d=document.createElement('div'); d.className='wrow';
    d.innerHTML=`<span><span class="sw" style="background:${cvar(f.color)}"></span>${f.label}</span><input type="range" id="w_${sid(f.key)}" min="0" max="100" value="0"><span id="wv_${sid(f.key)}">0%</span>`; box.appendChild(d);});
  FOCUS.forEach(f=>document.getElementById('w_'+sid(f.key)).addEventListener('input',()=>{clamp(f.key);wlabels();}));
  document.getElementById('w_'+sid('Attack Power')).value=100; wlabels(); }
function clamp(ch){ let sum=wSum(); if(sum<=100)return; let over=sum-100; const o=FOCUS.filter(f=>f.key!==ch);
  let pool=o.reduce((s,f)=>s+ +document.getElementById('w_'+sid(f.key)).value,0);
  o.forEach(f=>{const el=document.getElementById('w_'+sid(f.key));const v=+el.value; el.value=pool>0?Math.max(0,Math.round(v-over*(v/pool))):0;}); }
function wlabels(){ FOCUS.forEach(f=>document.getElementById('wv_'+sid(f.key)).textContent=document.getElementById('w_'+sid(f.key)).value+'%'); }

// inventário
let rarFilterVal='ALL';
function placedSet(){ return new Set(NODES.filter(n=>n.soul).map(n=>n.soul)); }
function renderInv(){ const box=document.getElementById('inv'); box.innerHTML=''; const q=document.getElementById('soulSearch').value.toLowerCase(); const placed=placedSet();
  const sel=selectedId?NODES.find(n=>n.id===selectedId):null;
  const hint=document.getElementById('invHint');
  document.querySelectorAll('#rarFilter button').forEach(b=>b.style.opacity=sel?'.4':'1');
  hint.textContent = sel? `Souls: ${CAT_PT[sel.cat]} · ${ALLOW_LBL[sel.rarity]}` : '';
  const list=SOULS.filter(s=>{ if(s.rarity==='N/A')return false; if(!s.name.toLowerCase().includes(q))return false;
    if(sel) return rarFits(s.rarity,sel.rarity) && nodeAccepts(sel.cat,s);
    return rarFilterVal==='ALL'||s.rarity===rarFilterVal; });
  list.sort((a,b)=>{ const ua=placed.has(skey(a)),ub=placed.has(skey(b)); if(ua!==ub)return ua?1:-1; return a.name.localeCompare(b.name); });
  list.forEach(s=>{ const used=placed.has(skey(s)); const stat=s.stats.filter(x=>x.stat!=='N/A').map(x=>x.stat)[0]||'';
    const d=document.createElement('div'); d.className='inv-item'+(used?' used':''); d.draggable=!used; d.dataset.k=skey(s);
    d.innerHTML=`<img src="${IMG}${s.asset}" onerror="this.style.visibility='hidden'"><span><div class="nm">${s.name}${used?'<span class="tag">na árvore</span>':''}</div><div class="st">${stat}</div></span><span class="rp ${s.rarity}">${RAR[s.rarity].n}</span>`;
    if(!used){ d.addEventListener('click',()=>onSoulClick(skey(s))); d.addEventListener('dragstart',e=>e.dataTransfer.setData('text/plain',skey(s))); }
    box.appendChild(d);}); }
function onSoulClick(key){ if(!selectedId){ flash('Clique num node primeiro (ou arraste a soul até o node).'); return; } placeSoul(selectedId,key); }
function placeSoul(id,key){ const n=NODES.find(x=>x.id===id), s=SOULS.find(x=>skey(x)===key); if(!n||!s)return;
  if(!rarFits(s.rarity,n.rarity)){ flash('Soul '+RAR[s.rarity].n+' não entra em node '+RAR[n.rarity].n+'.'); return; }
  if(!nodeAccepts(n.cat,s)){ flash('Soul incompatível: node '+CAT_PT[n.cat]+'.'); return; }
  if(NODES.some(x=>x.id!==id&&x.soul===key)){ flash('Essa soul já está na árvore (só 1 de cada).'); return; }
  n.soul=key; if(!n.level)n.level=1; if(!n.rank)n.rank=1; n.qty=(QTY[s.rarity]||[1,1,1])[n.rank-1]; selectedId=id; refresh(); }

// árvore
function renderTree(){ const inner=document.getElementById('treeInner'); let mx=0,my=0; NODES.forEach(n=>{mx=Math.max(mx,n.x);my=Math.max(my,n.y);});
  const W=mx+110,H=my+120; let lines='';
  edges().forEach(([a,b])=>{ const act=a.soul&&a.level>0&&b.soul&&b.level>0; lines+=`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="pipe${act?' active':''}"/>`; });
  let html=`<svg class="pipes" width="${W}" height="${H}">${lines}</svg>`;
  NODES.forEach(n=>{ const soul=n.soul?SOULS.find(s=>skey(s)===n.soul):null; const dc=cvar(RAR[n.rarity].c2);
    const dots=soul?[0,1,2].map(i=>`<span class="rd rd${i+1} ${(n.rank||1)>i?'on':''}" data-act="rank" data-id="${n.id}" data-r="${i+1}" style="color:${dc}"></span>`).join(''):'';
    const nsoul=soul?`<img class="nsoul" src="${IMG}${soul.asset}" onerror="this.style.visibility='hidden'">`:'';
    const lvl=soul?`<div class="nlvl">${n.level}</div>
      <button class="nbtn nminus" data-act="dec" data-id="${n.id}">−</button>
      <button class="nbtn nplus" data-act="inc" data-id="${n.id}">+</button>`:'';
    html+=`<div class="tnode" style="left:${n.x}px;top:${n.y}px"><div class="nframe ${n.id===selectedId?'sel':''}" data-act="soul" data-id="${n.id}" style="background-image:url('${frameFor(n)}')">${nsoul}${dots}${lvl}</div></div>`;
  });
  inner.style.width=W+'px'; inner.style.height=H+'px'; inner.innerHTML=html;
  document.getElementById('cfgN').textContent=NODES.filter(n=>n.soul&&n.level>0).length;
}
const treeInner=document.getElementById('treeInner');
treeInner.addEventListener('click',e=>{ const el=e.target.closest('[data-act]'); if(!el)return; const n=NODES.find(x=>x.id===el.dataset.id); if(!n)return; const act=el.dataset.act;
  if(act==='soul'){ selectedId=n.id; refresh(); }
  else if(act==='inc'){ n.level=Math.min(99,(n.level||1)+1); refresh(); }
  else if(act==='dec'){ if((n.level||1)<=1){ clearNode(n); } else n.level--; refresh(); }
  else if(act==='rank'){ const r=+el.dataset.r; const s=SOULS.find(x=>skey(x)===n.soul); n.rank=r; if(s)n.qty=(QTY[s.rarity]||[1,1,1])[r-1]; refresh(); } });
treeInner.addEventListener('dragover',e=>{ if(e.target.closest('.nframe')){e.preventDefault();} });
treeInner.addEventListener('drop',e=>{ const el=e.target.closest('.nframe'); if(!el)return; e.preventDefault(); const key=e.dataTransfer.getData('text/plain'); if(key)placeSoul(el.dataset.id,key); });
function clearNode(n){ n.soul=null;n.level=0;n.rank=1;n.qty=0; }

// info do node (esquerda)
function renderNodeInfo(){ const box=document.getElementById('nodeInfo');
  if(!selectedId){ box.innerHTML='<div class="ni-empty">Clique num node da árvore.</div>'; return; }
  const n=NODES.find(x=>x.id===selectedId); const soul=n.soul?SOULS.find(s=>skey(s)===n.soul):null;
  let h=`<div class="ni-top"><span class="ni-cat">${CAT_ICON[n.cat]} ${CAT_PT[n.cat]}</span><span class="ni-badge">Lvl do Node ${n.level||0}</span></div>`;
  if(!soul){ h+=`<div class="ni-empty" style="padding:6px 2px">Slot vazio — clique numa soul do inventário (ou arraste) para equipar.</div>`; box.innerHTML=h; return; }
  h+=`<div class="ni-eq"><span>Equipado: <b>${soul.name}</b></span><span class="ni-rank">Rank ${n.rank||1}</span></div>`;
  h+=`<div class="ni-ranks">`+[1,2,3].map(r=>{ const parts=soul.stats.filter(x=>x.stat!=='N/A'&&x['lv'+r]).map(x=>`${+Yf(x['lv'+r].n,n.level,n.rarity).toFixed(2)}${x['lv'+r].pct?'%':''} ${x.stat}`);
    return `<div class="rr ${r===(n.rank||1)?'on':''}">Rank ${r} Stats: ${parts.join(' e ')||'-'}</div>`; }).join('')+`</div>`;
  const need=(QTY[soul.rarity]||[1,1,1])[(n.rank||1)-1], have=n.qty||need;
  h+=`<div class="ni-prog"><span>Quantidade de Soul (Progresso)</span><span>${have}/${need}</span></div><div class="pbar"><div style="width:${Math.min(100,100*have/need)}%"></div></div>`;
  h+=`<div class="ni-rm" id="rmSoul">✕ remover soul</div>`;
  box.innerHTML=h;
  document.getElementById('rmSoul').addEventListener('click',()=>{ clearNode(n); refresh(); });
}

// otimizador
function optimize(){ const filled=NODES.filter(n=>n.soul&&n.level>0); if(!filled.length){ flash('Coloque souls nos nodes primeiro.'); return; }
  const w=getW(),budget=limit(),useAll=wSum()<=0; const wof=st=>useAll?1:((FOCUS.find(f=>f.key===st)?w[st]:0)/100);
  const scale={}; SOULS.forEach(s=>s.stats.forEach(x=>{ if(x.stat==='N/A')return; const v=x.lv3||x.lv2||x.lv1; if(v)scale[x.stat]=Math.max(scale[x.stat]||0,v.n); }));
  const gp=n=>{ const s=SOULS.find(x=>skey(x)===n.soul); if(!s)return 0; let g=0; s.stats.forEach(x=>{ if(x.stat==='N/A')return; const v=x['lv'+(n.rank||1)]; if(!v)return; const d=Yf(v.n,n.level+1,n.rarity)-Yf(v.n,n.level,n.rarity); g+=wof(x.stat)*(d/(scale[x.stat]||1)); }); return g/(COST[n.rarity]||1); };
  filled.forEach(n=>{ n.level=1; }); let spent=filled.reduce((s,n)=>s+(COST[n.rarity]||1),0);
  if(spent>budget){ filled.slice().sort((a,b)=>gp(a)-gp(b)).forEach(n=>{ if(spent>budget){spent-=(COST[n.rarity]||1);n.level=0;} }); }
  while(true){ let bm=null,bg=1e-12; filled.forEach(n=>{ if(n.level<1||n.level>=99)return; const c=COST[n.rarity]||1; if(spent+c>budget)return; const g=gp(n); if(g>bg){bg=g;bm=n;} }); if(!bm)break; bm.level++; spent+=COST[bm.rarity]||1; } refresh(); }

// import/export
function conv(v){ if(v==null)return null; v=(''+v).trim(); if(!v||v==='N/A')return null; const pct=v.includes('%'); const n=parseFloat(v.replace(/[^0-9.\-]/g,'')); return isNaN(n)?null:{n,pct}; }
function mergeSoul(soul){ const key=soul.name+'|'+soul.rarity; if(SOULS.some(s=>skey(s)===key))return; const cats=soul.category||[];
  SOULS.push({name:soul.name,asset:soul.asset||'',rarity:soul.rarity,pvp:!!soul.isPvp,drop:soul.dropsFrom||'',price:soul.priceRange||'',stats:cats.map((c,i)=>({stat:c,lv1:conv((soul.lv1Value||[])[i]),lv2:conv((soul.lv2Value||[])[i]),lv3:conv((soul.lv3Value||[])[i])}))}); }
function loadBuild(obj){ const data=obj.data||{}; NODES=buildTree(); const byId={}; NODES.forEach(n=>byId[n.id]=n);
  Object.entries(data).forEach(([id,e])=>{ const n=byId[id]; if(!n||!e)return; if(e.soul){ mergeSoul(e.soul); n.soul=e.soul.name+'|'+e.soul.rarity; } n.level=e.level||0; n.rank=e.rank||1; n.qty=e.quantity||0; });
  if(obj.fusionLevel!=null) document.getElementById('fusionLevel').value=Math.min(fusionCapMax(),Math.max(1,obj.fusionLevel));
  selectedId=null; renderInv(); refresh(); }
function dumpBuild(){ const data={}; NODES.filter(n=>n.soul&&n.level>0).forEach(n=>{ const s=SOULS.find(x=>skey(x)===n.soul); if(!s)return; const fmt=lv=>s.stats.map(x=>{const v=x['lv'+lv];return v?(v.n+(v.pct?'%':'')):'';});
    data[n.id]={level:n.level,rank:n.rank||1,quantity:n.qty||0,soul:{name:s.name,asset:s.asset,category:s.stats.map(x=>x.stat),rarity:s.rarity,priceRange:s.price||'N/A',dropsFrom:s.drop||'N/A',lv1Value:fmt(1),lv2Value:fmt(2),lv3Value:fmt(3)}}; });
  return {version:'v2',data,fusionLevel:+document.getElementById('fusionLevel').value||198,timestamp:new Date().toISOString()}; }
function exportBuild(){ const b=new Blob([JSON.stringify(dumpBuild(),null,2)],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download='soul_build_'+new Date().toISOString().slice(0,10)+'.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000); }

// totais + pontos
let statTab='GERAIS';
function renderTotals(){ const t=totals(statTab==='PVP'); const box=document.getElementById('totals'); box.innerHTML='';
  const order=['Attack Power','Attack Rating','Critical','Defense','Abs','Block','Evade','Health','Mana','Stamina','Movement Speed','Exp','Aging Success','Own Spec Chance','Own Item Type'];
  const keys=order.filter(k=>t[k]); Object.keys(t).forEach(k=>{if(!keys.includes(k))keys.push(k);});
  if(!keys.length) box.innerHTML='<div class="muted small" style="padding:10px 0">Nenhum soul ativo.</div>';
  const LBL={'Defense':'Defense Rate','Abs':'Absorption','Movement Speed':'Speed','Health':'HP Bonus','Exp':'Exp'};
  keys.forEach(k=>{ const v=t[k]; const disp=((v.flat?('+'+(+v.flat.toFixed(2))):'')+(v.flat&&v.pct?' ':'')+(v.pct?('+'+(+v.pct.toFixed(2))+'%'):''))||'0';
    const d=document.createElement('div'); d.className='stat'; d.innerHTML=`<span>${LBL[k]||k}:</span><b>${disp}</b>`; box.appendChild(d); });
  const lim=limit(),u=used(); document.getElementById('flOut').textContent=document.getElementById('fusionLevel').value;
  document.getElementById('ptLimit').textContent=lim; document.getElementById('ptUsed').textContent=u; document.getElementById('ptFree').textContent=Math.max(0,lim-u); }
function flash(msg){ const b=document.getElementById('nodeInfo'); const o=b.innerHTML; b.innerHTML=`<div class="ni-empty" style="color:var(--accent)">${msg}</div>`; setTimeout(()=>renderNodeInfo(),1600); }
function refresh(){ renderTree(); renderTotals(); renderNodeInfo(); renderInv(); }

// eventos
document.getElementById('optBtn').addEventListener('click',optimize);
document.getElementById('resetBtn').addEventListener('click',()=>{NODES=buildTree();selectedId=null;refresh();});
document.getElementById('fusionLevel').addEventListener('input',renderTotals);
document.getElementById('soulSearch').addEventListener('input',renderInv);
document.getElementById('clrOwned').addEventListener('click',()=>{ document.getElementById('soulSearch').value=''; rarFilterVal='ALL'; document.querySelectorAll('#rarFilter button').forEach(x=>x.classList.toggle('on',x.dataset.r==='ALL')); renderInv(); });
document.querySelectorAll('#rarFilter button').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('#rarFilter button').forEach(x=>x.classList.remove('on'));b.classList.add('on');rarFilterVal=b.dataset.r;selectedId=null;refresh();}));
document.getElementById('treeWrap').addEventListener('click',e=>{ if(!e.target.closest('.tnode')){ selectedId=null; refresh(); } });
document.querySelectorAll('#statTabs button').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('#statTabs button').forEach(x=>x.classList.remove('on'));b.classList.add('on');statTab=b.dataset.t;renderTotals();}));
document.getElementById('importBtn').addEventListener('click',()=>document.getElementById('importFile').click());
document.getElementById('importFile').addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{loadBuild(JSON.parse(r.result));}catch(err){flash('JSON inválido');}};r.readAsText(f);e.target.value='';});
document.getElementById('exportBtn').addEventListener('click',exportBuild);
document.querySelectorAll('#saves button').forEach(b=>b.addEventListener('click',e=>{ const slot='ptEuSoul'+b.dataset.slot;
  if(e.shiftKey){ localStorage.setItem(slot,JSON.stringify(dumpBuild())); b.textContent='✓'; setTimeout(()=>b.textContent=b.dataset.slot,800); }
  else { const j=localStorage.getItem(slot); if(!j){flash('Slot '+b.dataset.slot+' vazio.');return;} loadBuild(JSON.parse(j)); } }));

// ================= Página 2: Gerador de Build =================
function edgesForNodes(nodesArr){ const by={}; nodesArr.forEach(n=>by[n.id]=n); return CONN.map(([a,b])=>[by[a],by[b]]).filter(p=>p[0]&&p[1]); }
function totalsForNodes(nodesArr,pvp){ const t={}; nodesArr.forEach(n=>nodeContribs(n).forEach(c=>{ if(!!c.pvp!==!!pvp)return; if(!t[c.stat])t[c.stat]={flat:0,pct:0}; if(c.val.pct)t[c.stat].pct+=c.val.n; else t[c.stat].flat+=c.val.n; })); return t; }
function limitB(){ return (+document.getElementById('fusionLevelB').value||1)+16; }
function usedB(nodesArr){ return nodesArr.reduce((s,n)=>s+nodeCost(n),0); }

// pesos (foco) da página 2
function getWB(){ const w={}; FOCUS.forEach(f=>w[f.key]=+document.getElementById('wB_'+sid(f.key)).value); return w; }
function wSumB(){ const w=getWB(); return FOCUS.reduce((s,f)=>s+w[f.key],0); }
function renderWeightsB(){ const box=document.getElementById('weightsB'); box.innerHTML='';
  FOCUS.forEach(f=>{ const d=document.createElement('div'); d.className='wrow';
    d.innerHTML=`<span><span class="sw" style="background:${cvar(f.color)}"></span>${f.label}</span><input type="range" id="wB_${sid(f.key)}" min="0" max="100" value="0"><span id="wvB_${sid(f.key)}">0%</span>`; box.appendChild(d);});
  FOCUS.forEach(f=>document.getElementById('wB_'+sid(f.key)).addEventListener('input',()=>{clampB(f.key);wlabelsB();}));
  document.getElementById('wB_'+sid('Attack Power')).value=100; wlabelsB(); }
function clampB(ch){ let sum=wSumB(); if(sum<=100)return; let over=sum-100; const o=FOCUS.filter(f=>f.key!==ch);
  let pool=o.reduce((s,f)=>s+ +document.getElementById('wB_'+sid(f.key)).value,0);
  o.forEach(f=>{const el=document.getElementById('wB_'+sid(f.key));const v=+el.value; el.value=pool>0?Math.max(0,Math.round(v-over*(v/pool))):0;}); }
function wlabelsB(){ FOCUS.forEach(f=>document.getElementById('wvB_'+sid(f.key)).textContent=document.getElementById('wB_'+sid(f.key)).value+'%'); }

// inventário "eu possuo" (persistido no localStorage)
function loadOwned(){ try{ return JSON.parse(localStorage.getItem('ptEuOwnedSouls')||'{}'); }catch(e){ return {}; } }
function saveOwned(){ localStorage.setItem('ptEuOwnedSouls',JSON.stringify(OWNED)); }
let OWNED=loadOwned(); let rarFilterValB='ALL';
// tipo de build: PVE só usa souls normais, PVP só usa souls de PVP
function loadBuildMode(){ const v=localStorage.getItem('ptEuBuildMode'); return v==='PVP'?'PVP':'PVE'; }
function saveBuildMode(){ localStorage.setItem('ptEuBuildMode',buildMode); }
let buildMode=loadBuildMode();
function renderOwnedList(){ const box=document.getElementById('invB'); box.innerHTML=''; const q=document.getElementById('soulSearchB').value.toLowerCase();
  const list=SOULS.filter(s=>{ if(s.rarity==='N/A')return false; if(!s.name.toLowerCase().includes(q))return false; return rarFilterValB==='ALL'||s.rarity===rarFilterValB; });
  list.sort((a,b)=>a.name.localeCompare(b.name));
  list.forEach(s=>{ const key=skey(s); const rank=OWNED[key]||0; const stat=s.stats.filter(x=>x.stat!=='N/A').map(x=>x.stat)[0]||'';
    const mismatch=(buildMode==='PVP')!==!!s.pvp;
    const d=document.createElement('div'); d.className='own-row'+(mismatch?' own-dim':''); d.dataset.k=key;
    d.innerHTML=`<img src="${IMG}${s.asset}" onerror="this.style.visibility='hidden'">
      <span class="own-info"><div class="nm">${s.name} <span class="rp ${s.rarity}">${RAR[s.rarity].n}</span>${s.pvp?'<span class="tag">PVP</span>':''}</div><div class="st">${stat}</div></span>
      <div class="own-ranks">${[0,1,2,3].map(r=>`<button class="rkbtn ${rank===r?'on':''}" data-r="${r}">${r===0?'Lvl 0':'Lvl '+r}</button>`).join('')}</div>`;
    d.querySelectorAll('.rkbtn').forEach(b=>b.addEventListener('click',()=>{ const r=+b.dataset.r; if(r===0){ delete OWNED[key]; } else { OWNED[key]=r; } saveOwned(); renderOwnedList(); }));
    box.appendChild(d); }); }

// árvore gerada (somente leitura)
let NODES2=buildTree();
function renderTreeB(){ const inner=document.getElementById('treeInnerB'); let mx=0,my=0; NODES2.forEach(n=>{mx=Math.max(mx,n.x);my=Math.max(my,n.y);});
  const W=mx+110,H=my+120; let lines='';
  edgesForNodes(NODES2).forEach(([a,b])=>{ const act=a.soul&&a.level>0&&b.soul&&b.level>0; lines+=`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="pipe${act?' active':''}"/>`; });
  let html=`<svg class="pipes" width="${W}" height="${H}">${lines}</svg>`;
  NODES2.forEach(n=>{ const soul=n.soul?SOULS.find(s=>skey(s)===n.soul):null; const dc=cvar(RAR[n.rarity].c2);
    const dots=soul?[0,1,2].map(i=>`<span class="rd rd${i+1} ${(n.rank||1)>i?'on':''}" style="color:${dc}"></span>`).join(''):'';
    const nsoul=soul?`<img class="nsoul" src="${IMG}${soul.asset}" onerror="this.style.visibility='hidden'">`:'';
    const lvl=soul?`<div class="nlvl">${n.level}</div>`:'';
    html+=`<div class="tnode" style="left:${n.x}px;top:${n.y}px"><div class="nframe" style="background-image:url('${frameFor(n)}')">${nsoul}${dots}${lvl}</div></div>`; });
  inner.style.width=W+'px'; inner.style.height=H+'px'; inner.innerHTML=html; }

let statTabB='GERAIS';
function renderTotalsB(){ const t=totalsForNodes(NODES2,statTabB==='PVP'); const box=document.getElementById('totalsB'); box.innerHTML='';
  const order=['Attack Power','Attack Rating','Critical','Defense','Abs','Block','Evade','Health','Mana','Stamina','Movement Speed','Exp','Aging Success','Own Spec Chance','Own Item Type'];
  const keys=order.filter(k=>t[k]); Object.keys(t).forEach(k=>{if(!keys.includes(k))keys.push(k);});
  if(!keys.length) box.innerHTML='<div class="muted small" style="padding:10px 0">Nenhuma soul na build ainda.</div>';
  const LBL={'Defense':'Defense Rate','Abs':'Absorption','Movement Speed':'Speed','Health':'HP Bonus','Exp':'Exp'};
  keys.forEach(k=>{ const v=t[k]; const disp=((v.flat?('+'+(+v.flat.toFixed(2))):'')+(v.flat&&v.pct?' ':'')+(v.pct?('+'+(+v.pct.toFixed(2))+'%'):''))||'0';
    const d=document.createElement('div'); d.className='stat'; d.innerHTML=`<span>${LBL[k]||k}:</span><b>${disp}</b>`; box.appendChild(d); });
  const lim=limitB(),u=usedB(NODES2); document.getElementById('flOutB').textContent=document.getElementById('fusionLevelB').value;
  document.getElementById('ptLimitB').textContent=lim; document.getElementById('ptUsedB').textContent=u; document.getElementById('ptFreeB').textContent=Math.max(0,lim-u); }
function flashB(msg){ const b=document.getElementById('msgB'); b.style.color='var(--accent)'; b.textContent=msg; setTimeout(()=>{b.textContent='';},2200); }
function refreshB(){ renderTreeB(); renderTotalsB(); }

function soulScore(s,rank,w,useAll,scale){ let g=0; s.stats.forEach(x=>{ if(x.stat==='N/A')return; const v=x['lv'+rank]; if(!v)return;
  const wt=useAll?1:((FOCUS.find(f=>f.key===x.stat)?w[x.stat]:0)/100); g+=wt*(v.n/(scale[x.stat]||1)); }); return g; }

function generateBuild(){
  const owned=Object.keys(OWNED).map(key=>({soul:SOULS.find(s=>skey(s)===key),rank:OWNED[key]}))
    .filter(o=>o.soul && !!o.soul.pvp===(buildMode==='PVP'));
  if(!owned.length){ flashB('Marque ao menos uma soul de '+(buildMode==='PVP'?'PVP':'PVE')+' que você possui.'); return; }
  NODES2=buildTree();
  const byId={}; NODES2.forEach(n=>byId[n.id]=n);
  const adj={}; NODES2.forEach(n=>adj[n.id]=[]);
  CONN.forEach(([a,b])=>{ if(adj[a]&&adj[b]){ adj[a].push(b); adj[b].push(a); } });
  const w=getWB(), useAll=wSumB()<=0;
  const scale={}; SOULS.forEach(s=>s.stats.forEach(x=>{ if(x.stat==='N/A')return; const v=x.lv3||x.lv2||x.lv1; if(v)scale[x.stat]=Math.max(scale[x.stat]||0,v.n); }));
  const remaining=owned.slice();

  // a árvore é uma tree pura (sem ciclos): calcula pai/ordem BFS a partir da raiz t1
  const parent={}, bfsOrder=['t1']; { const visited=new Set(['t1']), queue=['t1'];
    while(queue.length){ const cur=queue.shift();
      (adj[cur]||[]).forEach(nb=>{ if(!visited.has(nb)){ visited.add(nb); parent[nb]=cur; bfsOrder.push(nb); queue.push(nb); } }); } }
  const childrenOf={}; Object.keys(parent).forEach(id=>{ (childrenOf[parent[id]]=childrenOf[parent[id]]||[]).push(id); });

  const RPREC={COMMON:0,RARE:1,LEGENDARY:2}; // quão "preciosa"/escassa é a raridade (Lendária só serve em node Lendário)
  function candidatesFor(n){ const list=[];
    remaining.forEach((o,i)=>{ if(!rarFits(o.soul.rarity,n.rarity))return; if(!nodeAccepts(n.cat,o.soul))return;
      list.push({i,score:soulScore(o.soul,o.rank,w,useAll,scale),rarity:o.soul.rarity}); });
    return list; }

  // não vale a pena abrir um ramo (gastando pontos em nodes de passagem) se nada ali dentro
  // realmente contribui pro foco escolhido — verifica isso das pontas pra raiz antes de preencher
  function nodeHasOwnValue(n){ return remaining.some(o=>rarFits(o.soul.rarity,n.rarity) && nodeAccepts(n.cat,o.soul) && soulScore(o.soul,o.rank,w,useAll,scale)>0); }
  const hasValueBelow={};
  bfsOrder.slice().reverse().forEach(id=>{ const n=byId[id];
    hasValueBelow[id]= nodeHasOwnValue(n) || (childrenOf[id]||[]).some(c=>hasValueBelow[c]); });

  // expansão gulosa por frente de propagação: a cada passo, entre TODOS os nodes já alcançáveis
  // (pai preenchido), preenche o par (node, soul) de MAIOR valor pro foco disponível no momento —
  // isso espalha as várias souls boas que o usuário possui pelos vários nodes que aceitam elas,
  // em vez de reservar nodes de passagem só pra "guardar" souls pra uma única ponta da árvore.
  // Só recorre a um preenchimento de sacrifício (pior soul disponível) quando não há mais nenhuma
  // soul de valor>0 entre os alcançáveis, mas ainda vale abrir caminho pra algo bom mais à frente.
  let eligible=['t1'];
  while(eligible.length){
    let best=null;
    eligible.forEach(id=>{ const n=byId[id];
      candidatesFor(n).forEach(c=>{ if(c.score>0 && (!best || c.score>best.score || (c.score===best.score && M_BY_RAR[n.rarity]>M_BY_RAR[byId[best.id].rarity]))) best={id,candIdx:c.i,score:c.score}; }); });
    if(!best){
      let bridge=null;
      eligible.forEach(id=>{ if(!hasValueBelow[id])return; const n=byId[id]; const cands=candidatesFor(n); if(!cands.length)return;
        cands.sort((a,b)=>(a.score-b.score)||(RPREC[a.rarity]-RPREC[b.rarity]));
        if(!bridge || cands[0].score<bridge.score) bridge={id,candIdx:cands[0].i,score:cands[0].score}; });
      best=bridge;
    }
    if(!best)break;
    const n=byId[best.id], o=remaining.splice(best.candIdx,1)[0];
    n.soul=skey(o.soul); n.level=1; n.rank=o.rank; n.qty=(QTY[o.soul.rarity]||[1,1,1])[o.rank-1];
    eligible=eligible.filter(id=>id!==best.id);
    (childrenOf[best.id]||[]).forEach(c=>eligible.push(c));
  }

  const filled=NODES2.filter(n=>n.soul&&n.level>0);
  if(!filled.length){ flashB('Não foi possível conectar a árvore até a raiz (t1) com as souls possuídas.'); refreshB(); return; }
  { const budget=limitB();
    const gp=n=>{ const s=SOULS.find(x=>skey(x)===n.soul); if(!s)return 0; let g=0; s.stats.forEach(x=>{ if(x.stat==='N/A')return; const v=x['lv'+(n.rank||1)]; if(!v)return; const d=Yf(v.n,n.level+1,n.rarity)-Yf(v.n,n.level,n.rarity); const wt=useAll?1:((FOCUS.find(f=>f.key===x.stat)?w[x.stat]:0)/100); g+=wt*(d/(scale[x.stat]||1)); }); return g/(COST[n.rarity]||1); };
    let spent=filled.reduce((s,n)=>s+(COST[n.rarity]||1),0);
    if(spent>budget){ filled.slice().sort((a,b)=>gp(a)-gp(b)).forEach(n=>{ if(spent>budget){spent-=(COST[n.rarity]||1);n.level=0;} }); }
    while(true){ let bm=null,bg=1e-12; filled.forEach(n=>{ if(n.level<1||n.level>=99)return; const c=COST[n.rarity]||1; if(spent+c>budget)return; const g=gp(n); if(g>bg){bg=g;bm=n;} }); if(!bm)break; bm.level++; spent+=COST[bm.rarity]||1; } }
  refreshB();
}

// eventos página 2
document.querySelectorAll('.navbtn').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('.navbtn').forEach(x=>x.classList.remove('on')); b.classList.add('on');
  document.getElementById('page-tree').style.display=b.dataset.page==='tree'?'grid':'none';
  document.getElementById('page-builder').style.display=b.dataset.page==='builder'?'grid':'none'; }));
document.getElementById('soulSearchB').addEventListener('input',renderOwnedList);
document.getElementById('clrOwnedB').addEventListener('click',()=>{ OWNED={}; saveOwned(); document.getElementById('soulSearchB').value=''; rarFilterValB='ALL'; document.querySelectorAll('#rarFilterB button').forEach(x=>x.classList.toggle('on',x.dataset.r==='ALL')); renderOwnedList(); });
document.querySelectorAll('#rarFilterB button').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('#rarFilterB button').forEach(x=>x.classList.remove('on'));b.classList.add('on');rarFilterValB=b.dataset.r;renderOwnedList();}));
document.querySelectorAll('#statTabsB button').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('#statTabsB button').forEach(x=>x.classList.remove('on'));b.classList.add('on');statTabB=b.dataset.t;renderTotalsB();}));
document.getElementById('fusionLevelB').addEventListener('input',renderTotalsB);
document.getElementById('genBtn').addEventListener('click',generateBuild);
document.querySelectorAll('#modeSel button').forEach(b=>{ b.classList.toggle('on',b.dataset.m===buildMode);
  b.addEventListener('click',()=>{ document.querySelectorAll('#modeSel button').forEach(x=>x.classList.remove('on')); b.classList.add('on'); buildMode=b.dataset.m; saveBuildMode(); renderOwnedList(); }); });

renderWeights(); renderInv(); refresh();
renderWeightsB(); renderOwnedList(); refreshB();

}
