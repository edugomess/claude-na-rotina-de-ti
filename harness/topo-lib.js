/* ---------- topologia de rede (módulo compartilhado dos painéis de assessment GCP) ---------- */
window.TopoNet=(function(){
const B='https://console.cloud.google.com';
const E=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const F=n=>Number(n||0).toLocaleString('pt-BR');
const uq=a=>[...new Set(a)];
const q=p=>'?project='+encodeURIComponent(p);
const REGN={'southamerica-east1':'São Paulo','southamerica-west1':'Santiago','us-east1':'Carolina do Sul','us-east4':'Virgínia do Norte','us-east5':'Columbus','us-central1':'Iowa','us-west1':'Oregon','us-west2':'Los Angeles','us-west3':'Salt Lake City','us-west4':'Las Vegas','us-south1':'Dallas','northamerica-northeast1':'Montreal','northamerica-northeast2':'Toronto','europe-west1':'Bélgica','europe-west2':'Londres','europe-west3':'Frankfurt','europe-west4':'Holanda','europe-west6':'Zurique','europe-west8':'Milão','europe-west9':'Paris','europe-west10':'Berlim','europe-west12':'Turim','europe-southwest1':'Madri','asia-east1':'Taiwan','asia-southeast1':'Singapura','asia-northeast1':'Tóquio','asia-south1':'Mumbai','australia-southeast1':'Sydney'};
const regName=r=>REGN[r]?REGN[r]+' · '+r:r;
const isPriv=ip=>/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip||'');
const un=(t,n)=>t&&t.unit?(n===1?t.unit[0]:t.unit[1]):'túne'+(n===1?'l':'is');
const trunc=(s,n)=>{s=String(s||'');return s.length>n?s.slice(0,n-1)+'…':s};
const ip2n=ip=>String(ip).split('.').reduce((a,o)=>a*256+(+o),0);
const rng=c=>{const m=/^(\d+\.\d+\.\d+\.\d+)\/(\d+)$/.exec(c||'');if(!m)return null;const b=ip2n(m[1]),sz=Math.pow(2,32-(+m[2]));const s=Math.floor(b/sz)*sz;return [s,s+sz-1]};
const U={
 proj:p=>`${B}/home/dashboard${q(p)}`,
 vpc:(p,n)=>`${B}/networking/networks/details/${encodeURIComponent(n)}${q(p)}`,
 vpcl:p=>`${B}/networking/networks/list${q(p)}`,
 vpn:p=>`${B}/hybrid/vpn/list${q(p)}`,
 addr:p=>`${B}/networking/addresses/list${q(p)}`,
 sub:s=>`${B}/networking/subnetworks/details/${s.r}/${encodeURIComponent(s.n)}${q(s.p)}`,
 rtr:p=>`${B}/hybrid/routers/list${q(p)}`,
 nat:p=>`${B}/net-services/nat/list${q(p)}`,
 lb:p=>`${B}/net-services/loadbalancing/list/loadBalancers${q(p)}`,
 dns:z=>`${B}/net-services/dns/zones/${encodeURIComponent(z.n)}/details${q(z.p)}`,
 conn:p=>`${B}/networking/connectors/list${q(p)}`,
 att:p=>`${B}/hybrid/attachments/list${q(p)}`,
 extgw:p=>`${B}/hybrid/vpn/externalGateways/list${q(p)}`,
 vms:p=>`${B}/compute/instances${q(p)}`
};
const A=(h,t,c)=>`<a href="${E(h)}" target="_blank" rel="noopener"${c?` class="${c}"`:''}>${E(t)}</a>`;
let XLS=false;
function table(cols,rows){
  return `<div class="tablewrap"><table><thead><tr>${cols.map(c=>`<th${c.num?' class="num"':''}>${E(c.h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${cols.map(c=>`<td class="${c.num?'num ':''}${c.mono?'mono':''}">${c.f(r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function searchable(title,count,html,note){
  return `<div class="blk" data-title="${E(title)}"><h3>${E(title)} <span class="pill p-na">${F(count)}</span></h3>${note?`<p class="tip">${note}</p>`:''}<div class="srow"><input class="search" type="search" placeholder="Filtrar ${E(title.toLowerCase())}…" aria-label="Filtrar ${E(title)}" data-filter data-tfilter>${XLS?'<button type="button" class="btn xls" data-xls>⤓ Exportar Excel</button>':''}</div>${html}</div>`;
}
let curTT='',LAST=null,bound=false;
function bind(){
  if(bound)return;bound=true;
  document.getElementById('ttabs').addEventListener('click',e=>{const b=e.target.closest('button[data-tt]');if(b){curTT=b.dataset.tt;render(LAST)}});
  document.getElementById('tkpis').addEventListener('click',e=>{const k=e.target.closest('a[data-tt]');if(!k)return;e.preventDefault();curTT=k.dataset.tt;render(LAST);document.getElementById('ttabs').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})});
  document.getElementById('topotab').addEventListener('input',e=>{if(!e.target.matches('[data-tfilter]'))return;const t=e.target.value.toLowerCase(),tb=e.target.closest('.blk').querySelector('table');if(tb)tb.querySelectorAll('tbody tr').forEach(tr=>{tr.hidden=!!t&&!tr.textContent.toLowerCase().includes(t)})});
}
/* ctx: {deOrg, net:{subnets,defaults,routers,gws,ext,addrs,fr,conns,zones,ic}, vpn, vpcs, extVm, hostId, svcs, psa, peerEdges, peerCount, group(nome)->rótulo, tags(f), xls, vpcInferred, links:{vpnCrit,defaultImp,arch}} */
function render(ctx){
  LAST=ctx;bind();XLS=!!ctx.xls;
  const N=ctx.net,el=document.getElementById('topo');
  const tk=document.getElementById('tkpis'),ti=document.getElementById('tins'),tt=document.getElementById('topotab'),tb=document.getElementById('ttabs');
  if(!N){el.innerHTML='<p class="tip" style="padding:16px">A topologia detalhada aparece a partir da próxima leitura automática do inventário.</p>';tk.innerHTML=ti.innerHTML=tt.innerHTML=tb.innerHTML='';document.getElementById('topocap').textContent='';TopoNet.tables=[];return}
  const L0=ctx.links||{},grp=ctx.group||(()=>''),tags=ctx.tags||(()=>'');
  const hostId=ctx.hostId||'',svcs=ctx.svcs||[];
  const VPN=(ctx.vpn||[]).map(v=>({...v}));
  const down=v=>!!v.s&&!/^(ESTABLISHED|IPSEC|UP)$/i.test(v.s);
  const known=v=>/^(ESTABLISHED|IPSEC|UP)$/i.test(v.s||'')||down(v);
  /* gateways e túneis */
  const extByIp={};(N.ext||[]).forEach(e=>(e.ips||[]).forEach(ip=>extByIp[ip]=e));
  const ipG={};VPN.forEach(v=>{const g=v.site||grp(v.n);if(g&&v.peer&&!ipG[v.peer])ipG[v.peer]=g});
  const clean=n=>String(n).replace(/^(gw-peer-|external-gateway-|ext-gw-|peer-gw-|peer-)/i,'');
  const site=v=>v.site||grp(v.n)||ipG[v.peer]||(extByIp[v.peer]?clean(extByIp[v.peer].n):'')||(v.peer?'IP '+v.peer:'Local remoto');
  const gws=(N.gws||[]).map((g,i)=>({...g,id:'g'+i,t:[]}));
  const tok=s=>new Set(String(s).toLowerCase().split(/[-_]/).filter(x=>x.length>2));
  const ov=(a,b)=>{const B2=tok(b);return [...tok(a)].filter(x=>B2.has(x)).length};
  VPN.forEach(v=>{const c=gws.filter(g=>g.p===v.p&&(g.r===v.r||!v.r));let g=c.length===1?c[0]:c.length?c.slice().sort((a,b)=>ov(b.n,v.n)-ov(a.n,v.n))[0]:null;
    if(!g){g=gws.find(x=>x.ghost&&x.p===v.p&&x.r===v.r);if(!g){g={p:v.p,n:'gateway não listado',r:v.r,k:'?',ips:[],d:'',id:'g'+gws.length,t:[],ghost:1};gws.push(g)}}
    g.t.push(v);v._g=g;v._s=site(v)});
  let sites=Object.values(VPN.reduce((m,v)=>{const o=m[v._s]=m[v._s]||{name:v._s,t:[],ips:new Set()};o.t.push(v);if(v.peer)o.ips.add(v.peer);return m},{})).sort((a,b)=>b.t.length-a.t.length);
  if(sites.length>9){const rest=sites.slice(8);sites=sites.slice(0,8);const o={name:'Outros '+rest.length+' locais',t:[],ips:new Set()};rest.forEach(r=>{r.t.forEach(v=>{v._s0=v._s;o.t.push(v)});r.ips.forEach(i=>o.ips.add(i))});sites.push(o)}
  const atts=(N.ic||[]).filter(x=>x.k==='InterconnectAttachment');
  /* regiões */
  const subs=N.subnets||[];
  const regs={};const R=r=>regs[r]=regs[r]||{r,vpcs:{},gws:[],rtr:[],ic:[],conns:[]};
  subs.forEach(s=>{const o=R(s.r);const k=s.p+'|'+s.v;(o.vpcs[k]=o.vpcs[k]||{p:s.p,v:s.v,s:[]}).s.push(s)});
  gws.forEach(g=>{if(g.r&&g.r!=='global')R(g.r).gws.push(g)});
  (N.routers||[]).forEach(x=>R(x.r).rtr.push(x));
  atts.forEach(x=>R(x.r).ic.push(x));
  (N.conns||[]).forEach(x=>R(x.r).conns.push(x));
  {const minor=Object.values(regs).filter(o=>!o.gws.length&&!o.rtr.length&&!o.conns.length&&!o.ic.length&&Object.keys(o.vpcs).length<=2);
   if(minor.length>=2){const m={r:'__outras',names:minor.map(o=>o.r),vpcs:{},gws:[],rtr:[],ic:[],conns:[]};
    minor.forEach(o=>{Object.entries(o.vpcs).forEach(([k,v])=>{m.vpcs[k+'|'+o.r]={...v,reg:o.r}});delete regs[o.r]});regs.__outras=m}}
  const regList=Object.values(regs).sort((a,b)=>(a.r==='__outras')-(b.r==='__outras')||(/^southamerica/.test(b.r)-/^southamerica/.test(a.r))||(Object.keys(b.vpcs).length+b.gws.length*2)-(Object.keys(a.vpcs).length+a.gws.length*2));
  const nReg=new Set(subs.map(x=>x.r).concat(gws.map(g=>g.r).filter(r=>r&&r!=='global'))).size;
  /* faixas sobrepostas entre VPCs diferentes: pelo CIDR quando existe; senão, pelo gateway repetido */
  const hasCidr=subs.some(s=>s.cidr);
  const dupVpc=new Set(),dupSub=new Set();let dupN=0,dupEx='';
  if(hasCidr){const rs=subs.map(s=>({s,r:rng(s.cidr),k:s.p+'/'+s.v})).filter(x=>x.r).sort((a,b)=>a.r[0]-b.r[0]);
    for(let i=0;i<rs.length;i++)for(let j=i+1;j<rs.length&&rs[j].r[0]<=rs[i].r[1];j++){if(rs[i].k===rs[j].k)continue;dupN++;if(!dupEx)dupEx=rs[i].s.cidr+' e '+rs[j].s.cidr;[rs[i],rs[j]].forEach(x=>{dupVpc.add(x.k);dupSub.add(x.s)})}}
  else{const gk={};subs.forEach(s=>{if(s.gw)(gk[s.gw]=gk[s.gw]||[]).push(s)});Object.entries(gk).forEach(([g,l])=>{if(new Set(l.map(s=>s.p+'/'+s.v)).size>1){dupN++;if(!dupEx)dupEx='gateway '+g;l.forEach(s=>{dupVpc.add(s.p+'/'+s.v);dupSub.add(s)})}})}
  const psaSet=new Set((ctx.psa||[]).map(x=>x.p+'/'+x.net));
  const peerOf=Object.assign({},ctx.peerCount||{});
  if(ctx.peerEdges)ctx.peerEdges.forEach(e=>{if(!e.active)return;[[e.a,e.an],[e.b,e.bn]].forEach(([p,n])=>{const k=p+'/'+n;peerOf[k]=(peerOf[k]||0)+1})});
  const natP=new Set((N.routers||[]).filter(x=>x.nat).map(x=>x.p+'|'+x.r));
  const extVm=ctx.extVm||0;
  const addrExt=(N.addrs||[]).filter(a=>a.ip&&!isPriv(a.ip));
  const addrIdle=addrExt.filter(a=>a.s==='RESERVED');
  const frExt=(N.fr||[]).filter(f=>f.ip&&!isPriv(f.ip));
  const defP=Object.entries(N.defaults||{}).sort((a,b)=>b[1]-a[1]);
  uq((ctx.vpcs||[]).filter(v=>v.n==='default').map(v=>v.p)).filter(p=>!(N.defaults||{})[p]).forEach(p=>defP.push([p,0]));
  const customVpcs=(ctx.vpcs||[]).filter(v=>v.n!=='default');
  const vpcWithSub=new Set(subs.map(s=>s.p+'/'+s.v));
  const vpcNoSub=customVpcs.filter(v=>!vpcWithSub.has(v.p+'/'+v.n));
  const esc=E;

  /* ---------- geometria ---------- */
  const W=1200,X0=16;
  const pairs=[];sites.forEach((s,i)=>{const by={};s.t.forEach(v=>{(by[v._g.id]=by[v._g.id]||[]).push(v)});Object.entries(by).forEach(([gid,ts])=>pairs.push({s:i,gid,ts}))});
  const icGroups=Object.values(atts.reduce((m,x)=>{const k=x.p+'|'+x.r;(m[k]=m[k]||{p:x.p,r:x.r,a:[]}).a.push(x);return m},{}));
  const L=pairs.length+icGroups.length;
  const CH=Math.min(90,14+L*5),BX=X0+CH,BW=236,GX=BX+BW+22,CG=10,PER=4,CW=Math.floor((W-16-GX-(PER-1)*CG)/PER),VH=86;
  const S1=30,SH=66;
  const topItems=sites.length+icGroups.length+1;
  const SW=Math.min(170,Math.floor((W-16-BX-(topItems-1)*10)/topItems));
  let svg='',edges='';const gpos={},rpos={},cpos={};
  const box=(x,y,w,h,cls,inner,href,title)=>{const g=`<g class="${cls}"><rect class="bx" x="${x}" y="${y}" width="${w}" height="${h}" rx="9"/>${inner}${title?`<title>${esc(title)}</title>`:''}</g>`;return href?`<a href="${esc(href)}" target="_blank" rel="noopener">${g}</a>`:g};
  const chipF=(x,y,txt,cls)=>{const w=Math.round(txt.length*5.9+12);return [`<rect x="${x}" y="${y}" width="${w}" height="16" rx="8" class="chip ${cls||''}"/><text x="${x+6}" y="${y+11.8}" class="chipt ${cls||''}">${esc(txt)}</text>`,w]};
  const chips=(x,y,list,maxW)=>{let cx=x,o='';list.forEach(([t,c])=>{const [s,w]=chipF(cx,y,t,c);if(cx+w>x+maxW)return;o+=s;cx+=w+4});return o};
  const tl=(s)=>{const dn=s.t.filter(down).length,kn=s.t.filter(known).length;return [dn,kn]};
  /* linha 1: locais externos */
  svg+=`<text x="${BX}" y="${S1-8}" class="cs">Fora do Google Cloud</text>`;
  const sitePos=[];
  sites.forEach((s,i)=>{const x=BX+i*(SW+10),[dn,kn]=tl(s),all=dn&&dn===s.t.length;sitePos[i]={cx:x+SW/2,y:S1+SH};
    const ips=[...s.ips],unk=s.t.every(v=>!v.s);
    svg+=`<g class="ext${all?' down':''}"><rect x="${x}" y="${S1}" width="${SW}" height="${SH}" rx="10"/><text x="${x+SW/2}" y="${S1+19}" text-anchor="middle" class="pt">${esc(trunc(s.name,Math.floor((SW-8)/7.4)))}</text><text x="${x+SW/2}" y="${S1+35}" text-anchor="middle" class="sx">${esc(trunc(ips.length?ips.slice(0,2).join(', ')+(ips.length>2?' +'+(ips.length-2):''):(s.t[0].via||''),Math.floor((SW-8)/6.1)))}</text><text x="${x+SW/2}" y="${S1+52}" text-anchor="middle" class="ps ${dn?'bad':unk?'':'good'}">${s.t.length} ${un(s.t[0],s.t.length)}${dn?' · '+dn+' parado'+(dn>1?'s':''):unk?'':' · ativos'}</text><title>${esc(s.name+(ips.length?': '+ips.join(', '):''))}</title></g>`});
  icGroups.forEach((g,j)=>{const i=sites.length+j,x=BX+i*(SW+10);g.cx=x+SW/2;
    svg+=`<a href="${esc(U.att(g.p))}" target="_blank" rel="noopener"><g class="ext ic"><rect x="${x}" y="${S1}" width="${SW}" height="${SH}" rx="10"/><text x="${x+SW/2}" y="${S1+19}" text-anchor="middle" class="pt">Interconnect</text><text x="${x+SW/2}" y="${S1+35}" text-anchor="middle" class="sx">${esc(trunc(g.p,26))}</text><text x="${x+SW/2}" y="${S1+52}" text-anchor="middle" class="ps">${g.a.length} VLAN${g.a.length===1?'':'s'} · ${esc(g.r)}</text></g></a>`});
  { const i=sites.length+icGroups.length,x=BX+i*(SW+10);
    svg+=`<g class="ext inet"><rect x="${x}" y="${S1}" width="${SW}" height="${SH}" rx="10"/><text x="${x+SW/2}" y="${S1+19}" text-anchor="middle" class="pt">Internet</text><text x="${x+SW/2}" y="${S1+35}" text-anchor="middle" class="ps">${F(frExt.length)} entradas públicas</text><text x="${x+SW/2}" y="${S1+52}" text-anchor="middle" class="ps ${extVm?'bad':''}">${F(extVm)} VM${extVm===1?'':'s'} com IP público</text><title>Regras de encaminhamento com IP público (load balancers e VPN clássica) e VMs ligadas com IP externo</title></g>`;}
  const BUS=S1+SH+16;
  /* faixas por região */
  let y=BUS+26;
  const kindTxt=k=>k==='HA'?'HA VPN':k==='Clássica'?'VPN clássica':k==='?'?'VPN':k;
  regList.forEach(rg=>{
    const vp=Object.values(rg.vpcs).sort((a,b)=>(b.p===hostId)-(a.p===hostId)||b.s.length-a.s.length);
    const rtrP=uq(rg.rtr.map(x=>x.p)),natN=rg.rtr.filter(x=>x.nat).length;
    const gh=60,rh=46;
    const bordaH=rg.gws.length*(gh+8)+(rg.rtr.length?rh+8:0)+(rg.conns.length?rh+8:0)+(rg.names?24:0);
    const rows=Math.ceil(vp.length/PER),cardsH=rows*(VH+CG);
    const bh=40+Math.max(bordaH,cardsH,30)+8;
    const tunN=rg.gws.reduce((s,g)=>s+g.t.length,0),subN=vp.reduce((s,v)=>s+v.s.length,0);
    svg+=`<rect x="${BX-8}" y="${y}" width="${W-16-BX+8}" height="${bh}" rx="12" class="rb2"/><text x="${BX+4}" y="${y+22}" class="rh">${esc(rg.names?'Outras regiões':regName(rg.r))}</text>${rg.names?`<text x="${BX+4}" y="${y+38}" class="cs">${esc(trunc(rg.names.map(r=>REGN[r]||r).join(', '),44))}</text>`:''}<text x="${GX}" y="${y+22}" class="cs">${vp.length} VPC${vp.length===1?'':'s'} · ${subN} sub-rede${subN===1?'':'s'}${rg.gws.length?' · '+rg.gws.length+' gateway'+(rg.gws.length>1?'s':'')+(tunN?' · '+tunN+' '+un(rg.gws.find(g=>g.t.length).t[0],tunN):''):''}${rg.rtr.length?' · '+rg.rtr.length+' Cloud Router'+(rg.rtr.length>1?'s':''):''}</text>`;
    let by=y+38+(rg.names?24:0);
    rg.gws.forEach(g=>{const dn=g.t.filter(down).length,all=g.t.length&&dn===g.t.length,unk=g.t.length&&g.t.every(v=>!v.s);
      gpos[g.id]={x:BX,y:by,h:gh,p:g.p};
      svg+=box(BX,by,BW,gh,`gwb${all?' down':''}${g.k==='Clássica'?' cls':''}`,
        `<text x="${BX+10}" y="${by+17}" class="pt">${esc(trunc(g.n,30))}</text><text x="${BX+10}" y="${by+32}" class="ps">${esc(trunc(g.p,26))} · ${esc(kindTxt(g.k))}</text><text x="${BX+10}" y="${by+48}" class="ps ${dn?'bad':g.t.length&&!unk?'good':''}">${g.t.length?g.t.length+' '+un(g.t[0],g.t.length)+(dn?' · '+dn+' sem tráfego':unk?'':' · ativos'):'sem túneis'}</text>`,
        g.href||U.vpn(g.p),g.n+' ('+g.p+')'+(g.ips&&g.ips.length?' · IPs: '+g.ips.join(', '):'')+(g.d?' · '+g.d:''));
      by+=gh+8});
    if(rg.rtr.length){rpos[rg.r]={x:BX,y:by,h:rh};
      svg+=box(BX,by,BW,rh,'rtb',`<text x="${BX+10}" y="${by+18}" class="pt">Cloud Router × ${rg.rtr.length}</text><text x="${BX+10}" y="${by+34}" class="ps">${natN?'NAT em '+natN+' · ':''}${esc(trunc(rtrP.slice(0,2).join(', ')+(rtrP.length>2?' +'+(rtrP.length-2):''),34))}</text>`,U.rtr(rtrP[0]),rg.rtr.map(x=>x.n+' ('+x.p+')').join('\n'));by+=rh+8}
    if(rg.conns.length){const cp=uq(rg.conns.map(x=>x.p));
      svg+=box(BX,by,BW,rh,'rtb',`<text x="${BX+10}" y="${by+18}" class="pt">Conector de VPC × ${rg.conns.length}</text><text x="${BX+10}" y="${by+34}" class="ps">${esc(trunc(cp.slice(0,2).join(', ')+(cp.length>2?' +'+(cp.length-2):''),34))}</text>`,U.conn(cp[0]),rg.conns.map(x=>x.n+' ('+x.p+')').join('\n'));by+=rh+8}
    vp.forEach((v,k)=>{const x=GX+(k%PER)*(CW+CG),cy=y+38+Math.floor(k/PER)*(VH+CG),key=v.p+'/'+v.v;
      (cpos[rg.r]=cpos[rg.r]||[]).push({p:v.p,x,y:cy});
      const rl=v.s.map(s=>s.cidr||s.gw).filter(Boolean);
      const ch=[];
      if(v.p===hostId)ch.push(['Shared VPC host','ok']);else if(svcs.includes(v.p))ch.push(['Shared VPC serviço','']);
      if(peerOf[key])ch.push(['peering '+peerOf[key],'']);
      if(natP.has(v.p+'|'+(v.reg||rg.r)))ch.push(['NAT','']);
      if(psaSet.has(key))ch.push(['PSA','']);
      if(rg.conns.some(c=>c.p===v.p))ch.push(['conector','']);
      if(dupVpc.has(key))ch.push(['faixa sobreposta','crit']);
      svg+=box(x,cy,CW,VH,`pbox${v.p===hostId?' hub':''}${dupVpc.has(key)?' crit':''}`,
        `<text x="${x+10}" y="${cy+18}" class="pt">${esc(trunc(v.v||'(VPC não identificada)',27))}</text><text x="${x+10}" y="${cy+33}" class="ps">${esc(trunc(v.p+(v.reg?' · '+(REGN[v.reg]||v.reg):''),32))}</text><text x="${x+10}" y="${cy+48}" class="sx">${esc(trunc(v.s.length+' sub-rede'+(v.s.length===1?'':'s')+(rl.length?' · '+(hasCidr?'':'gw ')+rl.slice(0,2).join(', ')+(rl.length>2?' +'+(rl.length-2):''):''),Math.floor((CW-18)/6.1)))}</text>${chips(x+10,cy+60,ch,CW-20)}`,
        v.v?U.vpc(v.p,v.v):U.vpcl(v.p),`${v.v} (${v.p})\nSub-redes:\n${v.s.map(s=>s.n+(s.cidr?' · '+s.cidr:s.gw?' · gw '+s.gw:'')).join('\n')}`)});
    rg.gws.forEach(g=>{const c=(cpos[rg.r]||[]).find(c=>c.p===g.p);const gp=gpos[g.id];if(!c||!gp)return;
      edges+=`<path d="M${BX+BW} ${gp.y+gp.h/2} C${BX+BW+14} ${gp.y+gp.h/2} ${c.x-14} ${c.y+VH/2} ${c.x} ${c.y+VH/2}" class="e-gw"/>`});
    y+=bh+14});
  /* redes default e VPCs sem sub-rede */
  const tail=[];
  if(defP.length)tail.push(['Redes default (modo automático)',`${defP.length} projeto${defP.length===1?'':'s'} ainda ${defP.length===1?'tem':'têm'} a rede criada automaticamente pelo Google, com sub-redes em todas as regiões`,defP.map(([p,n])=>[p+(n?' · '+n:''),'med',U.vpc(p,'default')])]);
  if(vpcNoSub.length)tail.push(['VPCs sem sub-rede',`${vpcNoSub.length} VPC${vpcNoSub.length===1?'':'s'} sem nenhuma sub-rede no inventário (vazias ou usadas só por serviços gerenciados)`,vpcNoSub.map(v=>[v.p+' / '+v.n,'',U.vpc(v.p,v.n)])]);
  tail.forEach(([t,sub,list])=>{
    let cx=BX+4,cy=y+44,o='';
    list.forEach(([txt,cls,href])=>{const w=Math.round(Math.min(txt.length,40)*5.9+12);if(cx+w>W-24){cx=BX+4;cy+=22}o+=`<a href="${esc(href)}" target="_blank" rel="noopener"><g class="chipa"><rect x="${cx}" y="${cy}" width="${w}" height="16" rx="8" class="chip ${cls}"/><text x="${cx+6}" y="${cy+11.8}" class="chipt ${cls}">${esc(trunc(txt,40))}</text></g></a>`;cx+=w+5});
    const bh=cy-y+30;
    svg+=`<rect x="${BX-8}" y="${y}" width="${W-16-BX+8}" height="${bh}" rx="12" class="rb2"/><text x="${BX+4}" y="${y+22}" class="rh">${esc(t)}</text><text x="${BX+4}" y="${y+37}" class="cs">${esc(sub)}</text>${o}`;
    y+=bh+14});
  const H=y+4;
  pairs.forEach((pr,k)=>{const sp=sitePos[pr.s],gp=gpos[pr.gid];if(!sp||!gp)return;
    const lx=X0+4+k*5,yb=BUS+(k%6)*3,gy=gp.y+gp.h/2+((k%3)-1)*6,dn=pr.ts.filter(down).length,unk=pr.ts.every(v=>!v.s);
    edges+=`<path d="M${sp.cx+((k%5)-2)*4} ${sp.y} V${yb} H${lx} V${gy} H${BX}" class="${dn&&dn===pr.ts.length?'e-vpndown':unk?'e-peer':'e-vpn'}"><title>${esc(sites[pr.s].name)} → ${esc(gws.find(g=>g.id===pr.gid).n)}: ${pr.ts.length} ${un(pr.ts[0],pr.ts.length)}${unk?'':', '+dn+' sem tráfego'}</title></path>`});
  icGroups.forEach((g,j)=>{const k=pairs.length+j,rp=rpos[g.r];if(!rp)return;const lx=X0+4+k*5,yb=BUS+(k%6)*3;
    edges+=`<path d="M${g.cx} ${S1+SH} V${yb} H${lx} V${rp.y+rp.h/2} H${BX}" class="e-ic"/>`});
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Topologia de rede ${esc(ctx.deOrg||'')}: ${sites.length} locais externos, ${gws.length} gateways, ${nReg} regiões e ${customVpcs.length} VPCs personalizadas." xmlns="http://www.w3.org/2000/svg">${edges}${svg}</svg>`;

  /* ---------- números, destaques e legenda ---------- */
  const tunDown=VPN.filter(down);const realT=VPN.filter(v=>!v.unit);
  const ha=gws.filter(g=>g.k==='HA').length,cl=gws.filter(g=>g.k==='Clássica').length,gReal=gws.filter(g=>!g.ghost);
  const zones=N.zones||[];
  tk.innerHTML=[
   [nReg,'regiões com rede','sub',''],
   [customVpcs.length,'VPCs personalizadas','sub',''],
   [subs.length,'sub-redes','sub',''],
   [gReal.length,ctx.gwLabel||'gateways VPN','gw',''],
   realT.length?[realT.length,`túneis${tunDown.length?' · '+tunDown.length+' parados':''}`,'tun',tunDown.length?'bad':'']:null,
   [(N.routers||[]).length,'Cloud Routers','rtr',''],
   [addrIdle.length,'IPs externos parados','ip',addrIdle.length?'bad':''],
   [zones.length,'zonas DNS','dns','']
  ].filter(Boolean).map(k=>`<a href="#ttabs" data-tt="${k[2]}" class="${k[3]}"><b>${F(k[0])}</b><span>${k[1]}</span></a>`).join('');
  const single=sites.filter(s=>s.t.length===1&&!/^Outros/.test(s.name)&&!s.t[0].unit);
  const outBR=regList.flatMap(r=>r.names?r.names.map(n=>({r:n,c:Object.values(r.vpcs).filter(v=>v.reg===n).length})):[{r:r.r,c:Object.keys(r.vpcs).length}]).filter(x=>!/^southamerica/.test(x.r)).map(x=>`${REGN[x.r]||x.r} (${x.c} VPC${x.c===1?'':'s'})`);
  const ins=[];const dSites=uq(tunDown.map(v=>v._s0||v._s));
  if(realT.length)ins.push(tunDown.length?['crit',`<b>${tunDown.length} de ${realT.length} túneis VPN sem tráfego</b>: ${esc(dSites.slice(0,5).join(', '))}${dSites.length>5?'…':''}.${L0.vpnCrit?` <a href="${L0.vpnCrit}">Ver ${esc(L0.vpnCrit.replace(/^#(crit-|f-)/,''))}</a>`:''}`]:['ok',`Todos os ${realT.length} túneis VPN com tráfego.`]);
  else if(!VPN.length)ins.push(['','Nenhum túnel VPN no inventário: a nuvem não tem conexão privada com escritórios ou outras nuvens.']);
  if(ctx.extraInsights)ctx.extraInsights.forEach(x=>ins.push(x));
  if(dupN)ins.push(['crit',`<b>${dupN} ${hasCidr?'sobreposiç'+(dupN===1?'ão':'ões')+' de faixa':'faixa'+(dupN===1?'':'s')+' provavelmente repetida'+(dupN===1?'':'s')}</b> entre VPCs diferentes (ex.: ${esc(dupEx)}). Faixas sobrepostas impedem peering e roteamento entre essas redes${hasCidr?'':'; confirme as faixas no Console'}.`]);
  if(single.length)ins.push(['med',`<b>Sem redundância:</b> ${esc(single.slice(0,4).map(s=>s.name).join(', '))}${single.length>4?' e outros '+(single.length-4):''} chega${single.length===1?'':'m'} por um único túnel.`]);
  if(cl)ins.push(['med',`<b>${cl} gateway${cl===1?'':'s'} de VPN clássica</b> (uma interface, sem SLA de 99,99%). O caminho recomendado pelo Google é a HA VPN.`]);
  if(addrIdle.length)ins.push(['med',`<b>${addrIdle.length} IP${addrIdle.length===1?'':'s'} externo${addrIdle.length===1?'':'s'} reservado${addrIdle.length===1?'':'s'} sem uso</b>: ${addrIdle.length===1?'é cobrado':'são cobrados'} mesmo parado${addrIdle.length===1?'':'s'}.`]);
  if(defP.length)ins.push(['med',`<b>${defP.length} projeto${defP.length===1?'':'s'} com a rede default</b>, que abre sub-redes em todas as regiões e traz regras de firewall amplas.${L0.defaultImp?` <a href="${L0.defaultImp}">Ver ${esc(L0.defaultImp.replace(/^#(imp-|f-)/,''))}</a>`:''}`]);
  const arch=L0.arch?` (ver <a href="${L0.arch}">Arquitetura</a>)`:'';
  if(hostId)ins.push(['',`<b>Shared VPC:</b> host ${esc(hostId)} com ${svcs.length} projeto${svcs.length===1?'':'s'} de serviço${customVpcs.some(v=>v.p!==hostId)?'; as demais redes se ligam por VPC peering':''}${arch}.`]);
  else if(customVpcs.length>1)ins.push(['',`<b>Sem Shared VPC:</b> cada projeto tem sua própria VPC; a comunicação entre elas depende de peering ou VPN${arch}.`]);
  if(outBR.length)ins.push(['',`<b>Rede fora do Brasil:</b> ${esc(outBR.slice(0,4).join(', '))}${outBR.length>4?' e mais '+(outBR.length-4):''}.`]);
  if(atts.length)ins.push(['ok',`<b>Interconnect:</b> ${atts.length} VLAN${atts.length===1?'':'s'} dedicada${atts.length===1?'':'s'} (${esc(uq(atts.map(a=>a.r)).join(', '))}).`]);
  ti.innerHTML=`<ul class="tins">${ins.map(i=>`<li class="${i[0]}">${i[1]}</li>`).join('')}</ul>`;
  document.getElementById('topocap').innerHTML=(ctx.capLead||'')+`${realT.length?`<b>${sites.length}</b> ${sites.length===1?'local externo chega':'locais externos chegam'} por <b>${realT.length}</b> túne${realT.length===1?'l':'is'} em <b>${gReal.length}</b> gateway${gReal.length===1?'':'s'}${ha+cl?` (${ha} HA, ${cl} clássica${cl===1?'':'s'})`:''}. `:''}${customVpcs.length===1?'É':'São'} <b>${customVpcs.length}</b> VPC${customVpcs.length===1?' personalizada':'s personalizadas'} com <b>${subs.length}</b> sub-redes em <b>${nReg}</b> regi${nReg===1?'ão':'ões'}. As linhas tracejadas roxas ligam cada gateway à rede do mesmo projeto.`+(ctx.vpcInferred?' O inventário não informa a VPC de cada sub-rede nem a faixa completa: a VPC é deduzida pelo projeto e pelo nome, e a faixa aparece pelo endereço do gateway (ex.: gw 10.0.0.1 indica a faixa 10.0.0.x).':'');

  /* ---------- tabelas ---------- */
  const CP={h:'Projeto',f:r=>A(U.proj(r.p),r.p,'mono')};
  const st=s=>`<span class="pill ${/^(ESTABLISHED|IN_USE|READY|ACTIVE|IPSEC|UP)$/i.test(s||'')?'p-ok':s==='RESERVED'?'p-med':s?'p-crit':'p-na'}">${E(s||'—')}</span>`;
  const extTun={};VPN.forEach(v=>{const e=extByIp[v.peer];if(e)extTun[e.p+'/'+e.n]=(extTun[e.p+'/'+e.n]||0)+1});
  const TBL=[
   {id:'sub',l:'Sub-redes',n:subs.length,h:()=>searchable('Sub-redes',subs.length,table([CP,{h:ctx.vpcInferred?'VPC (deduzida)':'VPC',f:r=>r.v?A(U.vpc(r.p,r.v),r.v,'mono'):'—'},{h:'Região',f:r=>E(r.r)},{h:'Sub-rede',f:r=>A(U.sub(r),r.n,'mono')},{h:hasCidr?'Faixa (CIDR)':'Gateway',f:r=>E(r.cidr||r.gw),mono:1},{h:'Criada',f:r=>E(r.c||'')},{h:'Aponta',f:r=>dupSub.has(r)?'<span class="pill p-crit">faixa sobreposta</span>':''}],subs),(ctx.vpcInferred?'A VPC é deduzida pelo projeto e pelo nome da sub-rede. ':'')+'Sub-redes da rede default não entram nesta lista.')},
   {id:'tun',l:ctx.tunLabel||'Túneis VPN',n:VPN.length,h:()=>searchable(ctx.tunLabel||'Túneis VPN',VPN.length,table([CP,{h:'Túnel',f:r=>A(r.href||U.vpn(r.p),r.n,'mono')},{h:'Local remoto',f:r=>E(r._s0||r._s)},{h:'IP remoto',f:r=>E(r.peer||'—'),mono:1},{h:'Gateway',f:r=>E(r._g.n),mono:1},{h:'Região',f:r=>E(r.r||'')},{h:'Estado',f:r=>r.s?st(r.s):'<span class="pill p-na">não informado</span>'},{h:'Aponta',f:r=>tags(r.f)}],VPN.slice().sort((x,y)=>down(y)-down(x)||String(x.p).localeCompare(y.p))),ctx.tunNote||'')},
   {id:'gw',l:ctx.gwLabel?ctx.gwLabel[0].toUpperCase()+ctx.gwLabel.slice(1):'Gateways VPN',n:gReal.length,h:()=>searchable(ctx.gwLabel?ctx.gwLabel[0].toUpperCase()+ctx.gwLabel.slice(1):'Gateways VPN',gReal.length,table([CP,{h:'Gateway',f:r=>A(r.href||U.vpn(r.p),r.n,'mono')},{h:'Tipo',f:r=>E(kindTxt(r.k))},{h:'Região',f:r=>E(r.r)},{h:'IPs',f:r=>E((r.ips||[]).join(', ')),mono:1},{h:'Conexões',f:r=>r.t.length,num:1},{h:'Sem tráfego',f:r=>r.t.filter(down).length||'',num:1},{h:'Descrição',f:r=>E(r.d||'')}],gReal))},
   {id:'ext',l:'Gateways externos',n:(N.ext||[]).length,h:()=>searchable('Gateways externos',(N.ext||[]).length,table([CP,{h:'Nome',f:r=>A(U.extgw(r.p),r.n,'mono')},{h:'IPs do outro lado',f:r=>E((r.ips||[]).join(', ')),mono:1},{h:'Túneis ligados',f:r=>extTun[r.p+'/'+r.n]||0,num:1}],N.ext||[]),'Cadastro dos equipamentos do outro lado das VPNs HA. Os túneis são ligados pelo IP remoto.')},
   {id:'rtr',l:'Cloud Routers',n:(N.routers||[]).length,h:()=>searchable('Cloud Routers',(N.routers||[]).length,table([CP,{h:'Router',f:r=>A(U.rtr(r.p),r.n,'mono')},{h:'Região',f:r=>E(r.r)},{h:'VPC',f:r=>E(r.net||''),mono:1},{h:'Cloud NAT',f:r=>r.nat?A(U.nat(r.p),r.natName||(ctx.natSure?'Sim':'provável')):'—'},{h:'Sessões BGP',f:r=>r.bgp==null?'':r.bgp,num:1}],N.routers||[]),ctx.natSure?'':'NAT “provável”: o nome do router cita NAT ou o projeto tem IPs automáticos de NAT. Confirme no Console.')},
   {id:'ip',l:'Endereços IP',n:(N.addrs||[]).length,h:()=>{const L2=(N.addrs||[]).slice().sort((x,y)=>((y.s==='RESERVED'&&!isPriv(y.ip))-(x.s==='RESERVED'&&!isPriv(x.ip)))||String(x.p).localeCompare(y.p));return searchable('Endereços IP reservados',L2.length,table([CP,{h:'Nome',f:r=>A(U.addr(r.p),r.n,'mono')},{h:'Região',f:r=>E(r.r)},{h:'IP',f:r=>E(r.ip),mono:1},{h:'Tipo',f:r=>isPriv(r.ip)?'Interno':'Externo'},{h:'Estado',f:r=>st(r.s)},{h:'Uso',f:r=>r.nat?'NAT automático':(r.u?E(trunc(r.u,40)):(r.s==='RESERVED'&&!isPriv(r.ip)?'<b>parado, cobrado</b>':''))}],L2),'Externos com estado RESERVED estão reservados e sem uso: são cobrados.')}},
   {id:'fr',l:'Entradas (LB e VPN)',n:(N.fr||[]).length,h:()=>searchable('Regras de encaminhamento',(N.fr||[]).length,table([CP,{h:'Nome',f:r=>A(U.lb(r.p),r.n,'mono')},{h:'Região',f:r=>E(r.r)},{h:'IP',f:r=>E(r.ip),mono:1},{h:'Esquema',f:r=>E(r.sc||'')},{h:'Exposição',f:r=>r.ip?(isPriv(r.ip)?'Interna':'<b>Internet</b>'):'—'}],(N.fr||[]).slice().sort((x,y)=>(isPriv(x.ip)-isPriv(y.ip))||String(x.p).localeCompare(y.p))),'Entradas de load balancers e da VPN clássica. As de exposição Internet recebem tráfego público.')},
   {id:'conn',l:'Conectores e Interconnect',n:(N.conns||[]).length+(N.ic||[]).length,h:()=>{const L2=(N.conns||[]).map(c=>({...c,k:'Conector de VPC'})).concat((N.ic||[]).map(c=>({...c,k:c.k==='InterconnectAttachment'?'VLAN de Interconnect':c.k})));return searchable('Conectores e Interconnect',L2.length,table([CP,{h:'Nome',f:r=>A(/Interconnect|Hub|Spoke/.test(r.k)?U.att(r.p):U.conn(r.p),r.n,'mono')},{h:'Tipo',f:r=>E(r.k)},{h:'Região',f:r=>E(r.r)},{h:'Estado',f:r=>r.s?st(r.s):''}],L2))}},
   {id:'dns',l:'Zonas DNS',n:zones.length,h:()=>searchable('Zonas DNS',zones.length,table([CP,{h:'Zona',f:r=>A(U.dns(r),r.n,'mono')},{h:'Domínio',f:r=>E(r.dns),mono:1},{h:'Visibilidade',f:r=>E(r.vis||'')}],zones))}
  ].filter(t=>t.n>0);
  TopoNet.tables=TBL.map(t=>({html:t.h}));
  if(!TBL.find(t=>t.id===curTT))curTT=(TBL[0]||{}).id||'';
  tb.innerHTML=TBL.map(t=>`<button type="button" role="tab" data-tt="${t.id}" aria-selected="${t.id===curTT}">${E(t.l)}<span>${F(t.n)}</span></button>`).join('');
  const cur=TBL.find(t=>t.id===curTT);tt.innerHTML=cur?cur.h():'';
}
return {render,tables:[]};
})();

/* ---------- zoom dos diagramas (clique na imagem ou em "Ampliar") ---------- */
(function(){
  if(document.getElementById('zov'))return; /* a página já tem visualizador próprio */
  const css=`.zoomable{position:relative;cursor:zoom-in}
.zbtn{position:absolute;top:10px;right:10px;z-index:2;display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:8px;border:1px solid var(--line);background:var(--surface);color:var(--ink);font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.zbtn:hover{border-color:var(--brand);color:var(--brand)}
.zov{position:fixed;inset:0;z-index:1000;background:var(--bg);display:flex;flex-direction:column}
.zov[hidden]{display:none}
.zbar{display:flex;gap:8px;align-items:center;padding:10px 16px;border-bottom:1px solid var(--line);background:var(--surface);flex-wrap:wrap}
.zbar b{flex:1;font-size:14px;min-width:120px}
.zbar button{padding:6px 12px;border-radius:8px;border:1px solid var(--line);background:var(--surface);color:var(--ink);font:inherit;font-size:14px;font-weight:600;cursor:pointer}
.zbar button:hover{border-color:var(--brand);color:var(--brand)}
.zstage{flex:1;overflow:auto;cursor:grab;padding:24px;touch-action:pan-x pan-y pinch-zoom}
.zstage.drag{cursor:grabbing}
.zstage svg{display:block;max-width:none!important;min-width:0!important;height:auto;background:var(--surface);border-radius:12px;box-shadow:0 2px 12px rgba(0,0,0,.12);color:var(--ink)}`;
  const st0=document.createElement('style');st0.textContent=css;document.head.appendChild(st0);
  const ov=document.createElement('div');ov.className='zov';ov.id='zov';ov.hidden=true;ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label','Diagrama ampliado');
  ov.innerHTML='<div class="zbar"><b id="ztitle"></b><button type="button" data-z="-" aria-label="Diminuir">−</button><span id="zpct" style="min-width:48px;text-align:center;font-size:13px">100%</span><button type="button" data-z="+" aria-label="Aumentar">+</button><button type="button" data-z="fit">Ajustar</button><button type="button" data-z="x" aria-label="Fechar">✕ Fechar</button></div><div class="zstage" id="zstage"></div>';
  document.body.appendChild(ov);
  const st=ov.querySelector('#zstage'),pct=ov.querySelector('#zpct');let svg=null,scale=1,base=1,last=null;
  const titleOf=f=>{if(f.dataset.title)return f.dataset.title;let n=f;while(n&&n!==document.body){let p=n.previousElementSibling;while(p){if(/^H[23]$/.test(p.tagName))return p.textContent.trim();p=p.previousElementSibling}n=n.parentElement}return 'Diagrama'};
  const prep=()=>document.querySelectorAll('figure.arch').forEach(f=>{if(f.querySelector(':scope>.zbtn'))return;f.classList.add('zoomable');const b=document.createElement('button');b.type='button';b.className='zbtn';b.setAttribute('aria-label','Ampliar diagrama');b.textContent='⤢ Ampliar';f.insertBefore(b,f.firstChild)});
  const apply=()=>{if(!svg)return;const vb=svg.viewBox.baseVal;svg.style.width=(vb.width*base*scale)+'px';pct.textContent=Math.round(scale*100)+'%'};
  const fit=()=>{if(!svg)return;const vb=svg.viewBox.baseVal;base=Math.max((st.clientWidth-48)/vb.width,.2);scale=1;apply()};
  const open=f=>{const src=f.querySelector('svg:not([aria-hidden])')||f.querySelector('svg');if(!src||!src.viewBox||!src.viewBox.baseVal||!src.viewBox.baseVal.width)return;last=document.activeElement;svg=src.cloneNode(true);svg.removeAttribute('style');svg.style.fontFamily='var(--font)';st.innerHTML='';st.appendChild(svg);
    ov.querySelector('#ztitle').textContent=titleOf(f);ov.hidden=false;document.body.style.overflow='hidden';fit();ov.querySelector('[data-z="x"]').focus()};
  const close=()=>{ov.hidden=true;st.innerHTML='';svg=null;document.body.style.overflow='';if(last&&last.focus)last.focus()};
  document.addEventListener('click',e=>{const b=e.target.closest('.zbtn');if(b&&b.closest('figure')){open(b.closest('figure'));return}
    const f=e.target.closest('figure.zoomable');if(f&&!e.target.closest('a')&&e.target.closest('svg'))open(f)});
  ov.addEventListener('click',e=>{const z=e.target.closest('[data-z]');if(!z)return;const k=z.dataset.z;
    if(k==='x')close();else if(k==='fit')fit();else{scale=Math.min(5,Math.max(.25,scale*(k==='+'?1.25:.8)));apply()}});
  document.addEventListener('keydown',e=>{if(ov.hidden)return;if(e.key==='Escape')close();if(e.key==='+'||e.key==='=')ov.querySelector('[data-z="+"]').click();if(e.key==='-')ov.querySelector('[data-z="-"]').click()});
  st.addEventListener('wheel',e=>{if(!(e.ctrlKey||e.metaKey))return;e.preventDefault();scale=Math.min(5,Math.max(.25,scale*(e.deltaY<0?1.1:.9)));apply()},{passive:false});
  let d=null;st.addEventListener('pointerdown',e=>{if(e.target.closest('a')||e.pointerType==='touch')return;d={x:e.clientX,y:e.clientY,l:st.scrollLeft,t:st.scrollTop};st.classList.add('drag')});
  window.addEventListener('pointermove',e=>{if(!d)return;st.scrollLeft=d.l-(e.clientX-d.x);st.scrollTop=d.t-(e.clientY-d.y)});
  window.addEventListener('pointerup',()=>{d=null;st.classList.remove('drag')});
  window.addEventListener('resize',()=>{if(!ov.hidden)fit()});
  prep();new MutationObserver(prep).observe(document.body,{childList:true,subtree:false});
})();
