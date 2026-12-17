(function(){try{
 const C=window.claude;if(!C||typeof C.use!=='function'||window.__RECST)return;
 const R=window.__RECST={docs:{},cols:{},n:0};const orig=C.use.bind(C);
 const recD=(p,s)=>{try{R.docs[p]={exists:!!s.exists,data:s.exists?s.data():null};R.n++}catch(e){}};
 const recC=(p,s)=>{try{R.cols[p]=s.docs.map(d=>({id:d.id,data:d.data()}));R.n++}catch(e){}};
 const cp=(o,ov)=>{const w={};for(const k in o){const v=o[k];w[k]=typeof v==='function'?v.bind(o):v}return Object.assign(w,ov||{})};
 const wrap=(p,o,rec)=>{const w=cp(o);
  if(typeof o.onSnapshot==='function')w.onSnapshot=(cb,...r)=>o.onSnapshot(s=>{rec(p,s);return cb(s)},...r);
  if(typeof o.get==='function')w.get=(...a)=>o.get(...a).then(s=>{rec(p,s);return s});
  for(const k of ['where','orderBy','limit','startAfter','startAt','endAt','endBefore'])if(typeof o[k]==='function')w[k]=(...a)=>{const x=o[k](...a);return x&&typeof x==='object'&&typeof x.onSnapshot==='function'?wrap(p,x,rec):x};
  return w};
 const wdb=db=>cp(db,{doc:p=>wrap(p,db.doc(p),recD),collection:p=>wrap(p,db.collection(p),recC)});
 const nu=async function(n,...a){const r=await orig(n,...a);return n==='db'&&r?wdb(r):r};
 try{C.use=nu}catch(e){}
 if(C.use!==nu){try{Object.defineProperty(C,'use',{value:nu,configurable:true,writable:true})}catch(e){}}
 if(C.use!==nu)window.__RECST.fail=true;
}catch(e){}})();
