(function(){try{
 const SRC='<!doctype html>\n'+document.documentElement.outerHTML;
 const btn=document.getElementById('dlhtml');if(!btn)return;
 const R=window.__RECST;
 if(window.__STATIC||!R||R.fail){const r=btn.closest('.dlrow');if(r)r.remove();return}
 let DL;const msg=document.getElementById('dlmsg');
 const upd=()=>{btn.disabled=!R.n};
 setInterval(upd,1500);upd();
 const SHIM=`(function(){const D=__D__,Cc=__C__;window.__STATIC=true;
const snap=(ex,d,id)=>({exists:ex,id:id,data:()=>d});
const colObj=p=>{const L=(Cc[p]||[]).map(x=>snap(true,x.data,x.id));const s={docs:L,size:L.length,empty:!L.length,forEach:f=>L.forEach(f)};
 const o={};['where','orderBy','limit','startAfter','endBefore'].forEach(k=>o[k]=()=>o);
 o.onSnapshot=f=>{setTimeout(()=>f(s),0);return()=>{}};o.get=async()=>s;o.doc=docObj;return o};
const docObj=p=>{const d=D[p],s=snap(!!(d&&d.exists),d&&d.exists?d.data:null,p.split('/').pop());
 const no=async()=>{throw{code:'not_granted'}};
 return{onSnapshot:f=>{setTimeout(()=>f(s),0);return()=>{}},get:async()=>s,set:no,update:no,delete:no}};
const db={doc:docObj,collection:colObj};
const dl={save:async({filename,data})=>{const b=data instanceof Blob?data:new Blob([data]);const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}};
window.claude={use:async n=>n==='db'?db:n==='downloads'?dl:n==='user'?{isOwner:async()=>false,canEdit:()=>false}:null};
document.addEventListener('DOMContentLoaded',()=>{const b=document.createElement('div');b.setAttribute('role','note');b.style.cssText='position:sticky;top:0;z-index:50;background:#fff7e0;color:#5a4300;border-bottom:1px solid #e8d49a;padding:8px 16px;font:14px/1.4 system-ui,sans-serif';b.textContent='Cópia estática gerada em __DATE__ a partir do painel online. Os dados não se atualizam e os botões de nova coleta não funcionam aqui.';document.body.insertBefore(b,document.body.firstChild)});
})();`;
 const esc=s=>s.replace(/<\//g,'<\\/');
 btn.addEventListener('click',async()=>{
  btn.disabled=true;if(msg)msg.textContent='Gerando o arquivo…';
  try{
   if(DL===undefined)DL=await (window.claude&&window.claude.use('downloads').catch(()=>null))||null;
   if(!DL){if(msg)msg.textContent='Baixar arquivo não está disponível nesta página.';return}
   const d=new Date(),p=n=>String(n).padStart(2,'0'),ds=`${p(d.getDate())}/${p(d.getMonth()+1)}/${d.getFullYear()}`,fs=`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;
   const shim='<script id="__rec">'+SHIM.replace('__D__',()=>esc(JSON.stringify(R.docs))).replace('__C__',()=>esc(JSON.stringify(R.cols))).replace('__DATE__',ds)+'<\/script>';
   let h=SRC.replace(/<script id="__rec">[\s\S]*?<\/script>/,()=>shim).replace(/<script id="__cap">[\s\S]*?<\/script>/,'').replace(/<div class="dlrow"[\s\S]*?<\/div>/,'');
   if(!h.includes('window.__STATIC=true'))throw new Error('shim');
   const name=(document.title||'Assessment').replace(/[^\p{L}\p{N} ._-]+/gu,'').trim().replace(/\s+/g,'_')||'Assessment';
   await DL.save({filename:`${name}_${fs}.html`,data:new Blob([h],{type:'text/html'})});
   if(msg)msg.textContent='Arquivo pronto.';
  }catch(e){console.error(e);if(msg)msg.textContent='Não foi possível gerar o arquivo agora.'}
  finally{btn.disabled=false}
 });
}catch(e){console.error(e)}})();
