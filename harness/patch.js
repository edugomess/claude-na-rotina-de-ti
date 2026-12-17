/* ---------- patches e vulnerabilidades ---------- */
const PST={eol:['Sem suporte','p-crit'],ext:['Só suporte estendido','p-high'],soon:['Vence em até 6 meses','p-med'],ok:['Em suporte','p-ok'],unk:['Não identificado','p-na'],dec:['Runtime desativado','p-crit'],dep:['Runtime descontinuado','p-high']};
const pst=s=>`<span class="pill ${(PST[s]||PST.unk)[1]}">${(PST[s]||PST.unk)[0]}</span>`;
const dBR=s=>s?s.split('-').reverse().join('/'):'';
const dbv=v=>/^MYSQL_/.test(v)?'MySQL '+v.slice(6).replace('_','.'):/^POSTGRES_/.test(v)?'PostgreSQL '+v.slice(9):/^SQLSERVER_/.test(v)?'SQL Server '+v.slice(10).replace(/_/g,' ').toLowerCase():v;
const UP={
 vm:v=>`${B}/compute/instancesDetail/zones/${v.z}/instances/${v.n}${q(v.p)}`,
 sql:s=>`${B}/sql/instances/${s.n}/overview${q(s.p)}`,
 fn:f=>`${B}/functions/details/${f.r}/${f.n}${q(f.p)}`,
 dpr:d=>`${B}/dataproc/clusters/${d.n}/monitoring?region=${d.r}&project=${encodeURIComponent(d.p)}`,
 gae:g=>`${B}/appengine/versions${q(g.p)}`,
 cve:c=>`https://nvd.nist.gov/vuln/detail/${c}`,
 vmm:'https://cloud.google.com/compute/docs/manage-os#enable-full-vmm'
};
let curPT='todo';
/* ---------- ficha de cada VM (sistema, hardware, discos, rede, segurança) ---------- */
function vmIndex(){const P=D&&D.patch;if(!P)return {};if(!P.__by){const m={};P.vms.forEach(v=>m[v.p+'/'+v.n]=v);Object.defineProperty(P,'__by',{value:m,enumerable:false})}return P.__by}
const vmOf=r=>vmIndex()[r.p+'/'+r.n];
const gbT=x=>x==null||x===''?'—':(x>=1024?(x/1024).toFixed(1).replace('.',',')+' TB':fmt(x)+' GB');
const memT=x=>x==null||x===''?'—':String(x).replace('.',',')+' GB';
const yn=(x,good)=>x?(good?'Sim':'<b>Sim</b>'):'Não';
const DKT={standard:'HDD padrão',balanced:'SSD balanceado',ssd:'SSD',extreme:'SSD extremo','hyperdisk-balanced':'Hyperdisk balanceado','hyperdisk-throughput':'Hyperdisk throughput','hyperdisk-extreme':'Hyperdisk extremo'};
const dkT=t=>DKT[t]||t||'—';
const fichaBtn=r=>vmOf(r)?` <button type="button" class="btn vmb" data-vm="${esc(r.p+'/'+r.n)}" title="Ver a ficha completa de ${esc(r.n)}">Ficha</button>`:'';
function vmFicha(v){
  const d=v.d||{},row=(k,x)=>x==null||x===''?'':`<div><dt>${k}</dt><dd>${x}</dd></div>`,grp=(t,h)=>h.trim()?`<section><h4>${t}</h4><dl>${h}</dl></section>`:'';
  const dks=(d.dk||[]).map(k=>`<tr><td class="mono">${esc(k[0])}</td><td class="num">${gbT(k[1])}</td><td>${esc(dkT(k[2]))}</td><td>${k[3]?'Sim':''}</td></tr>`).join('');
  return `<header><div><p class="feat-eye">Ficha da VM</p><h3 class="mono">${esc(v.n)}</h3><p class="tip">${esc(v.p)} · ${esc(v.z)} · ${esc(v.s)}</p></div><div class="ract">${a(UP.vm(v),'Abrir no Console ↗','btn primary')}<button type="button" class="btn" data-vmclose>Fechar</button></div></header>
  <div class="vmg">
  ${grp('Sistema operacional',row('Sistema',esc(v.longName||v.os))+row('Versão',esc(d.osv))+row('Arquitetura',esc(d.arch))+row('Kernel',v.kernel?`<span class="mono">${esc(v.kernel)}</span>`:'')+row('Situação do suporte',pst(v.st))+row('Fim do suporte',v.std?esc(dBR(v.std))+(v.ext?` <small>(estendido até ${esc(dBR(v.ext))})</small>`:''):'')+row('Imagem de origem',v.img?`<span class="mono">${esc(v.img)}</span>${v.imgDate?' <small>('+esc(dBR(v.imgDate))+')</small>':''}`:'')+row('Licença',v.lic?`<span class="mono">${esc(v.lic)}</span>`:'')+row('Observação',esc(v.note)))}
  ${grp('Hardware',row('Tipo de máquina',`<span class="mono">${esc(d.mt)}</span>`)+row('vCPUs',d.cpu==null?'—':fmt(d.cpu))+row('Memória',memT(d.mem))+row('Plataforma de CPU',esc(d.plat))+row('Provisionamento',d.prov==='SPOT'?'<b>Spot</b> (pode ser desligada pelo Google)':esc(d.prov==='STANDARD'?'Padrão':d.prov))+row('Disco total',gbT(d.dgb)))}
  ${grp('Rede',row('VPC',`<span class="mono">${esc(d.net)}</span>`)+row('Sub-rede',`<span class="mono">${esc(d.sub)}</span>`)+row('IP interno',`<span class="mono">${esc(d.ip)}</span>`)+row('IP público',d.pub?`<b class="mono">${esc(d.pub)}</b>`:'Não')+row('Encaminha IP (roteador)',yn(d.fwd))+row('Hostname',d.host?`<span class="mono">${esc(d.host)}</span>`:''))}
  ${grp('Segurança e gestão',row('Conta de serviço',`<span class="mono">${esc(d.sa||'nenhuma')}</span>`)+row('Acesso total às APIs',yn(d.full))+row('Secure Boot',d.sb?'Sim':'<b>Não</b>')+row('vTPM',d.vtpm?'Sim':'Não')+row('Proteção contra exclusão',d.dp?'Sim':'Não')+row('Ops Agent (monitoramento)',d.ops?'Sim':'Não')+row('Agente do OS Config',v.agent?'Sim':'Não')+row('Relatório de CVEs (VM Manager)',v.vmm&&v.cv?`<b>${fmt(v.cv.t)}</b> (${v.cv.c} críticas, ${fmt(v.cv.h)} altas)`:'Não disponível'))}
  ${grp('Ciclo de vida',row('Criada em',esc(dBR(d.cr)))+row('Último início',esc(dBR(d.ls)))+row('Rótulos',d.lab?`<span class="mono">${esc(d.lab.replace(/;/g,' · '))}</span>`:'nenhum')+row('Descrição',esc(d.desc)))}
  </div>
  ${dks?`<h4 style="margin:14px 0 6px">Discos</h4><div class="tablewrap"><table><thead><tr><th>Disco</th><th class="num">Tamanho</th><th>Tipo</th><th>Boot</th></tr></thead><tbody>${dks}</tbody></table></div>`:''}
  ${(v.pk||[]).length?`<h4 style="margin:14px 0 6px">Pacotes com mais vulnerabilidades</h4><p class="tip mono">${v.pk.slice(0,10).map(k=>esc(k[0])+' ('+k[1]+')').join(', ')}</p>`:''}`;
}
function openVm(key){
  const v=vmIndex()[key];if(!v)return;
  let dl=document.getElementById('vmdlg');
  if(!dl){dl=document.createElement('dialog');dl.id='vmdlg';dl.setAttribute('aria-label','Ficha da VM');document.body.appendChild(dl);dl.addEventListener('click',e=>{if(e.target===dl||e.target.closest('[data-vmclose]'))dl.close()})}
  dl.innerHTML=`<div class="vmbox">${vmFicha(v)}</div>`;
  if(dl.showModal)dl.showModal();else dl.setAttribute('open','');
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-vm]');if(!b)return;e.preventDefault();openVm(b.dataset.vm)});
function vmDetRows(){const P=D.patch;return P?P.vms:[]}
const VMDET_COLS=()=>[{h:'Projeto',f:r=>pl(r.p)},{h:'VM',f:r=>a(UP.vm(r),r.n,'mono')+fichaBtn(r)},{h:'Estado',f:r=>esc(r.s)},{h:'Sistema',f:r=>esc(r.longName||r.os)},{h:'Versão',f:r=>esc((r.d||{}).osv)},{h:'Suporte',f:r=>pst(r.st)},{h:'Tipo de máquina',f:r=>esc((r.d||{}).mt),mono:1},{h:'vCPU',f:r=>(r.d||{}).cpu==null?'—':fmt(r.d.cpu),num:1},{h:'Memória (GB)',f:r=>(r.d||{}).mem==null?'—':fmt((r.d||{}).mem),num:1},{h:'Qtd. discos',f:r=>fmt(((r.d||{}).dk||[]).length),num:1},{h:'Disco total (GB)',f:r=>(r.d||{}).dgb?fmt(r.d.dgb):'sem disco',num:1},{h:'Tipos de disco',f:r=>esc(uniq(((r.d||{}).dk||[]).map(k=>dkT(k[2]))).join(', '))},{h:'IP interno',f:r=>esc((r.d||{}).ip),mono:1},{h:'IP público',f:r=>(r.d||{}).pub?`<b>${esc(r.d.pub)}</b>`:'—',mono:1},{h:'VPC / sub-rede',f:r=>esc(((r.d||{}).net||'')+' / '+((r.d||{}).sub||'')),mono:1},{h:'Zona',f:r=>esc(r.z)},{h:'Conta de serviço',f:r=>esc((r.d||{}).sa),mono:1},{h:'Acesso total às APIs',f:r=>yn((r.d||{}).full)},{h:'Secure Boot',f:r=>(r.d||{}).sb?'Sim':'Não'},{h:'Proteção contra exclusão',f:r=>(r.d||{}).dp?'Sim':'Não'},{h:'Ops Agent',f:r=>(r.d||{}).ops?'Sim':'Não'},{h:'Spot',f:r=>(r.d||{}).prov==='SPOT'?'Sim':'Não'},{h:'Criada',f:r=>esc(dBR((r.d||{}).cr))},{h:'Último início',f:r=>esc(dBR((r.d||{}).ls))},{h:'Rótulos',f:r=>esc(((r.d||{}).lab||'').replace(/;/g,' · ')),mono:1}];
function patchModel(){
  const P=D.patch;if(!P)return null;
  const run=P.vms.filter(v=>v.s==='RUNNING');
  const by=s=>run.filter(v=>v.st===s);
  const cv=P.vms.reduce((t,v)=>{const c=v.cv||{};t.c+=c.c||0;t.h+=c.h||0;t.m+=c.m||0;t.t+=c.t||0;return t},{c:0,h:0,m:0,t:0});
  const vmm=P.vms.filter(v=>v.vmm);
  return {P,run,eol:by('eol'),ext:by('ext'),soon:by('soon'),unk:by('unk'),okv:by('ok'),cv,vmm,
    sqlExt:P.sql.filter(s=>s.st==='ext'),sqlSoon:P.sql.filter(s=>s.st==='soon'),sqlPend:P.sql.filter(s=>s.pend),
    fnDec:P.fn.filter(f=>f.st==='dec'),fnDep:P.fn.filter(f=>f.st==='dep'),fnSoon:P.fn.filter(f=>f.st==='soon'),
    dprOld:P.dpr.filter(d=>d.st==='eol'),gaeOld:(P.gae||[]).filter(g=>g.st==='dep'||g.st==='dec'),
    offEol:P.vms.filter(v=>v.s!=='RUNNING'&&(v.st==='eol'||v.st==='ext'))};
}
function patchTodo(M){
  const T=[],vl=l=>l.map(v=>a(UP.vm(v),v.n,'mono')).join(', ');
  const pubEol=M.eol.filter(v=>v.ext_ip),privEol=M.eol.filter(v=>!v.ext_ip);
  pubEol.forEach(v=>T.push({s:'crit',t:`Migrar ${v.n} (${v.os}) para um sistema com suporte`,w:`${v.os} sem correções de segurança desde ${dBR(v.ext||v.std)}${v.cv?`, com ${fmt(v.cv.t)} vulnerabilidades conhecidas (${v.cv.c} críticas, ${fmt(v.cv.h)} altas)`:''}, e o servidor tem IP público. É a porta de entrada mais fácil para um ataque.`,l:[[`Abrir ${v.n} ↗`,UP.vm(v)]],when:'Imediato'}));
  if(privEol.length)T.push({s:'crit',t:`Atualizar ${privEol.length===1?'o servidor':'os '+privEol.length+' servidores'} sem suporte do sistema operacional`,w:privEol.map(v=>`${v.n} (${v.os}, sem correções desde ${dBR(v.ext||v.std)})`).join('; ')+'.',l:privEol.map(v=>[v.n+' ↗',UP.vm(v)]),when:'30 dias'});
  if(M.fnDec.length)T.push({s:'crit',t:`Trocar o runtime de ${M.fnDec.length} Cloud Function${M.fnDec.length>1?'s':''} já desativado pelo Google`,w:`${uniq(M.fnDec.map(f=>f.rt)).join(', ')} já passaram da data de desativação: a função continua rodando, mas não pode mais ser atualizada nem corrigida. Migrar para nodejs22 ou nodejs24.`,l:M.fnDec.slice(0,4).map(f=>[f.n+' ↗',UP.fn(f)]),when:'30 dias',tab:'fn'});
  if(M.cv.t||M.vmm.length<M.run.length)T.push({s:'high',t:`Ligar o VM Manager completo nos projetos com VMs`,w:`Hoje só ${M.vmm.length} de ${M.run.length} VMs ligadas têm relatório de vulnerabilidades. Sem ele não dá para saber quais patches faltam nos outros servidores. O VM Manager lista os pacotes desatualizados e as CVEs de cada VM.`,l:[['Como ligar ↗',UP.vmm]],when:'30 dias'});
  if(M.sqlExt.length)T.push({s:'high',t:`Atualizar ${M.sqlExt.length} banco${M.sqlExt.length>1?'s':''} Cloud SQL ${uniq(M.sqlExt.map(s=>dbv(s.v))).join(', ')}`,w:`Versão fora do suporte da comunidade, mantida pelo Google como suporte estendido pago desde 05/2025 (cobrado por vCPU). Migrar para MySQL 8.4.`,l:M.sqlExt.map(s=>[s.n+' ↗',UP.sql(s)]),when:'60 dias',tab:'sql'});
  if(M.dprOld.length)T.push({s:'high',t:`Recriar ${M.dprOld.length} cluster${M.dprOld.length>1?'s':''} Dataproc na imagem 2.2 ou mais nova`,w:`Imagem 2.0 (Debian 10) sem suporte desde 25/08/2026: não recebe correções e não pode ser usada em clusters novos.`,l:M.dprOld.map(d=>[d.n+' ↗',UP.dpr(d)]),when:'60 dias',tab:'dpr'});
  const w16=M.soon.filter(v=>/Windows Server 2016/.test(v.os));
  if(w16.length)T.push({s:'high',t:`Migrar ${w16.length===1?'o servidor':'os servidores'} Windows Server 2016`,w:`A Microsoft encerra o suporte em 12/01/2027. ${vl(w16).replace(/<[^>]+>/g,'')}. Migrar para Windows Server 2022 ou 2025.`,l:w16.map(v=>[v.n+' ↗',UP.vm(v)]),when:'Até 12/01/2027'});
  if(M.fnDep.length+M.gaeOld.length)T.push({s:'med',t:`Trocar o Python 3.10 de ${M.fnDep.length} ${M.fnDep.length===1?'função':'funções'}${M.gaeOld.length?' e apagar versões antigas do App Engine':''}`,w:`python310 está descontinuado desde 04/10/2026 e será desativado em 04/04/2027. Migrar para python312.`,l:M.fnDep.slice(0,3).map(f=>[f.n+' ↗',UP.fn(f)]),when:'Até 04/04/2027',tab:'fn'});
  if(M.sqlPend.length)T.push({s:'med',t:`Aplicar a manutenção pendente em ${M.sqlPend.length} banco${M.sqlPend.length>1?'s':''} Cloud SQL`,w:`Há versão de manutenção mais nova disponível (correções de segurança do banco). O mais atrasado está com manutenção de ${dBR(M.sqlPend.slice().sort((a,b)=>a.mdate.localeCompare(b.mdate))[0].mdate)}. Defina janela de manutenção e aplique.`,l:M.sqlPend.slice(0,3).map(s=>[s.n+' ↗',UP.sql(s)]),when:'60 dias',tab:'sql'});
  const sles=M.ext.filter(v=>/SLES/.test(v.os));
  if(sles.length)T.push({s:'med',t:`Planejar a subida dos ${sles.length} servidores SAP de SLES 15 SP5 para SP6/SP7`,w:`O suporte geral do SP5 terminou em 31/12/2024; só há correções via LTSS/ESPOS até 31/12/2027. Confirmar se a assinatura cobre e agendar a atualização com a janela do SAP.`,l:[['VMs do SAP ↗',U.vmlist(sles[0].p)]],when:'Até 12/2027',tab:'vm'});
  if(M.sqlSoon.length)T.push({s:'med',t:`Atualizar ${M.sqlSoon.map(s=>s.n).join(', ')} (${uniq(M.sqlSoon.map(s=>dbv(s.v))).join(', ')})`,w:`MySQL 8.0 entra em suporte estendido pago em 01/01/2027. Migrar para MySQL 8.4 antes disso.`,l:M.sqlSoon.map(s=>[s.n+' ↗',UP.sql(s)]),when:'Até 01/01/2027',tab:'sql'});
  const rest=M.soon.filter(v=>!/Windows Server 2016/.test(v.os));
  if(rest.length)T.push({s:'low',t:`Agendar a atualização de ${rest.length} VMs com suporte vencendo em até 6 meses`,w:rest.map(v=>`${v.n} (${v.os}, até ${dBR(v.std)})`).join('; ')+'.',l:rest.slice(0,4).map(v=>[v.n+' ↗',UP.vm(v)]),when:'Até 04/2027',tab:'vm'});
  const deb=M.ext.filter(v=>/Debian 12/.test(v.os));
  if(deb.length)T.push({s:'low',t:`Planejar Debian 13 para ${deb.length} VM${deb.length>1?'s':''} em Debian 12`,w:`Debian 12 saiu do suporte regular e só recebe correções do Debian LTS (até 06/2028).`,l:deb.map(v=>[v.n+' ↗',UP.vm(v)]),when:'2027',tab:'vm'});
  if(M.offEol.length)T.push({s:'low',t:`Apagar ou atualizar ${M.offEol.length} VMs desligadas com sistema sem suporte`,w:`Se forem ligadas de novo, entram na rede sem correções: ${M.offEol.map(v=>v.n).join(', ')}.`,l:M.offEol.slice(0,4).map(v=>[v.n+' ↗',UP.vm(v)]),when:'90 dias',tab:'vm'});
  return T;
}
function renderPatch(){
  const sec=document.getElementById('patches');if(!sec)return;
  const tk=document.getElementById('pkpis'),ti=document.getElementById('pins'),tb=document.getElementById('ptabs'),tt=document.getElementById('ptab'),src=document.getElementById('psrc');
  const M=patchModel();
  if(!M){tk.innerHTML='';ti.innerHTML='<p class="tip">As versões e vulnerabilidades aparecem depois da primeira coleta no Cloud Shell.</p>';tb.innerHTML=tt.innerHTML='';src.textContent='';window.__PATCH=[];return}
  const {P}=M;
  src.textContent=`Coleta somente leitura de ${dBR(P.collectedAt)} (Cloud Asset Inventory e VM Manager). Datas de fim de suporte: ${P.lifeSources}`;
  tk.innerHTML=[
   [M.run.length,'VMs ligadas analisadas','vm',''],
   [M.eol.length,'com sistema sem suporte','vm',M.eol.length?'bad':''],
   [M.ext.length,'só com suporte estendido','vm',M.ext.length?'bad':''],
   [M.soon.length,'vencendo em até 6 meses','vm',''],
   [M.cv.t,`vulnerabilidades (${M.cv.c} críticas, ${fmt(M.cv.h)} altas)`,'cve',M.cv.t?'bad':''],
   [M.vmm.length+' de '+M.run.length,'VMs com relatório de CVEs','vm',M.vmm.length<M.run.length?'bad':''],
   [M.sqlExt.length+M.sqlSoon.length,'bancos SQL em fim de suporte','sql',M.sqlExt.length?'bad':''],
   [M.fnDec.length+M.fnDep.length,'Functions com runtime vencido','fn',M.fnDec.length?'bad':'']
  ].map(k=>`<a href="#ptabs" data-pt="${k[2]}" class="${k[3]}"><b>${typeof k[0]==='number'?fmt(k[0]):esc(k[0])}</b><span>${k[1]}</span></a>`).join('');
  const T=patchTodo(M);
  const tc=s=>T.filter(t=>t.s===s).length;
  ti.innerHTML=`<ul class="tins">${[
    M.eol.length?['crit',`<b>${M.eol.length} servidor${M.eol.length>1?'es':''} ligado${M.eol.length>1?'s':''} com sistema operacional sem suporte</b>: ${esc(M.eol.map(v=>v.n+' ('+v.os+')').join(', '))}.`]:['ok','Nenhum servidor ligado com sistema sem suporte.'],
    M.cv.t?['crit',`<b>${fmt(M.cv.t)} vulnerabilidades conhecidas</b> em ${M.vmm.length} VM com relatório do VM Manager (${M.cv.c} críticas, ${fmt(M.cv.h)} altas). As outras ${M.run.length-M.vmm.length} VMs ligadas não têm relatório: o número real é maior.`]:null,
    M.ext.length?['med',`<b>${M.ext.length} VMs só com suporte estendido</b> (SLES 15 SP5 dos servidores SAP e Debian 12): recebem correções por tempo limitado.`]:null,
    (M.fnDec.length+M.sqlExt.length+M.dprOld.length)?['med',`<b>Serviços gerenciados desatualizados:</b> ${[M.fnDec.length?M.fnDec.length+' Functions em runtime desativado':'',M.sqlExt.length?M.sqlExt.length+' bancos MySQL 5.7':'',M.dprOld.length?M.dprOld.length+' clusters Dataproc 2.0':''].filter(Boolean).join(', ')}.`]:null,
    ['',`<b>${T.length} ações</b> no que atualizar: ${tc('crit')} críticas, ${tc('high')} altas, ${tc('med')} médias e ${tc('low')} de planejamento.`]
  ].filter(Boolean).map(i=>`<li class="${i[0]}">${i[1]}</li>`).join('')}</ul>`;
  const SEVL={crit:['Crítica','p-crit','s-crit'],high:['Alta','p-high','s-high'],med:['Média','p-med','s-med'],low:['Planejar','p-na','s-med']};
  const CVM={h:'VM',f:r=>a(UP.vm(r),r.n,'mono')+fichaBtn(r)};
  const TB=[
   {id:'todo',l:'O que atualizar',n:T.length,h:()=>`<div class="blk" data-title="O que atualizar"><div class="srow" style="justify-content:flex-end"><button type="button" class="btn xls" data-xls>⤓ Exportar Excel</button></div><ol class="rank">${T.map(t=>`<li class="${SEVL[t.s][2]}"><div class="rt"><b>${esc(t.t)}</b><span class="pill ${SEVL[t.s][1]}">${SEVL[t.s][0]}</span></div><p class="why">${t.w.replace(/</g,'&lt;')}</p><div class="rm"><span>Prazo: <b style="color:var(--ink)">${esc(t.when)}</b></span>${t.tab?`<a class="btn" href="#ptabs" data-pt="${t.tab}">Ver lista</a>`:''}</div><div class="links">${t.l.map(x=>a(x[1],x[0],'btn')).join('')}</div></li>`).join('')}</ol><table hidden><thead><tr><th>#</th><th>Ação</th><th>Prioridade</th><th>Prazo</th><th>Por quê</th></tr></thead><tbody>${T.map((t,i)=>`<tr><td>${i+1}</td><td>${esc(t.t)}</td><td>${SEVL[t.s][0]}</td><td>${esc(t.when)}</td><td>${esc(t.w)}</td></tr>`).join('')}</tbody></table></div>`},
   {id:'vm',l:'VMs e sistemas',n:P.vms.length,h:()=>searchable('VMs e sistemas operacionais',P.vms.length,table([CP,CVM,{h:'Estado',f:r=>esc(r.s)},{h:'Sistema',f:r=>esc(r.os)},{h:'Situação',f:r=>pst(r.st)},{h:'Fim do suporte',f:r=>esc(dBR(r.std))+(r.ext?` <small>(estendido até ${esc(dBR(r.ext))})</small>`:'')},{h:'Imagem de origem',f:r=>esc(r.img)+(r.imgDate?` <small>(${esc(dBR(r.imgDate))})</small>`:''),mono:1},{h:'IP público',f:r=>r.ext_ip?'<b>Sim</b>':'—'},{h:'Relatório de CVEs',f:r=>r.vmm?`<b>${fmt(r.cv.t)}</b> (${r.cv.c} crít.)`:(r.agent?'agente sem VM Manager':'—')},{h:'Observação',f:r=>esc(r.note)}],P.vms),'A data da imagem de origem mostra quando o sistema foi instalado. Sem VM Manager não é possível saber se os patches foram aplicados depois disso.')},
   {id:'det',l:'Ficha das VMs',n:P.vms.length,h:()=>searchable('Ficha das VMs',P.vms.length,table(VMDET_COLS(),P.vms),'Sistema, hardware, discos, rede e segurança de cada VM. Clique em <b>Ficha</b> para ver tudo de uma VM; a tabela inteira vai para o Excel.')},
   {id:'cve',l:'Vulnerabilidades (CVEs)',n:(P.cves||[]).length,h:()=>searchable('Vulnerabilidades mais graves',P.cves.length,table([{h:'VM',f:r=>esc(r.vm),mono:1},{h:'CVE',f:r=>a(UP.cve(r.cve),r.cve,'mono')},{h:'Gravidade',f:r=>`<span class="pill ${r.sev==='CRITICAL'?'p-crit':r.sev==='HIGH'?'p-high':'p-med'}">${esc(r.sev)}</span>`},{h:'CVSS',f:r=>esc(r.score),num:1},{h:'Pacotes',f:r=>esc(r.pkg),mono:1},{h:'Versão corrigida',f:r=>esc(r.fix),mono:1},{h:'Descrição',f:r=>esc(r.desc)}],P.cves),'As 60 mais graves por VM, do relatório do VM Manager. A lista completa está no Console, na aba de vulnerabilidades da VM.')},
   {id:'pkg',l:'Pacotes a atualizar',n:P.vms.reduce((s,v)=>s+(v.pk||[]).length,0),h:()=>{const rows=P.vms.flatMap(v=>(v.pk||[]).map(k=>({vm:v.n,p:v.p,k:k[0],c:k[1],fx:k[2]})));return searchable('Pacotes com vulnerabilidades',rows.length,table([CP,{h:'VM',f:r=>esc(r.vm),mono:1},{h:'Pacote',f:r=>esc(r.k),mono:1},{h:'Vulnerabilidades',f:r=>fmt(r.c),num:1},{h:'Versão com correção',f:r=>esc(r.fx),mono:1}],rows),'Os pacotes com mais vulnerabilidades em aberto. Em sistema sem suporte, a versão corrigida não chega pelo repositório: é preciso migrar o sistema.')}},
   {id:'sql',l:'Cloud SQL',n:P.sql.length,h:()=>searchable('Bancos Cloud SQL',P.sql.length,table([CP,{h:'Instância',f:r=>a(UP.sql(r),r.n,'mono')},{h:'Versão',f:r=>esc(dbv(r.v))},{h:'Situação',f:r=>pst(r.st)},{h:'Suporte estendido a partir de',f:r=>esc(dBR(r.ext))||'—'},{h:'Manutenção atual',f:r=>esc(dBR(r.mdate))},{h:'Manutenção pendente',f:r=>r.pend?`<b>Sim</b> <small class="mono">${esc(r.avail)}</small>`:'Não'},{h:'Janela',f:r=>esc(r.win)+(r.track?' · '+esc(r.track):'')}],P.sql),'Manutenção pendente traz correções de segurança do banco. Suporte estendido do Cloud SQL é cobrado.')},
   {id:'fn',l:'Functions e App Engine',n:P.fn.length+(P.gae||[]).length,h:()=>searchable('Runtimes de Functions e App Engine',P.fn.length+(P.gae||[]).length,table([CP,{h:'Serviço',f:r=>r.gae?a(UP.gae(r),r.svc+' / '+r.n,'mono'):a(UP.fn(r),r.n,'mono')},{h:'Tipo',f:r=>r.gae?'App Engine':'Function '+esc((r.gen||'').replace('GEN_','gen '))},{h:'Runtime',f:r=>esc(r.rt),mono:1},{h:'Situação',f:r=>pst(r.st==='soon'?'soon':r.st)},{h:'Descontinuado em',f:r=>esc(dBR(r.dep))},{h:'Desativado em',f:r=>esc(dBR(r.dec))},{h:'Estado',f:r=>esc(r.state)}],P.fn.concat((P.gae||[]).map(g=>({...g,gae:1})))),'Depois da desativação, o Google não deixa mais publicar nem corrigir a função nesse runtime.')},
   {id:'dpr',l:'Dataproc',n:P.dpr.length,h:()=>searchable('Clusters Dataproc',P.dpr.length,table([CP,{h:'Cluster',f:r=>a(UP.dpr(r),r.n,'mono')},{h:'Região',f:r=>esc(r.r)},{h:'Imagem',f:r=>esc(r.v),mono:1},{h:'Situação',f:r=>pst(r.st)},{h:'Estado',f:r=>esc(r.state)}],P.dpr))}
  ].filter(t=>t.n>0);
  window.__PATCH=TB.map(t=>({html:t.h}));
  if(!TB.find(t=>t.id===curPT))curPT=(TB[0]||{}).id||'';
  tb.innerHTML=TB.map(t=>`<button type="button" role="tab" data-pt="${t.id}" aria-selected="${t.id===curPT}">${esc(t.l)}<span>${fmt(t.n)}</span></button>`).join('');
  const cur=TB.find(t=>t.id===curPT);tt.innerHTML=cur?cur.h():'';
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pt]');if(!b||!document.getElementById('patches').contains(b))return;e.preventDefault();curPT=b.dataset.pt;renderPatch();if(!b.closest('#ptabs'))document.getElementById('ptabs').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})});
async function exportPatch(btn){
  const msg=document.getElementById('patchmsg');btn.disabled=true;msg.textContent='Gerando o relatório de atualizações…';
  try{const X=await loadXLSX();const wb=X.utils.book_new();const used=new Set();
    X.utils.book_append_sheet(wb,infoSheet(X,'Patches e vulnerabilidades'),sheetName('Sobre',used));
    const kp=[...document.querySelectorAll('#pkpis a')].map(a=>[a.querySelector('span').textContent.trim(),a.querySelector('b').textContent.trim()]);
    const ins=[...document.querySelectorAll('#pins li')].map(li=>[li.classList.contains('crit')?'Crítico':li.classList.contains('med')?'Atenção':li.classList.contains('ok')?'OK':'Informação',li.textContent.trim()]);
    const rs=X.utils.aoa_to_sheet([['Indicador','Valor'],...kp,[],['Situação','Destaque'],...ins,[],['Fonte',document.getElementById('psrc').textContent]]);rs['!cols']=[{wch:40},{wch:120}];
    X.utils.book_append_sheet(wb,rs,sheetName('Resumo',used));
    const holder=document.createElement('div');holder.hidden=true;document.body.appendChild(holder);
    (window.__PATCH||[]).forEach(t=>{holder.innerHTML=t.html();holder.querySelectorAll('.blk').forEach(bk=>{const tb=bk.querySelector('table');if(tb)X.utils.book_append_sheet(wb,sheetFrom(X,tableAOA(tb,false)),sheetName(bk.dataset.title,used))})});
    holder.remove();
    await saveBlob(`${CFG.filePrefix}_Patches_e_vulnerabilidades_${stamp()}.xlsx`,wbBlob(X,wb),msg);
  }catch(e){console.error(e);msg.textContent='Não foi possível gerar o relatório. Verifique a conexão e tente de novo.'}
  btn.disabled=false;
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-xls-patch]');if(b)exportPatch(b)});

