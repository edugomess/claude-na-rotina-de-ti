/* ---------- contas e acessos (IAM) ---------- */
const KIND={user:'Pessoa',group:'Grupo',sa:'Conta de serviço',sadef:'Conta de serviço padrão',legacy:'Papel legado do projeto',deleted:'Conta excluída',domain:'Domínio inteiro',federated:'Identidade federada',other:'Outro'};
const BASIC=new Set(['owner','editor']);
let curAT='proj',curAP='';
function accModel(){
  const X=D.acc;if(!X)return null;
  const M=X.members.map(([m,k,d,e])=>({m,k,d,ext:!!e,id:m.replace(/^[a-zA-Z]+:/,'')}));
  const fn=id=>(X.fnames||{})[id]||('pasta '+id);
  const scopes=X.scopes||[];
  const org=scopes.find(s=>s.s==='O');
  const fold=Object.fromEntries(scopes.filter(s=>s.s==='F').map(s=>[s.id,s]));
  const proj=Object.fromEntries(scopes.filter(s=>s.s==='P').map(s=>[s.id,s]));
  /* linhas planas: escopo × conta */
  const flat=[];
  if(org)org.a.forEach(([i,r])=>flat.push({sc:'Organização',sid:ORG,p:'',mi:i,roles:r}));
  scopes.filter(s=>s.s==='F').forEach(s=>s.a.forEach(([i,r])=>flat.push({sc:'Pasta',sid:s.id,sn:fn(s.id),p:'',mi:i,roles:r})));
  scopes.filter(s=>s.s==='P').forEach(s=>s.a.forEach(([i,r])=>flat.push({sc:'Projeto',sid:s.id,p:s.id,mi:i,roles:r})));
  const res=X.res||{};
  const byM=M.map(()=>({org:[],fold:[],proj:{},res:0,roles:new Set()}));
  flat.forEach(f=>{const o=byM[f.mi];f.roles.forEach(r=>o.roles.add(r.replace('*','')));if(f.sc==='Organização')o.org.push(...f.roles);else if(f.sc==='Pasta')o.fold.push(f.sn);else (o.proj[f.p]=o.proj[f.p]||[]).push(...f.roles)});
  Object.entries(res).forEach(([p,l])=>l.forEach(([i,r,n])=>{byM[i].res+=n;byM[i].roles.add(r);(byM[i].rproj=byM[i].rproj||new Set()).add(p)}));
  const isBasic=r=>BASIC.has(r.replace('*',''));
  const people=M.map((x,i)=>i).filter(i=>M[i].k==='user');
  const basicPeople=people.filter(i=>flat.some(f=>f.mi===i&&f.roles.some(isBasic)));
  const basicRows=flat.filter(f=>M[f.mi].k==='user'&&f.roles.some(isBasic));
  const sadefEd=flat.filter(f=>M[f.mi].k==='sadef'&&f.roles.some(isBasic));
  const personal=M.map((x,i)=>i).filter(i=>/^(gmail|googlemail|hotmail|outlook|yahoo|icloud)\./.test(M[i].d)||M[i].d==='gtempaccount.com');
  const ext=M.map((x,i)=>i).filter(i=>M[i].ext&&['user','group','domain'].includes(M[i].k));
  const doms=cnt(ext.map(i=>({d:M[i].d})),'d');
  const deleted=M.map((x,i)=>i).filter(i=>M[i].k==='deleted');
  const orgAdmins=org?org.a.filter(([i,r])=>r.some(x=>/organizationAdmin|^owner$|securityAdmin|iam\.(organizationRoleAdmin|securityAdmin)/.test(x))).map(([i])=>i):[];
  return {X,M,fn,org,fold,proj,flat,res,byM,people,basicPeople,basicRows,sadefEd,personal,ext,doms,deleted,orgAdmins,isBasic};
}
const UA={
 org:`${B}/iam-admin/iam?organizationId=${ORG}`,
 folder:id=>`${B}/iam-admin/iam?folder=${id}`,
 proj:p=>`${B}/iam-admin/iam${q(p)}`,
 pub:x=>x.t==='run.Service'?`${B}/run/detail/${x.r}/${x.n}/security${q(x.p)}`:x.t==='cloudfunctions.Function'?`${B}/functions/details/${x.r}/${x.n}${q(x.p)}`:x.t==='storage.Bucket'?`${B}/storage/browser/${x.n};tab=permissions${q(x.p)}`:U.proj(x.p)
};
const rolePills=rs=>rs.map(r=>{const c=r.replace('*','');return `<span class="pill ${c==='owner'?'p-crit':c==='editor'?'p-high':/admin|Admin/.test(c)?'p-med':'p-na'}" title="${esc(r.endsWith('*')?'papel com condição':'')}">${esc(r)}</span>`}).join(' ');
function renderAccess(){
  const el=document.getElementById('acessos');if(!el)return;
  const A=accModel();
  const tk=document.getElementById('akpis'),ti=document.getElementById('ains'),tb=document.getElementById('atabs'),tt=document.getElementById('atab'),src=document.getElementById('asrc');
  if(!A){tk.innerHTML='';ti.innerHTML='<p class="tip">As contas e os acessos aparecem depois da primeira leitura das políticas do IAM.</p>';tb.innerHTML=tt.innerHTML='';src.textContent='';window.__ACC=[];return}
  const {X,M,fn,org,proj,flat,res,byM,people,basicPeople,basicRows,sadefEd,personal,ext,doms,deleted,orgAdmins,isBasic}=A;
  const g=new Date(X.generatedAt);
  src.textContent=`Políticas do IAM lidas em ${g.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}. Contas internas do Google (agentes de serviço, ${fmt(X.agents)} vínculos) não entram nas listas.`;
  const kc=k=>M.filter(x=>x.k===k).length;
  const pub=X.public||[];
  tk.innerHTML=[
   [kc('user'),'pessoas','all',''],[kc('group'),'grupos','all',''],[kc('sa')+kc('sadef'),'contas de serviço','all',''],
   [ext.length,'contas de fora '+(X.domain||'da org'),'all',ext.length?'bad':''],
   [basicPeople.length,'pessoas com Owner ou Editor','basic',basicPeople.length?'bad':''],
   [pub.length,'acessos públicos','pub',pub.length?'bad':''],
   [deleted.length,'contas excluídas ainda com acesso','all',deleted.length?'bad':'']
  ].map(k=>`<a href="#atabs" data-at="${k[2]}" class="${k[3]}"><b>${fmt(k[0])}</b><span>${k[1]}</span></a>`).join('');
  const nm=i=>esc(M[i].id);
  const ins=[];
  if(pub.length){const ps=cnt(pub,'p');ins.push(['crit',`<b>${pub.length} recurso${pub.length===1?'':'s'} aberto${pub.length===1?'':'s'} para qualquer pessoa na internet</b> (allUsers), em ${ps.map(x=>esc(x[0])+' ('+x[1]+')').slice(0,3).join(', ')}${ps.length>3?'…':''}. Confirme quais precisam ser públicos.`])}
  if(personal.length)ins.push(['crit',`<b>${personal.length} ${personal.length===1?'conta pessoal ou temporária':'contas pessoais ou temporárias'} com acesso</b>: ${personal.slice(0,4).map(nm).join(', ')}. Contas fora do controle da empresa não seguem as regras de senha e desligamento.`]);
  if(basicPeople.length)ins.push(['crit',`<b>${basicPeople.length} pessoa${basicPeople.length===1?'':'s'} com Owner ou Editor direto</b> em ${uniq(basicRows.map(f=>f.sc==='Projeto'?f.p:f.sc)).length} escopo${uniq(basicRows.map(f=>f.sc==='Projeto'?f.p:f.sc)).length===1?'':'s'}. O ideal é acesso por grupo e com papéis específicos.`]);
  if(ext.length)ins.push(['med',`<b>${ext.length} contas de fora de ${esc(X.domain||'a organização')}</b>: ${doms.slice(0,6).map(x=>esc(x[0])+' ('+x[1]+')').join(', ')}${doms.length>6?' e outros '+(doms.length-6)+' domínios':''}. Confira se cada parceiro ainda precisa do acesso.`]);
  if(sadefEd.length)ins.push(['med',`<b>Conta de serviço padrão com Owner/Editor em ${uniq(sadefEd.map(f=>f.p||f.sc)).length} projeto${uniq(sadefEd.map(f=>f.p||f.sc)).length===1?'':'s'}</b>: qualquer VM ou função que a use ganha poder total no projeto.`]);
  if(deleted.length)ins.push(['med',`<b>${deleted.length} conta${deleted.length===1?'':'s'} excluída${deleted.length===1?'':'s'}</b> ainda aparece${deleted.length===1?'':'m'} nas políticas. Os vínculos devem ser removidos.`]);
  if(org)ins.push(['',`<b>Organização:</b> ${org.a.length} conta${org.a.length===1?'':'s'} com papel direto${orgAdmins.length?`, ${orgAdmins.length} com poder de administração (${orgAdmins.slice(0,3).map(nm).join(', ')}${orgAdmins.length>3?'…':''})`:''}. Esses acessos valem para todos os projetos.`]);
  ti.innerHTML=`<ul class="tins">${ins.map(i=>`<li class="${i[0]}">${i[1]}</li>`).join('')}</ul>`;
  /* tabelas */
  const CM={h:'Conta',f:r=>`<span class="mono" style="display:inline-block;min-width:min(260px,60vw);word-break:break-all">${esc(M[r.mi].id)}</span>`};
  const CK={h:'Tipo',f:r=>esc(KIND[M[r.mi].k]||M[r.mi].k)};
  const CD={h:'Origem',f:r=>M[r.mi].ext?`<b>${esc(M[r.mi].d)}</b>`:esc(M[r.mi].d||'')};
  const scopeCell=r=>r.sc==='Organização'?a(UA.org,'Organização'):r.sc==='Pasta'?a(UA.folder(r.sid),'Pasta '+r.sn):a(UA.proj(r.p),r.p,'mono');
  const projs=uniq(Object.keys(proj).concat(Object.keys(res))).filter(p=>!p.startsWith('sys-')).sort();
  if(!curAP||!projs.includes(curAP))curAP=projs.slice().sort((x,y)=>((proj[y]||{a:[]}).a.length-(proj[x]||{a:[]}).a.length))[0]||'';
  const inh=p=>{const fs=(X.pfold||{})[p]||[];const out={};if(org)org.a.forEach(([i,r])=>(out[i]=out[i]||[]).push('Org: '+r.join(', ')));fs.forEach(fid=>{const s=A.fold[fid];if(s)s.a.forEach(([i,r])=>(out[i]=out[i]||[]).push(fn(fid)+': '+r.join(', ')))});return out};
  const TB=[
   {id:'proj',l:'Por projeto',n:projs.length,h:()=>{
     const p=curAP,dir=(proj[p]||{a:[]}).a,ih=inh(p),rl=res[p]||[];
     const ids=uniq(dir.map(x=>x[0]).concat(Object.keys(ih).map(Number)).concat(rl.map(x=>x[0])));
     const rows=ids.map(i=>({mi:i,d:(dir.find(x=>x[0]===i)||[0,[]])[1],ih:ih[i]||[],r:rl.filter(x=>x[0]===i)})).sort((x,y)=>(y.d.some(isBasic)-x.d.some(isBasic))||(y.d.length-x.d.length)||M[x.mi].id.localeCompare(M[y.mi].id));
     const sel=`<label class="tip" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><b style="color:var(--ink)">Projeto</b><select id="aproj" class="search" style="width:100%;max-width:min(420px,100%);min-width:0;margin:0">${projs.map(x=>`<option value="${esc(x)}"${x===p?' selected':''}>${esc(x)} (${((proj[x]||{a:[]}).a.length)})</option>`).join('')}</select>${a(UA.proj(p),'Abrir IAM do projeto ↗','btn')}</label>`;
     return sel+searchable('Acessos em '+p,rows.length,table([CM,CK,CD,{h:'Papéis no projeto',f:r=>rolePills(r.d)||'—'},{h:'Herdados (org e pastas)',f:r=>esc(r.ih.join(' · '))||'—'},{h:'Em recursos do projeto',f:r=>r.r.length?esc(r.r.map(x=>x[1]+' ('+x[2]+')').join(', ')):'—'}],rows),'Papéis diretos no projeto, os herdados da organização e das pastas acima dele, e os dados em recursos específicos (datasets, buckets, segredos…). Papéis com * têm condição.')}},
   {id:'all',l:'Todas as contas',n:M.filter(x=>x.k!=='legacy').length,h:()=>{const rows=M.map((x,i)=>({mi:i,o:byM[i]})).filter(r=>M[r.mi].k!=='legacy').sort((x,y)=>(M[y.mi].ext-M[x.mi].ext)||M[x.mi].k.localeCompare(M[y.mi].k)||M[x.mi].id.localeCompare(M[y.mi].id));
     return searchable('Todas as contas',rows.length,table([CM,CK,CD,{h:'Organização',f:r=>r.o.org.length?rolePills(uniq(r.o.org)):'—'},{h:'Pastas',f:r=>esc(uniq(r.o.fold).join(', '))||'—'},{h:'Projetos',f:r=>Object.keys(r.o.proj).length||'—',num:1},{h:'Owner/Editor em',f:r=>esc(Object.entries(r.o.proj).filter(([p,rs])=>rs.some(isBasic)).map(x=>x[0]).join(', '))||'—'},{h:'Recursos',f:r=>r.o.res||'—',num:1}],rows),'Uma linha por conta. “Recursos” conta os acessos dados direto em datasets, buckets, segredos e outros itens.')}},
   {id:'scope',l:'Organização e pastas',n:flat.filter(f=>f.sc!=='Projeto').length,h:()=>{const rows=flat.filter(f=>f.sc!=='Projeto');return searchable('Acessos na organização e nas pastas',rows.length,table([{h:'Onde',f:scopeCell},CM,CK,CD,{h:'Papéis',f:r=>rolePills(r.roles)}],rows),'Acessos dados aqui valem para todos os projetos abaixo.')}},
   {id:'flat',l:'Projeto × conta',n:flat.filter(f=>f.sc==='Projeto').length,h:()=>{const rows=flat.filter(f=>f.sc==='Projeto'&&!f.p.startsWith('sys-')).sort((x,y)=>x.p.localeCompare(y.p)||(y.roles.some(isBasic)-x.roles.some(isBasic)));return searchable('Acessos por projeto',rows.length,table([{h:'Projeto',f:scopeCell},CM,CK,CD,{h:'Papéis',f:r=>rolePills(r.roles)}],rows))}},
   {id:'basic',l:'Owner e Editor',n:flat.filter(f=>f.roles.some(isBasic)&&M[f.mi].k!=='legacy').length,h:()=>{const rows=flat.filter(f=>f.roles.some(isBasic)&&M[f.mi].k!=='legacy').sort((x,y)=>(M[x.mi].k==='user'?0:1)-(M[y.mi].k==='user'?0:1)||(x.p||'').localeCompare(y.p||''));return searchable('Owner e Editor',rows.length,table([{h:'Onde',f:scopeCell},CM,CK,CD,{h:'Papel',f:r=>rolePills(r.roles.filter(isBasic))}],rows),'Papéis básicos dão poder total (Owner) ou quase total (Editor). Pessoas aparecem primeiro.')}},
   {id:'pub',l:'Acessos públicos',n:pub.length,h:()=>searchable('Acessos públicos',pub.length,table([CP,{h:'Recurso',f:r=>a(UA.pub(r),r.n,'mono')},{h:'Tipo',f:r=>esc(r.t)},{h:'Região',f:r=>esc(r.r)},{h:'Papel',f:r=>esc(r.role)},{h:'Para',f:r=>`<span class="pill p-crit">${esc(r.m)}</span>`}],pub),'allUsers é qualquer pessoa na internet; allAuthenticatedUsers é qualquer conta Google.')},
   {id:'res',l:'Acessos em recursos',n:Object.values(res).reduce((s,l)=>s+l.length,0),h:()=>{const rows=Object.entries(res).flatMap(([p,l])=>l.map(x=>({p,mi:x[0],role:x[1],n:x[2],t:x[3],ex:x[4]}))).filter(r=>M[r.mi].k!=='legacy').sort((x,y)=>x.p.localeCompare(y.p));return searchable('Acessos em recursos',rows.length,table([CP,CM,CK,{h:'Papel',f:r=>esc(r.role)},{h:'Recursos',f:r=>r.n,num:1},{h:'Tipos',f:r=>esc(r.t.join(', '))},{h:'Exemplo',f:r=>esc(r.ex),mono:1}],rows),'Papéis dados direto em datasets, buckets, segredos, filas e serviços, fora do IAM do projeto.')}}
  ].filter(t=>t.n>0);
  window.__ACC=TB.filter(t=>t.id!=='proj').map(t=>({html:t.h}));
  if(!TB.find(t=>t.id===curAT))curAT=(TB[0]||{}).id||'';
  tb.innerHTML=TB.map(t=>`<button type="button" role="tab" data-at="${t.id}" aria-selected="${t.id===curAT}">${esc(t.l)}<span>${fmt(t.n)}</span></button>`).join('');
  const cur=TB.find(t=>t.id===curAT);tt.innerHTML=cur?cur.h():'';
}
document.getElementById('atabs').addEventListener('click',e=>{const b=e.target.closest('button[data-at]');if(b){curAT=b.dataset.at;renderAccess()}});
document.getElementById('akpis').addEventListener('click',e=>{const k=e.target.closest('a[data-at]');if(!k)return;e.preventDefault();curAT=k.dataset.at;renderAccess();document.getElementById('atabs').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})});
document.getElementById('atab').addEventListener('change',e=>{if(e.target.id==='aproj'){curAP=e.target.value;renderAccess()}});
async function exportAcc(btn){
  const msg=document.getElementById('accmsg');btn.disabled=true;msg.textContent='Gerando o relatório de acessos…';
  try{const X=await loadXLSX();const wb=X.utils.book_new();const used=new Set();
    X.utils.book_append_sheet(wb,infoSheet(X,'Contas e acessos (IAM)'),sheetName('Sobre',used));
    const kp=[...document.querySelectorAll('#akpis a')].map(a=>[a.querySelector('span').textContent.trim(),Number(a.querySelector('b').textContent.replace(/\D/g,''))]);
    const ins=[...document.querySelectorAll('#ains li')].map(li=>[li.classList.contains('crit')?'Crítico':li.classList.contains('med')?'Atenção':'Informação',li.textContent.trim()]);
    const rs=X.utils.aoa_to_sheet([['Indicador','Valor'],...kp,[],['Situação','Destaque'],...ins,[],['Fonte',document.getElementById('asrc').textContent]]);rs['!cols']=[{wch:34},{wch:120}];
    X.utils.book_append_sheet(wb,rs,sheetName('Resumo de acessos',used));
    const holder=document.createElement('div');holder.hidden=true;document.body.appendChild(holder);
    (window.__ACC||[]).forEach(t=>{holder.innerHTML=t.html();holder.querySelectorAll('.blk').forEach(bk=>{const tb=bk.querySelector('table');if(tb)X.utils.book_append_sheet(wb,sheetFrom(X,tableAOA(tb,false)),sheetName(bk.dataset.title,used))})});
    holder.remove();
    await saveBlob(`${CFG.filePrefix}_Contas_e_acessos_${stamp()}.xlsx`,wbBlob(X,wb),msg);
  }catch(e){console.error(e);msg.textContent='Não foi possível gerar o relatório. Verifique a conexão e tente de novo.'}
  btn.disabled=false;
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-xls-acc]');if(b)exportAcc(b)});

