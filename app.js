(function(){
'use strict';
var $=function(s){return document.querySelector(s)};
var T={
  N:{name:'Norte',floors:14,z:[['Oeste','ala oeste',2],['Asc.','ascensores',1],['Esc.','escaleras',1],['Este','ala este',2]]},
  S:{name:'Sur',floors:17,z:[['Ascensores','ascensores',2],['Escaleras','escaleras',2]]},
  C:{name:'Comunes',floors:0,z:[]},
  E:{name:'Estacionamiento',floors:0,z:[]}
};
Object.keys(T).forEach(function(k){var t=T[k];t.zoneOf=[];t.z.forEach(function(z){for(var i=0;i<z[2];i++)t.zoneOf.push(z[1])});t.n=t.zoneOf.length});
var W=[18,24,36],EW=[60,100];
var PIECES=[];
W.forEach(function(w){PIECES.push(['D'+w,'Driver '+w+' W'])});
W.forEach(function(w){PIECES.push(['K'+w,'Lámpara '+w+' W con driver'])});
W.forEach(function(w){PIECES.push(['L'+w,'Lámpara '+w+' W sin driver'])});
PIECES.push(['B60','Bombillo E27 60 W'],['B100','Bombillo E27 100 W'],['T8','Tubo LED T8 120 cm'],['SE27','Sócate E27'],['ST8','Sócate T8'],['EM','Lámpara de emergencia']);
var PNAME={};PIECES.forEach(function(p){PNAME[p[0]]=p[1]});
// Catálogo de modelos: lo administra la app (meta/modelos). Cada modelo es una unidad completa,
// con driver opcional en paneles y en "otro".
var FAM=[['panel','Panel','Paneles'],['vap','Vapoleta','Vapoletas'],['ref','Reflector','Reflectores'],['otro','Otro','Otros'],['em','Emergencia','Emergencias']];
var FNAME={},FPL={};FAM.forEach(function(x){FNAME[x[0]]=x[1];FPL[x[0]]=x[2]});
var MAXM=100,RE_MID=/^[a-z0-9]{3,10}$/,RE_PIECE=/^(D\d{1,3}|K\d\d|L\d\d|B\d{2,3}|T8|SE27|ST8|EM|M[a-z0-9]{3,10})$/;
var ST=['Ok','Falla','Intermitente','Baja luminosidad'],STL=['ok','falla','intermitente','baja luminosidad'],STORD=[0,1,3,2];
var VIEWS=['pasillos','insumos','historial','modelos','personas'];
var GROUPS=['N','S','C','E'];
var GSHORT={N:'Torre Norte',S:'Torre Sur',C:'Comunes',E:'Estacionamiento'};
// Zonas del resumen de insumos. Las áreas de cada torre (PB y cuartos) cuentan para su torre.
var ZNAME={N:'Torre Norte',S:'Torre Sur',C:'Áreas comunes',E:'Estacionamiento'},ZSHORT={N:'Norte',S:'Sur',C:'Com.',E:'Estac.'};
var TAREAS=[['pb','PB'],['bas','Cuarto de basura'],['ele','Cuarto eléctrico'],['bom','Cuarto de bombas']];
var AREAS={N:TAREAS,S:TAREAS,C:[['ent','Entrada principal'],['pasc','Pasillo central (centro)'],['pasn','Pasillo central (ala norte)'],['pass','Pasillo central (ala sur)'],['patc','Patio central'],['patt','Patio trasero'],['sal','Salón de fiestas']],E:[['ram','Rampa de entrada/salida']]};
var ANAME={pas:'Pasillo central'};GROUPS.forEach(function(g){AREAS[g].forEach(function(a){ANAME[a[0]]=a[1]})});
// Estacionamiento: tres secciones con niveles numerados desde la entrada (nivel 1) hacia abajo.
var PSEC=[['n','Sección Norte','Norte'],['c','Sección Centro','Centro'],['s','Sección Sur','Sur']];
var PNAMES={n:'Sección Norte',c:'Sección Centro',s:'Sección Sur'};
var PLEV=18,PLEV_MAX=30;
// Qué se cambia en una falla de T8 o E27: p = tubo o bombillo, s = sócate, a = ambos.
var RPOPT=['p','s','a'];
var TNAME={T8:'lámpara T8',E27:'bombillo E27',EM:'lámpara de emergencia',P:'panel'};
var BOLT='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="currentColor"/></svg>';
var MIG=[['ent','ent','Entrada principal'],['pas','pasc','Pasillo central (centro)']];
var ROLES=[['admin','Administra personas y registra'],['editor','Registra lámparas'],['lector','Solo consulta']];
var MAXA=60;
var S={tower:'N',psec:'n',emEdit:false,plev:{n:PLEV,c:PLEV,s:PLEV},plevRm:null,view:'pasillos',floors:{},legacy:{},stock:{},logs:{},loaded:false,slow:false,err:false,ro:false,local:false,uid:null,sheet:null,admin:false,people:[],pRm:null,
  models:[],mloaded:false,mf:null,mErr:'',mRm:null};
var db=null,user=null,people=null,me='',pend={},busy={},stkFrom={},stkT={},lastLamp=null,histRun=0,toastT=null,rep={key:'',file:null,canvas:null},repT=null;

try{S.insV=localStorage.getItem('insV')==='z'?'z':'t'}catch(e){}
try{var tw=localStorage.getItem('torre');if(GROUPS.indexOf(tw)>=0)S.tower=tw;var psv=localStorage.getItem('psec');if(/^[ncsr]$/.test(psv||''))S.psec=psv}catch(e){}
function gName(k){return k==='C'?'Áreas compartidas':k==='E'?'Estacionamiento':'Torre '+T[k].name}
function isArea(k,f){return!!AREAS[k]&&AREAS[k].some(function(a){return a[0]===f})}
function pad(n){return(n<10?'0':'')+n}
function cap(s){return s.charAt(0).toUpperCase()+s.slice(1)}
function isLevel(f){return typeof f==='string'&&/^[ncs]\d\d$/.test(f)}
function isEmRow(f){return typeof f==='string'&&/^e\d\d$/.test(f)}
function levels(sec){var a=[];for(var v=1;v<=S.plev[sec];v++)a.push(sec+pad(v));return a}
function clone(x){return JSON.parse(JSON.stringify(x))}

function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fid(k,f){return typeof f==='number'?k+pad(f):k+'-'+f}
function okSt(x){return x===1||x===2||x===3?x:0}
function blank(k){var a=[];for(var i=0;i<T[k].n;i++)a.push({w:0,d:null,st:0});return a}
function clean(x){x=x||{};return{w:W.indexOf(x.w)>=0?x.w:0,d:x.d===true?true:x.d===false?false:null,st:okSt(x.st)}}
function cleanAny(x){
  x=x||{};
  if(x.t==='T8')return{t:'T8',tu:[0,1].map(function(j){var u=(Array.isArray(x.tu)&&x.tu[j])||{};return{st:okSt(u.st),rp:RPOPT.indexOf(u.rp)>=0?u.rp:'p'}})};
  if(x.t==='E27')return{t:'E27',w:EW.indexOf(x.w)>=0?x.w:0,st:okSt(x.st),rp:RPOPT.indexOf(x.rp)>=0?x.rp:'p'};
  if(x.t==='EM')return{t:'EM',st:okSt(x.st)};
  if(x.t==='M'&&typeof x.m==='string'&&RE_MID.test(x.m))return{t:'M',m:x.m,st:okSt(x.st)};
  return clean(x);
}
// Los pisos de las torres aceptan paneles genéricos o modelos del catálogo.
function norm(k,raw){var arr=raw&&Array.isArray(raw.l)?raw.l:[];return blank(k).map(function(b,i){var x=arr[i];return x&&x.t==='M'?cleanAny(x):clean(x)})}
/* ---- catálogo de modelos ---- */
function famDrv(f){return f==='panel'||f==='otro'}
function cleanName(s){return typeof s==='string'?s.replace(/[\u0000-\u001f\u007f]/g,'').replace(/\s+/g,' ').trim().slice(0,40):''}
function cleanModel(x){
  x=x||{};
  if(typeof x.id!=='string'||!RE_MID.test(x.id))return null;
  var n=cleanName(x.n);if(!n)return null;
  var f=FNAME[x.f]?x.f:'otro',w=Math.floor(+x.w);w=w>=1&&w<=500?w:0;
  return{id:x.id,n:n,f:f,w:w,d:famDrv(f)&&w>0&&x.d===true,on:x.on!==false};
}
function model(id){for(var i=0;i<S.models.length;i++)if(S.models[i].id===id)return S.models[i];return null}
function modelOf(l){return l&&l.t==='M'?model(l.m):null}
function isEmLamp(l){var m=modelOf(l);return l.t==='EM'||!!(m&&m.f==='em')}
// Lámparas que pueden cambiar de modelo entre sí: paneles genéricos y modelos que no son de emergencia.
function convertible(l){return!l.t||(l.t==='M'&&!isEmLamp(l))}
function normName(s){return String(s).toLowerCase().replace(/[\s\-_.\/]/g,'')}
function ruleText(m){
  if(m.d)return'Falla o intermitencia pide el driver de '+m.w+' W. Baja luminosidad pide la lámpara completa.';
  return'Cualquier novedad pide '+(m.f==='ref'?'un reflector completo nuevo':'la unidad completa')+'.';
}
function pname(k){
  if(PNAME[k])return PNAME[k];
  if(/^D\d{1,3}$/.test(k))return'Driver '+k.slice(1)+' W';
  if(k.charAt(0)==='M'){var m=model(k.slice(1));return m?m.n:''}
  return'';
}
function allPieces(){
  var a=PIECES.map(function(p){return p[0]}),seen={};
  a.forEach(function(k){seen[k]=1});
  S.models.forEach(function(m){
    if(m.d&&!seen['D'+m.w]){seen['D'+m.w]=1;a.push('D'+m.w)}
    seen['M'+m.id]=1;a.push('M'+m.id);
  });
  return a;
}
function modelUse(){
  var u={};
  GROUPS.forEach(function(k){places(k).forEach(function(f){lamps(k,f).forEach(function(l){if(l.t==='M')u[l.m]=(u[l.m]||0)+1})})});
  return u;
}
function normList(raw){var arr=raw&&Array.isArray(raw.l)?raw.l:[];return arr.slice(0,MAXA).map(cleanAny)}
function lamps(k,f){return S.floors[fid(k,f)]||(typeof f==='number'?blank(k):[])}
function places(k){
  var a=[],f;
  for(f=1;f<=T[k].floors;f++)a.push(f);
  for(f=1;f<=T[k].floors;f++)a.push('e'+pad(f));
  if(k==='E')PSEC.forEach(function(p){a=a.concat(levels(p[0]))});
  AREAS[k].forEach(function(x){a.push(x[0])});
  return a;
}
// Lugares que cubre un filtro: torre completa, una sección del estacionamiento, un piso (con su fila de emergencia) o un área.
function placesFor(k,f){
  if(!f)return places(k);
  if(k==='E'&&/^[ncs]$/.test(f))return levels(f);
  if(typeof f==='number')return[f,'e'+pad(f)];
  return[f];
}
function validPlace(k,f){
  var t=T[k];if(!t)return false;
  if(typeof f==='number')return Number.isInteger(f)&&f>=1&&f<=t.floors;
  if(typeof f!=='string')return false;
  if(isEmRow(f)){var e=+f.slice(1);return e>=1&&e<=t.floors}
  if(isLevel(f)){var v=+f.slice(1);return k==='E'&&v>=1&&v<=PLEV_MAX}
  return isArea(k,f);
}
function placeName(f){
  if(typeof f==='number')return'piso '+f;
  if(isEmRow(f))return'piso '+(+f.slice(1))+', emergencias';
  if(isLevel(f))return PNAMES[f.charAt(0)].toLowerCase()+', nivel '+(+f.slice(1));
  if(/^[ncs]$/.test(f))return PNAMES[f].toLowerCase();
  if(f==='pb')return'PB';
  if(f==='ram')return'rampa';
  return ANAME[f].toLowerCase();
}
function placeCap(f){return cap(placeName(f))}
function lampName(k,f,i){return'L'+(i+1)+(typeof f==='number'?' '+T[k].zoneOf[i]:'')}
function piece(l){return l.w&&l.d!==null?(l.d?'D':'L')+l.w:null}
function lampSt(l){
  if(l.t!=='T8')return l.st;
  var a=l.tu[0].st,b=l.tu[1].st;
  if(a===1||b===1)return 1;if(a===2||b===2)return 2;if(a===3||b===3)return 3;return 0;
}
function typeText(l){
  if(l.t==='T8')return'T8 de dos tubos';
  if(l.t==='E27')return'bombillo E27 '+(l.w?l.w+' W':'potencia por confirmar');
  if(l.t==='EM')return'lámpara de emergencia';
  if(l.t==='M'){var m=modelOf(l);return m?m.n+(m.w&&m.n.indexOf(String(m.w))<0?', '+m.w+' W':''):'modelo no disponible'}
  if(!l.w&&l.d===null)return'tipo por confirmar';
  return(l.w?l.w+' W':'potencia por confirmar')+(l.d===null?', driver por confirmar':l.d?' con driver':' sin driver');
}
function untyped(l){return l.t==='E27'?!l.w:l.t==='M'?S.mloaded&&!modelOf(l):(!l.t&&!piece(l))}
function partsFor(rp,main,sock){return rp==='s'?[sock]:rp==='a'?[main,sock]:[main]}
// Piezas que pide una lámpara con novedad. u cuenta las que no se pueden pedir por falta de tipo.
// Baja luminosidad cambia la fuente de luz: lámpara completa en paneles, tubo en T8, bombillo en E27.
function needsOf(l){
  var o={p:[],u:0};
  if(l.t==='T8'){l.tu.forEach(function(u){if(u.st)o.p=o.p.concat(u.st===3?['T8']:partsFor(u.rp,'T8','ST8'))});return o}
  if(!l.st)return o;
  if(l.t==='E27'){var b=l.w?'B'+l.w:null;(l.st===3?[b]:partsFor(l.rp,b,'SE27')).forEach(function(x){if(x)o.p.push(x);else o.u++});return o}
  if(l.t==='EM'){o.p.push('EM');return o}
  if(l.t==='M'){var m=modelOf(l);if(!m)o.u++;else o.p.push(m.d&&l.st!==3?'D'+m.w:'M'+m.id);return o}
  if(!piece(l)){o.u++;return o}
  o.p.push(l.d?(l.st===3?'K':'D')+l.w:'L'+l.w);
  return o;
}
function issueText(l){
  if(l.t==='T8')return l.tu.map(function(u,j){return u.st?'tubo '+(j+1)+' '+STL[u.st]:''}).filter(Boolean).join(', ')+' (T8)';
  return STL[l.st]+' ('+typeText(l)+')';
}
function now(){return new Date().toLocaleString('es',{dateStyle:'short',timeStyle:'short'})}
function fmt(ts){return new Date(ts).toLocaleString('es',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}
function toast(m){var t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(function(){t.hidden=true},3200)}

/* ---- escritura: una a la vez por documento, la mas reciente gana ---- */
function write(path,data){
  if(!db||S.ro)return;
  pend[path]=data;
  if(busy[path])return;
  busy[path]=true;
  (async function(){
    while(pend[path]){
      var d=pend[path];delete pend[path];
      try{await db.doc(path).set(d)}
      catch(e){
        if(e&&e.code==='unavailable'){
          await new Promise(function(r){setTimeout(r,700+Math.random()*600)});
          try{await db.doc(path).set(d)}catch(e2){writeErr(e2)}
        }else writeErr(e);
      }
    }
    busy[path]=false;
  })();
}
function writeErr(e){
  var c=e&&e.code;
  if(c==='invalid_argument'||c==='not_granted'||c==='revoked'){S.ro=true;render()}
  else if(c==='quota_exceeded')toast('El almacenamiento está lleno. No se guardó el cambio.');
  else toast('No se guardó el último cambio. Revisa la conexión.');
}
function setFloor(k,f,arr){S.floors[fid(k,f)]=arr;write('floors/'+fid(k,f),{l:arr})}
function writeStock(){
  var o={};PIECES.forEach(function(p){o[p[0]]=0});
  Object.keys(S.stock).forEach(function(k){if(RE_PIECE.test(k)&&(S.stock[k]||0)>0)o[k]=S.stock[k]});
  write('meta/stock',o);
}
function writeModels(){write('meta/modelos',{m:S.models.map(function(m){return{id:m.id,n:m.n,f:m.f,w:m.w,d:m.d,on:m.on}})})}
function writePlev(){write('meta/parking',{n:S.plev.n,c:S.plev.c,s:S.plev.s})}
function takeStock(ps){
  var o=Object.assign({},S.stock),got=[];
  ps.forEach(function(p){if((o[p]||0)>0){o[p]--;got.push(p)}});
  if(got.length){S.stock=o;writeStock()}
  return got;
}
function addLog(ev){
  ev.ts=Date.now();ev.by=S.uid;
  var d=new Date(ev.ts),m=d.getFullYear()+'-'+(d.getMonth()<9?'0':'')+(d.getMonth()+1);
  var arr=(S.logs[m]||[]).concat([ev]).slice(-1500);
  S.logs[m]=arr;write('log/'+m,{m:m,ev:arr});
}

/* ---- calculos ---- */
function statsP(k,pl){
  var o={n:0,st:[0,0,0,0],w:{0:0,18:0,24:0,36:0},dy:0,dn:0,du:0,unc:0,ty:{T8:0,E60:0,E100:0,E0:0,EM:0},mod:{},issues:[]};
  pl.forEach(function(p){lamps(k,p).forEach(function(l,i){
    var s=lampSt(l);o.n++;o.st[s]++;
    if(!l.t){o.w[l.w]++;if(l.d===null)o.du++;else if(l.d)o.dy++;else o.dn++}
    else if(l.t==='M')o.mod[l.m]=(o.mod[l.m]||0)+1;
    else if(l.t==='E27')o.ty['E'+(l.w||0)]++;
    else o.ty[l.t]++;
    if(untyped(l))o.unc++;
    if(s)o.issues.push({f:p,i:i,l:l});
  })});
  o.panels=o.dy+o.dn+o.du;
  return o;
}
function stats(k,f){return statsP(k,placesFor(k,f))}
function need(){
  var req={},unk=0,ps=allPieces(),byG={};ps.forEach(function(p){req[p]=0});
  GROUPS.forEach(function(k){var z=byG[k]={};places(k).forEach(function(f){lamps(k,f).forEach(function(l){var r=needsOf(l);r.p.forEach(function(p){if(!(p in req)){req[p]=0;ps.push(p)}req[p]++;z[p]=(z[p]||0)+1});unk+=r.u})})});
  var tot=0;ps.forEach(function(p){tot+=Math.max(0,req[p]-(S.stock[p]||0))});
  return{req:req,unk:unk,tot:tot,ps:ps,byG:byG};
}
function subRows(k){
  if(k==='E')return PSEC.map(function(p){return{name:p[1],pl:levels(p[0])}}).concat([{name:'Rampa',pl:['ram']}]);
  var r=[],fl=[],em=[];
  for(var f=1;f<=T[k].floors;f++){fl.push(f);em.push('e'+pad(f))}
  if(fl.length){r.push({name:'Pisos',pl:fl});r.push({name:'Emergencias de pisos',pl:em})}
  AREAS[k].forEach(function(a){r.push({name:a[1],pl:[a[0]]})});
  return r;
}
function distList(s){
  var w=W.filter(function(x){return s.w[x]}).map(function(x){return x+' W: '+s.w[x]});
  if(s.w[0])w.push('potencia por confirmar: '+s.w[0]);
  if(s.ty.T8)w.push('T8: '+s.ty.T8);
  if(s.ty.E60)w.push('E27 60 W: '+s.ty.E60);
  if(s.ty.E100)w.push('E27 100 W: '+s.ty.E100);
  if(s.ty.E0)w.push('E27 sin potencia: '+s.ty.E0);
  if(s.ty.EM)w.push('emergencia: '+s.ty.EM);
  Object.keys(s.mod).forEach(function(id){var m=model(id);w.push((m?m.n:'modelo no disponible')+': '+s.mod[id])});
  return w;
}
function bul(a){return a.map(function(x){return'• '+x}).join('\n')+'\n'}
// Resumen: falla e intermitente cuentan como apagadas; baja luz alumbra pero se reemplaza.
function sumParts(st){
  var p=[];
  if(st[1])p.push(st[1]+' por falla');
  if(st[2])p.push(plural(st[2],'intermitente','intermitentes'));
  if(st[3])p.push(st[3]+' por baja luminosidad');
  return p.length>1?p.slice(0,-1).join(', ')+' y '+p[p.length-1]:(p[0]||'');
}
function onOf(st,n){return n-st[1]-st[2]}
function sumLine(st,n){
  if(!n)return'';
  var r=st[1]+st[2]+st[3],on=onOf(st,n);
  if(!r)return'Todas las lámparas están ok: '+n+' de '+n+' encendidas.';
  return plural(r,'lámpara a reemplazar','lámparas a reemplazar')+': '+sumParts(st)+'. Encendidas: '+on+' de '+n+' ('+Math.round(on*100/n)+'%).';
}
function statusMsg(scope,floor){
  var ks=scope==='A'?GROUPS:[scope];
  var t='*Status de iluminación*\n'+now()+'\n',rd=reportData(scope,floor);
  if(rd.n)t+='\n*Resumen:* '+sumLine(rd.st,rd.n)+'\n';
  ks.forEach(function(k){
    var f=ks.length===1&&floor?floor:0,s=stats(k,f);
    if(scope==='A'&&!s.n)return;
    t+='\n*'+gName(k)+(f?', '+placeName(f):'')+'* ('+s.n+(s.n===1?' lámpara':' lámparas')+')\n';
    if(!s.n){t+='Sin lámparas registradas.\n';return}
    t+='Ok '+s.st[0]+' | Falla '+s.st[1]+' | Baja luminosidad '+s.st[3]+' | Intermitente '+s.st[2]+'\n';
    t+='Distribución:\n'+bul(distList(s));
    if(s.panels){var d=[];if(s.dy)d.push('con driver: '+s.dy);if(s.dn)d.push('sin driver: '+s.dn);if(s.du)d.push('por confirmar: '+s.du);t+='Drivers:\n'+bul(d)}
    if(!f){
      var ar=subRows(k).map(function(r){return{n:r.name,c:statsP(k,r.pl).n}}).filter(function(a){return a.c});
      if(ar.length)t+='Por área:\n'+bul(ar.map(function(a){return a.n+': '+a.c}));
    }
    if(s.issues.length){
      t+='Novedades:\n';
      s.issues.forEach(function(x){t+='• '+placeCap(x.f)+', '+lampName(k,x.f,x.i)+': '+issueText(x.l)+'\n'});
    }else t+='Sin novedades.\n';
  });
  if(scope==='A'&&t.indexOf('\n*',4)<0)t+='\nSin lámparas registradas.';
  return t.trim();
}
function insMsg(nd){
  var t='*Solicitud de insumos de iluminación*\n'+now()+'\n\n',used=false;
  nd.ps.forEach(function(p){var st=S.stock[p]||0,ped=Math.max(0,nd.req[p]-st);if(nd.req[p]&&st)used=true;if(ped)t+=pname(p)+': '+ped+'\n'});
  if(!nd.tot)t+='Sin requerimientos por ahora.\n';
  else t+='\nTotal a pedir: '+nd.tot+(nd.tot===1?' pieza':' piezas')+'\n';
  if(used)t+='Ya se descontó lo que hay en bodega.\n';
  if(nd.unk)t+='Pendiente: '+nd.unk+(nd.unk===1?' lámpara con novedad sin tipo confirmado.':' lámparas con novedad sin tipo confirmado.')+'\n';
  var zl=GROUPS.map(function(k){
    var z=nd.byG[k],n=0,parts=nd.ps.filter(function(p){return z[p]}).map(function(p){n+=z[p];return pname(p)+': '+z[p]});
    return n?'*'+ZNAME[k]+'* ('+plural(n,'pieza','piezas')+')\n'+bul(parts):'';
  }).filter(Boolean);
  if(zl.length)t+='\n*Requerido por zona*\n'+zl.join('\n');
  return t.trim();
}
function waUrl(m){return'https://wa.me/?text='+encodeURIComponent(m)}

/* ---- reporte en imagen ---- */
function plural(n,a,b){return n+' '+(n===1?a:b)}
function reportData(scope,floor){
  var rows=[],agg={},ok=0,n=0,st=[0,0,0,0];
  function add(name,k,pl){
    var s=statsP(k,pl);if(!s.n)return;
    rows.push({name:name,n:s.n,st:s.st});ok+=s.st[0];n+=s.n;s.st.forEach(function(v,i){st[i]+=v});
    s.issues.forEach(function(x){
      var key=k+'|'+x.f,a=agg[key]||(agg[key]={name:GSHORT[k]+', '+placeName(x.f),c:[0,0,0,0],n:0});
      a.c[lampSt(x.l)]++;a.n++;
    });
  }
  if(scope==='A')GROUPS.forEach(function(k){add(GSHORT[k],k,places(k))});
  else if(floor)add(cap(placeName(floor)),scope,placesFor(scope,floor));
  else subRows(scope).forEach(function(r){add(r.name,scope,r.pl)});
  var list=Object.keys(agg).map(function(k){var a=agg[k],p=[];
    if(a.c[1])p.push(plural(a.c[1],'falla','fallas'));
    if(a.c[3])p.push(a.c[3]+' baja luz');
    if(a.c[2])p.push(plural(a.c[2],'intermitente','intermitentes'));
    return{n:a.n,txt:a.name+': '+p.join(', ')}}).sort(function(x,y){return y.n-x.n});
  return{rows:rows,ok:ok,n:n,st:st,list:list,title:scope==='A'?'Todas las áreas':gName(scope)+(floor?', '+placeName(floor):''),zone:scope==='A'?'Todas las áreas':gName(scope),part:floor?cap(placeName(floor)):''};
}
function rr(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function wrapText(ctx,txt,max){
  var words=txt.split(' '),lines=[],cur='';
  words.forEach(function(w){var t=cur?cur+' '+w:w;if(ctx.measureText(t).width>max&&cur){lines.push(cur);cur=w}else cur=t});
  if(cur)lines.push(cur);
  return lines;
}
var TXC={bad:'#b83232',warn:'#94650a',low:'#5b43b0',ok:'#2f9e6a',mu:'#566473'};
// Novedades de un conjunto de estados, como segmentos [texto, color].
function cntParts(st){
  var a=[];
  if(st[1])a.push([plural(st[1],'falla','fallas'),TXC.bad]);
  if(st[2])a.push([plural(st[2],'intermitente','intermitentes'),TXC.warn]);
  if(st[3])a.push([st[3]+' baja luz',TXC.low]);
  return a;
}
// Dibuja los segmentos alineados a la derecha en una línea, separados por un punto medio.
function drawCnt(ctx,st,xr,y,okTxt){
  var a=cntParts(st);ctx.textAlign='left';
  if(!a.length){ctx.fillStyle=TXC.ok;ctx.textAlign='right';ctx.fillText(okTxt,xr,y);ctx.textAlign='left';return}
  var sep='  ·  ',w=0;a.forEach(function(p,i){w+=ctx.measureText(p[0]).width+(i?ctx.measureText(sep).width:0)});
  var x=xr-w;
  a.forEach(function(p,i){if(i){ctx.fillStyle=TXC.mu;ctx.fillText(sep,x,y);x+=ctx.measureText(sep).width}ctx.fillStyle=p[1];ctx.fillText(p[0],x,y);x+=ctx.measureText(p[0]).width});
}
// Porcentaje de encendidas arriba a la derecha.
function drawPct(ctx,o,y,st,n){
  var on=onOf(st,n),pct=n?Math.round(on*100/n):0;
  ctx.textAlign='right';ctx.fillStyle=pct>=90?o.C.ok:pct>=75?o.C.warn:o.C.bad;ctx.font='600 100px '+o.FD;ctx.fillText(n?pct+'%':'-',o.Wd-o.P,y+96);
  ctx.fillStyle=o.C.mu;ctx.font='400 28px '+o.FB;ctx.fillText(n?'encendidas, '+on+' de '+n:'sin lámparas',o.Wd-o.P,y+140);
  ctx.textAlign='left';
}
// Casillas por estado, frase de resumen y nota. Con dry solo calcula el alto.
function drawHead(ctx,o,y,st,n,dry){
  var P=o.P,Wd=o.Wd,gap=16,tw=(Wd-2*P-3*gap)/4,th=118,r=st[1]+st[2]+st[3];
  ctx.font='400 30px '+o.FB;
  var lines=n?wrapText(ctx,r?plural(r,'lámpara a reemplazar','lámparas a reemplazar')+': '+sumParts(st)+'.':'Todas las lámparas están ok.',Wd-2*P):[];
  ctx.font='400 24px '+o.FB;
  var note=n&&r?wrapText(ctx,'Encendidas: sin falla ni intermitencia. La baja luz alumbra, pero se reemplaza.',Wd-2*P):[];
  var h=th+(lines.length?20+lines.length*42:0)+(note.length?6+note.length*32:0)+30;
  if(dry)return h;
  [[1,'Falla (apagada)','#fbe3e1','#a32d2d'],[2,'Intermitente','#fbefd2','#85590a'],[3,'Baja luz','#ebe4fb','#3c3489'],[0,'Ok','#dff3e8','#0f6e56']].forEach(function(t,i){
    var x=P+i*(tw+gap),z=!st[t[0]];
    ctx.fillStyle=z?'#f1efe8':t[2];rr(ctx,x,y,tw,th,16);ctx.fill();
    ctx.fillStyle=z?'#9a998f':t[3];ctx.textAlign='center';
    ctx.font='600 62px '+o.FD;ctx.fillText(String(st[t[0]]),x+tw/2,y+70);
    ctx.font='500 25px '+o.FB;ctx.fillText(t[1],x+tw/2,y+104);
  });
  ctx.textAlign='left';var yy=y+th;
  if(lines.length){yy+=20;ctx.font='500 30px '+o.FB;ctx.fillStyle=o.C.fg;lines.forEach(function(t){yy+=42;ctx.fillText(t,P,yy-10)})}
  if(note.length){yy+=6;ctx.font='400 24px '+o.FB;ctx.fillStyle=o.C.mu;note.forEach(function(t){yy+=32;ctx.fillText(t,P,yy-8)})}
  return h;
}
function drawZone(ctx,o,y,d,sub){
  var max=o.Wd-2*o.P-340,fs=54;
  ctx.textAlign='left';ctx.fillStyle=o.C.fg;
  do{ctx.font='700 '+fs+'px '+o.FD;fs-=2}while(ctx.measureText(d.zone).width>max&&fs>30);
  ctx.fillText(d.zone,o.P,y+118);
  var w=ctx.measureText(d.zone).width;ctx.fillRect(o.P,y+128,w,4);
  ctx.fillStyle=o.C.mu;ctx.font='400 30px '+o.FB;ctx.fillText(sub+' · '+now(),o.P,y+176);
}
async function drawReport(scope,floor){
  var d=reportData(scope,floor),nd=need();
  var ped=nd.ps.map(function(p){return{n:pname(p),c:Math.max(0,nd.req[p]-(S.stock[p]||0))}}).filter(function(x){return x.c});
  if(document.fonts&&document.fonts.ready){try{await document.fonts.ready}catch(e){}}
  var C={bg:'#ffffff',fg:'#16202a',mu:'#566473',ln:'#d3dae2',tr:'#e9eef3',ok:'#2f9e6a',bad:'#d14343',low:'#7d5fd0',warn:'#d9a21b'};
  var FD='"Space Grotesk", Inter, system-ui, sans-serif',FB='Inter, system-ui, sans-serif';
  var Wd=1080,P=64,cv=document.createElement('canvas'),ctx=cv.getContext('2d');
  ctx.font='400 30px '+FB;
  var insLines=[];
  (ped.length?ped.map(function(x){return x.n+': '+x.c}):['Sin insumos por pedir.']).forEach(function(s){insLines=insLines.concat(wrapText(ctx,s,Wd-2*P))});
  var nl=Math.min(8,d.list.length),more=d.list.length-nl;
  var O={C:C,FD:FD,FB:FB,Wd:Wd,P:P},hh=drawHead(ctx,O,0,d.st,d.n,true);
  var H=P+210+hh+Math.max(1,d.rows.length)*100+40+(84+Math.max(1,nl)*46+(more?44:0))+40+(84+insLines.length*44)+60+P;
  cv.width=Wd;cv.height=H;
  ctx.fillStyle=C.bg;ctx.fillRect(0,0,Wd,H);
  var y=P;
  ctx.textBaseline='alphabetic';
  ctx.fillStyle=C.fg;ctx.font='600 54px '+FD;ctx.textAlign='left';ctx.fillText('Status de iluminación',P,y+50);
  drawZone(ctx,O,y,d,d.part||'Resumen');
  drawPct(ctx,O,y,d.st,d.n);
  y+=210;
  y+=drawHead(ctx,O,y,d.st,d.n,false);
  if(!d.rows.length){ctx.fillStyle=C.mu;ctx.font='400 30px '+FB;ctx.fillText('Sin lámparas registradas.',P,y+40);y+=100}
  d.rows.forEach(function(r){
    ctx.fillStyle=C.fg;ctx.font='500 32px '+FB;ctx.textAlign='left';ctx.fillText(r.name,P,y+34);
    ctx.font='500 28px '+FB;drawCnt(ctx,r.st,Wd-P,y+34,'todo ok, '+r.n);
    var bx=P,by=y+52,bw=Wd-2*P,bh=26;
    ctx.save();rr(ctx,bx,by,bw,bh,13);ctx.clip();ctx.fillStyle=C.tr;ctx.fillRect(bx,by,bw,bh);
    var x=bx;[[0,C.ok],[1,C.bad],[3,C.low],[2,C.warn]].forEach(function(s){var w=bw*r.st[s[0]]/r.n;if(w>0){ctx.fillStyle=s[1];ctx.fillRect(x,by,w,bh);x+=w}});
    ctx.restore();y+=100;
  });
  ctx.textAlign='left';
  function section(title){y+=20;ctx.strokeStyle=C.ln;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(P,y);ctx.lineTo(Wd-P,y);ctx.stroke();y+=20;ctx.fillStyle=C.fg;ctx.font='600 32px '+FD;ctx.fillText(title,P,y+34);y+=84}
  section('Novedades principales');
  ctx.font='400 30px '+FB;
  if(!nl){ctx.fillStyle=C.mu;ctx.fillText('Sin novedades.',P,y);y+=46}
  d.list.slice(0,nl).forEach(function(it){ctx.fillStyle=C.fg;var s=it.txt;while(ctx.measureText(s).width>Wd-2*P&&s.length>4)s=s.slice(0,-2);if(s!==it.txt)s=s.slice(0,-1)+'…';ctx.fillText(s,P,y);y+=46});
  if(more){ctx.fillStyle=C.mu;ctx.fillText('y '+plural(more,'lugar más','lugares más')+' en el mensaje de texto',P,y);y+=44}
  section('Insumos a pedir');
  ctx.font='400 30px '+FB;ctx.fillStyle=C.fg;
  insLines.forEach(function(s){ctx.fillText(s,P,y);y+=44});
  ctx.fillStyle=C.mu;ctx.font='400 24px '+FB;ctx.fillText('Lámparas de pasillo, reporte generado '+now(),P,H-P+20);
  return cv;
}
/* ---- reporte completo: general y piso a piso, sin novedades ni insumos ---- */
function ranges(a){
  var out=[],i=0;
  while(i<a.length){var j=i;while(j+1<a.length&&a[j+1]===a[j]+1)j++;out.push(j>i?a[i]+' a '+a[j]:String(a[i]));i=j+1}
  return out.join(', ');
}
// Filas del reporte completo: {h} subtítulo, {note} aviso, {lab, ls, em} una fila de lámparas.
function fullRows(k,floor){
  var r=[];
  function row(lab,ls,em){r.push({lab:lab,ls:ls||[],em:em||[]})}
  function parkRows(sec){
    var empty=[];
    levels(sec).forEach(function(f){var ls=lamps('E',f);if(ls.length)row('Nivel '+(+f.slice(1)),ls);else empty.push(+f.slice(1))});
    if(empty.length)r.push({note:'Niveles sin lámparas: '+ranges(empty)});
  }
  if(floor){
    if(typeof floor==='number')row('Piso '+floor,lamps(k,floor),lamps(k,'e'+pad(floor)));
    else if(k==='E'&&/^[ncs]$/.test(floor))parkRows(floor);
    else row(placeCap(floor),lamps(k,floor));
    return r;
  }
  if(k==='E'){
    PSEC.forEach(function(p){r.push({h:p[1]});parkRows(p[0])});
    r.push({h:'Rampa de entrada/salida'});
    var rl=lamps('E','ram');if(rl.length)row('Rampa',rl);else r.push({note:'Sin lámparas registradas.'});
    return r;
  }
  if(T[k].floors){r.push({h:'Pisos'});for(var f=T[k].floors;f>=1;f--)row('Piso '+f,lamps(k,f),lamps(k,'e'+pad(f)))}
  var full=AREAS[k].filter(function(a){return lamps(k,a[0]).length}),none=AREAS[k].filter(function(a){return!lamps(k,a[0]).length});
  if(k!=='C')r.push({h:'Áreas'});
  full.forEach(function(a){row(a[1],lamps(k,a[0]))});
  if(none.length)r.push({note:'Sin lámparas registradas: '+none.map(function(a){return a[1]}).join(', ')});
  return r;
}
async function drawFull(scope,floor){
  var d=reportData(scope,floor),ks=scope==='A'?GROUPS:[scope];
  if(document.fonts&&document.fonts.ready){try{await document.fonts.ready}catch(e){}}
  var C={bg:'#ffffff',fg:'#16202a',mu:'#566473',ln:'#d3dae2',tr:'#e9eef3',okf:'#d3f0e1',ok:'#2f9e6a',bad:'#d14343',low:'#7d5fd0',warn:'#d9a21b'};
  var SC=[C.ok,C.bad,C.warn,C.low];
  var FD='"Space Grotesk", Inter, system-ui, sans-serif',FB='Inter, system-ui, sans-serif';
  var Wd=1080,P=56,LW=250,RC=170,SZ=34,GP=10,cv=document.createElement('canvas'),ctx=cv.getContext('2d');
  var x0=P+LW,xMax=Wd-P-RC;
  function wOf(l){return l.t==='T8'?Math.round(SZ*1.6):SZ}
  // Reparte las lámparas de una fila en líneas: devuelve la posición de cada una.
  function place(rw){
    var pos=[],x=x0,ln=0;
    function put(l,em,sep){
      var w=wOf(l);
      if(sep&&x>x0)x+=14;
      if(x+w>xMax&&x>x0){x=x0;ln++}
      pos.push({l:l,em:em,x:x,ln:ln});x+=w+GP;
    }
    rw.ls.forEach(function(l){put(l,isEmLamp(l),false)});
    rw.em.forEach(function(l,i){put(l,true,i===0)});
    return{pos:pos,lines:ln+1};
  }
  var groups=[];
  ks.forEach(function(k){
    var pl=floor?placesFor(k,floor):places(k),s=statsP(k,pl);
    if(scope==='A'&&!s.n)return;
    groups.push({k:k,s:s,rows:fullRows(k,floor).map(function(rw){if(rw.lab!==undefined)rw.lay=place(rw);return rw})});
  });
  function fit(t,max){var a=wrapText(ctx,t,max);if(a.length>2){a=a.slice(0,2);var l=a[1];while(ctx.measureText(l+'…').width>max&&l.length>2)l=l.slice(0,-1);a[1]=l+'…'}return a}
  groups.forEach(function(g){g.rows.forEach(function(rw){
    if(rw.note){ctx.font='400 25px '+FB;rw.nl=wrapText(ctx,rw.note,Wd-2*P)}
    else if(rw.lab!==undefined){
      ctx.font='500 25px '+FB;rw.ll=fit(rw.lab,LW-16);
      var st=[0,0,0,0];rw.ls.concat(rw.em).forEach(function(l){st[lampSt(l)]++});rw.cn=cntParts(st);
    }
  })});
  function rowH(rw){return rw.h?64:rw.note?rw.nl.length*34+16:Math.max(Math.max(1,rw.lay.lines)*(SZ+12)+14,rw.ll.length*30+20,rw.cn.length*28+20)}
  var O={C:C,FD:FD,FB:FB,Wd:Wd,P:P},hh=drawHead(ctx,O,0,d.st,d.n,true);
  var H=P+210+hh+130;
  groups.forEach(function(g){H+=120;g.rows.forEach(function(rw){H+=rowH(rw)});H+=24});
  if(!groups.length)H+=80;
  H+=60+P;
  cv.width=Wd;cv.height=H;
  ctx.fillStyle=C.bg;ctx.fillRect(0,0,Wd,H);
  var y=P;
  ctx.textBaseline='alphabetic';ctx.textAlign='left';
  ctx.fillStyle=C.fg;ctx.font='600 54px '+FD;ctx.fillText('Status de iluminación',P,y+50);
  drawZone(ctx,O,y,d,floor?d.part+', detalle':'Piso a piso');
  drawPct(ctx,O,y,d.st,d.n);
  y+=210;
  y+=drawHead(ctx,O,y,d.st,d.n,false);ctx.textAlign='left';
  function shape(l,x,yy,em){
    var s=lampSt(l);
    if(l.t==='T8'){
      var w=wOf(l);ctx.fillStyle=C.tr;rr(ctx,x,yy,w,SZ,8);ctx.fill();
      l.tu.forEach(function(u,j){ctx.fillStyle=u.st?SC[u.st]:C.ok;rr(ctx,x+5,yy+6+j*14,w-10,8,4);ctx.fill()});
      return;
    }
    ctx.fillStyle=s?SC[s]:C.okf;ctx.strokeStyle=s?SC[s]:C.ok;ctx.lineWidth=2;
    if(em)rr(ctx,x+1,yy+1,SZ-2,SZ-2,7);else{ctx.beginPath();ctx.arc(x+SZ/2,yy+SZ/2,SZ/2-1,0,Math.PI*2)}
    ctx.fill();ctx.stroke();
    if(em){ctx.fillStyle=s?'#ffffff':C.ok;ctx.font='600 18px '+FB;ctx.textAlign='center';ctx.fillText('E',x+SZ/2,yy+SZ/2+7);ctx.textAlign='left'}
  }
  // Leyenda: estados y formas.
  var lx=P;
  [['Ok',C.okf,C.ok],['Falla',C.bad],['Baja luz',C.low],['Intermitente',C.warn]].forEach(function(g){
    ctx.fillStyle=g[1];ctx.strokeStyle=g[2]||g[1];ctx.lineWidth=2;ctx.beginPath();ctx.arc(lx+12,y+26,11,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle=C.mu;ctx.font='400 27px '+FB;ctx.fillText(g[0],lx+32,y+36);lx+=32+ctx.measureText(g[0]).width+36;
  });
  y+=60;lx=P;
  shape({st:0},lx,y,false);ctx.fillStyle=C.mu;ctx.font='400 27px '+FB;ctx.fillText('Lámpara',lx+SZ+10,y+26);lx+=SZ+10+ctx.measureText('Lámpara').width+36;
  shape({t:'T8',tu:[{st:0},{st:1}]},lx,y);ctx.fillStyle=C.mu;ctx.font='400 27px '+FB;ctx.fillText('T8, un color por tubo',lx+wOf({t:'T8'})+10,y+26);lx+=wOf({t:'T8'})+10+ctx.measureText('T8, un color por tubo').width+36;
  shape({t:'EM',st:0},lx,y,true);ctx.fillStyle=C.mu;ctx.font='400 27px '+FB;ctx.fillText('Emergencia',lx+SZ+10,y+26);
  y+=70;
  if(!groups.length){ctx.fillStyle=C.mu;ctx.font='400 30px '+FB;ctx.fillText('Sin lámparas registradas.',P,y+40);y+=80}
  groups.forEach(function(g){
    ctx.strokeStyle=C.ln;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(P,y+6);ctx.lineTo(Wd-P,y+6);ctx.stroke();
    ctx.fillStyle=C.fg;ctx.font='600 38px '+FD;ctx.fillText(gName(g.k)+(floor?', '+placeName(floor):''),P,y+60);
    ctx.font='500 27px '+FB;drawCnt(ctx,g.s.st,Wd-P,y+60,'todo ok, '+g.s.n);
    var bx=P,by=y+80,bw=Wd-2*P,bh=20;
    ctx.save();rr(ctx,bx,by,bw,bh,10);ctx.clip();ctx.fillStyle=C.tr;ctx.fillRect(bx,by,bw,bh);
    if(g.s.n){var x=bx;[[0,C.ok],[1,C.bad],[3,C.low],[2,C.warn]].forEach(function(q){var w=bw*g.s.st[q[0]]/g.s.n;if(w>0){ctx.fillStyle=q[1];ctx.fillRect(x,by,w,bh);x+=w}})}
    ctx.restore();
    y+=120;
    g.rows.forEach(function(rw){
      var h=rowH(rw);
      if(rw.h){ctx.fillStyle=C.mu;ctx.font='600 26px '+FB;ctx.fillText(rw.h.toUpperCase(),P,y+44)}
      else if(rw.note){ctx.fillStyle=C.mu;ctx.font='400 25px '+FB;rw.nl.forEach(function(t,n){ctx.fillText(t,P,y+32+n*34)})}
      else{
        ctx.strokeStyle=C.tr;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(P,y);ctx.lineTo(Wd-P,y);ctx.stroke();
        ctx.fillStyle=C.fg;ctx.font='500 25px '+FB;rw.ll.forEach(function(t,n){ctx.fillText(t,P,y+7+SZ/2+9+n*30)});
        if(!rw.lay.pos.length){ctx.fillStyle=C.mu;ctx.font='400 24px '+FB;ctx.fillText('sin lámparas',x0,y+7+SZ/2+8)}
        rw.lay.pos.forEach(function(p){shape(p.l,p.x,y+7+p.ln*(SZ+12),p.em)});
        ctx.textAlign='right';ctx.font='500 22px '+FB;
        if(rw.cn.length)rw.cn.forEach(function(c,n){ctx.fillStyle=c[1];ctx.fillText(c[0],Wd-P,y+7+SZ/2+8+n*28)});
        else if(rw.lay.pos.length){ctx.fillStyle=C.mu;ctx.font='400 22px '+FB;ctx.fillText('ok',Wd-P,y+7+SZ/2+8)}
        ctx.textAlign='left';
      }
      y+=h;
    });
    y+=24;
  });
  ctx.fillStyle=C.mu;ctx.font='400 24px '+FB;ctx.fillText('Lámparas de pasillo, reporte completo generado '+now(),P,H-P+20);
  return cv;
}
function repName(img){var d=new Date();return'status-iluminacion-'+(img==='c'?'completo-':'')+d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+'-'+pad(d.getHours())+pad(d.getMinutes())+'.png'}
// La imagen se prepara antes del toque en Compartir: el celular solo comparte dentro del gesto.
function repKey(sh,msg){return(sh.img||'r')+'|'+msg}
function prepRep(msg){
  var sh0=S.sheet;if(!sh0)return;
  if(rep.key===repKey(sh0,msg)&&rep.file)return;
  rep={key:'',file:null,canvas:null};
  clearTimeout(repT);
  repT=setTimeout(async function(){
    var sh=S.sheet;if(!sh||sh.type!=='status')return;
    var key=repKey(sh,statusMsg(sh.scope,sh.floor)),img=sh.img||'r';
    try{
      var cv=img==='c'?await drawFull(sh.scope,sh.floor):await drawReport(sh.scope,sh.floor);
      if(!S.sheet||repKey(S.sheet,statusMsg(S.sheet.scope,S.sheet.floor))!==key)return;
      var blob=await new Promise(function(r){cv.toBlob(r,'image/png')});
      if(!blob)return;
      rep={key:key,canvas:cv,file:new File([blob],repName(img),{type:'image/png'})};
    }catch(e){rep={key:'',file:null,canvas:null}}
  },250);
}

/* ---- render ---- */
function keepFocus(box,fn){
  var a=document.activeElement,sel=null;
  if(a&&box.contains(a)){
    if(a.id)sel='#'+a.id;
    else if(a.dataset&&a.dataset.act){sel='[data-act="'+a.dataset.act+'"]';['v','k','d','t'].forEach(function(n){if(a.dataset[n]!==undefined)sel+='[data-'+n+'="'+a.dataset[n]+'"]'})}
    else if(a.classList.contains('lamp'))sel='.lamp[data-f="'+a.dataset.f+'"][data-i="'+a.dataset.i+'"]';
  }
  fn();
  if(sel){var n=box.querySelector(sel);if(n)n.focus()}
}
function render(){
  $('#sync').textContent=S.local?'Sin guardar':S.ro?'Solo lectura':S.err?'Sin conexión':!S.loaded?'Conectando':'Sincronizado';
  var m='';
  if(S.local)m='Esta vista no puede guardar datos compartidos. Los cambios se pierden al cerrar la página.';
  else if(S.ro)m='Tu acceso es de solo consulta. Puedes ver el estado de las lámparas y los insumos, pero no cambiar datos ni enviar mensajes.';
  else if(S.err)m='Se perdió la conexión con los datos. Vuelve a abrir la página para reconectar.';
  else if(S.slow)m=S.loaded?'Lo que ves puede estar desactualizado. La app sigue intentando conectar.':'Aún no se puede leer el estado. La app sigue intentando conectar.';
  var note=$('#note');note.hidden=!m;note.textContent=m;
  if((S.view==='personas'||S.view==='modelos')&&!S.admin)S.view='pasillos';
  if(S.view==='historial'&&S.ro)S.view='pasillos';
  VIEWS.forEach(function(v){
    $('#v-'+v).hidden=S.view!==v;
    var a=$('#nav-'+v);if(S.view===v)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  $('#nav-personas').hidden=!S.admin;
  $('#nav-modelos').hidden=!S.admin;
  $('#nav-historial').hidden=S.ro;
  var nd=need(),nb=$('#nb');nb.hidden=!nd.tot;nb.textContent=nd.tot;
  if(S.view==='pasillos')renderPasillos();
  else if(S.view==='insumos')renderInsumos(nd);
  else if(S.view==='historial')renderHist();
  else if(S.view==='modelos')renderModels();
  else renderPeople();
  if(S.sheet){if(S.sheet.type==='lamp')renderLampSheet();else if(S.sheet.type==='add')renderAddSheet();else updateStatusMsg()}
}
function chip(k,f,i,l){
  var s=lampSt(l),cls='lamp st'+s,inner,lab=placeCap(f)+', '+lampName(k,f,i)+', '+typeText(l)+', ';
  if(l.t==='T8'){
    cls+=' t8';inner='<i class="tb st'+l.tu[0].st+'"></i><i class="tb st'+l.tu[1].st+'"></i>';
    lab+=l.tu.map(function(u,j){return'tubo '+(j+1)+' '+STL[u.st]}).join(', ');
  }else{
    lab+=STL[s];
    if(l.t==='E27'){cls+=' e27'+(l.w?'':' du');inner=l.w||'?'}
    else if(l.t==='EM'){cls+=' em';inner=BOLT}
    else if(l.t==='M'){
      var m=modelOf(l);cls+=' cm';
      if(!m){cls+=' du';inner='?'}
      else if(m.f==='em'){cls+=' em';inner=BOLT}
      else{cls+=m.f==='vap'?' vap':m.f==='ref'?' ref':m.d?' dy':'';inner=m.w||'?'}
    }
    else{cls+=' '+(l.d===null?'du':l.d?'dy':'dn');inner=l.w||'?'}
  }
  return'<button type="button" class="'+cls+'" data-f="'+f+'" data-i="'+i+'" aria-label="'+esc(lab)+'">'+inner+'</button>';
}
function renderPasillos(){
  GROUPS.forEach(function(k){$('#tw-'+k).setAttribute('aria-pressed',String(S.tower===k))});
  var k=S.tower,t=T[k],s=stats(k,0);
  $('#stats').innerHTML='<div><dt>Ok</dt><dd class="ok">'+s.st[0]+'</dd></div><div><dt>Falla</dt><dd class="bad">'+s.st[1]+'</dd></div><div><dt>Baja luz</dt><dd class="low">'+s.st[3]+'</dd></div><div><dt>Interm.</dt><dd class="warn">'+s.st[2]+'</dd></div><div><dt>Sin tipo</dt><dd>'+s.unc+'</dd></div>';
  renderMig();
  $('#open-status').hidden=S.ro;
  var pn=$('#pend-note'),unc=s.unc;
  pn.hidden=!S.loaded||!unc;
  pn.textContent='Hay '+plural(unc,'lámpara','lámparas')+' sin tipo confirmado en esta sección, de '+s.n+'. Tócalas para registrar '+(k==='E'?'la potencia del bombillo.':'potencia y driver.');
  var g=$('#grid');
  g.hidden=S.loaded&&!t.floors;
  if(!S.loaded){g.innerHTML='<p class="empty">Cargando el estado de las lámparas…</p>';$('#areas').innerHTML='';return}
  if(t.floors){
    var h='';
    if(!S.ro)h+='<div class="emtg"><button type="button" class="add sm" data-act="emEdit" aria-pressed="'+S.emEdit+'">'+(S.emEdit?'Ocultar filas de emergencia vacías':'+ Emergencias por piso')+'</button></div>';
    h+='<div class="zrow"><span class="fl">Piso</span><div class="zones">'+t.z.map(function(z){return'<span class="zl" style="width:calc(var(--lamp)*'+z[2]+' + '+(z[2]-1)*6+'px)">'+z[0]+'</span>'}).join('')+'</div></div>';
    for(var f=t.floors;f>=1;f--){
      var ls=lamps(k,f),i=0;
      h+='<div class="frow"><span class="fl">'+f+'</span><div class="zones">';
      t.z.forEach(function(z){
        h+='<span class="zone">';
        for(var j=0;j<z[2];j++,i++)h+=chip(k,f,i,ls[i]);
        h+='</span>';
      });
      h+='</div></div>';
      var ef='e'+pad(f),em=lamps(k,ef);
      if(em.length||(S.emEdit&&!S.ro)){
        h+='<div class="erow"><span class="fl em-l">Emerg.</span><div class="area-l">'+em.map(function(l,n){return chip(k,ef,n,l)}).join('');
        if(S.emEdit&&!S.ro&&em.length<MAXA)h+='<button type="button" class="add sm" data-act="addMenu" data-k="'+ef+'">+ Emergencia</button>';
        h+='</div></div>';
      }
    }
    keepFocus(g,function(){g.innerHTML=h});
  }
  renderAreas();
}
function renderAreas(){
  var k=S.tower,box=$('#areas'),h='';
  if(k==='E')return renderParking();
  $('#areas-t').textContent=k==='C'?'Áreas compartidas por las dos torres':'Áreas de la Torre '+T[k].name;
  $('#areas-hint').textContent='Toca "+ Agregar" en un área para sumar lámparas: paneles, modelos del catálogo, tubos, bombillos o emergencias. Toca una lámpara para corregirla.';
  AREAS[k].forEach(function(a){
    var ls=lamps(k,a[0]);
    h+='<div class="area"><div class="area-h"><strong>'+a[1]+'</strong><span>'+plural(ls.length,'lámpara','lámparas')+'</span></div><div class="area-l">';
    h+=ls.map(function(l,i){return chip(k,a[0],i,l)}).join('');
    if(!S.ro&&ls.length<MAXA)h+='<button type="button" class="add" data-act="addMenu" data-k="'+a[0]+'">+ Agregar</button>';
    else if(!ls.length)h+='<span class="hint">Sin lámparas registradas.</span>';
    h+='</div></div>';
  });
  keepFocus(box,function(){box.innerHTML=h});
}
function renderParking(){
  var box=$('#areas'),sec=S.psec,h='';
  $('#areas-t').textContent='Estacionamiento';
  $('#areas-hint').textContent='El nivel 1 es el de la entrada. Toca "+" en un nivel para agregar lámparas T8, bombillos E27, modelos del catálogo o emergencias.';
  h+='<div class="seg" role="group" aria-label="Sección del estacionamiento">'+PSEC.map(function(p){return'<button type="button" data-act="psec" data-v="'+p[0]+'" aria-pressed="'+(sec===p[0])+'">'+p[2]+'<span class="cnt">'+S.plev[p[0]]+' niveles</span></button>'}).join('')+'<button type="button" data-act="psec" data-v="r" aria-pressed="'+(sec==='r')+'">Rampa<span class="cnt">'+plural(lamps('E','ram').length,'lámpara','lámparas')+'</span></button></div>';
  if(sec==='r'){
    var rl=lamps('E','ram');
    h+='<div class="area"><div class="area-h"><strong>Rampa de entrada/salida</strong><span>'+plural(rl.length,'lámpara','lámparas')+'</span></div><div class="area-l">'+rl.map(function(l,i){return chip('E','ram',i,l)}).join('');
    if(!S.ro&&rl.length<MAXA)h+='<button type="button" class="add" data-act="addMenu" data-k="ram">+ Agregar</button>';
    else if(!rl.length)h+='<span class="hint">Sin lámparas registradas.</span>';
    h+='</div></div>';
  }else{
    var n=S.plev[sec];
    h+='<div class="plev"><span class="hint">'+PNAMES[sec]+': '+n+' niveles</span>';
    if(S.admin&&!S.ro)h+='<span class="acts-sm"><button type="button" class="x" data-act="plev" data-d="-1">'+(S.plevRm===sec?'Confirmar: quitar nivel '+n:'− nivel')+'</button><button type="button" class="x" data-act="plev" data-d="1">+ nivel</button></span>';
    h+='</div><div class="area park"><p class="hint pent">Entrada</p>';
    for(var v=1;v<=n;v++){
      var f=sec+pad(v),ls=lamps('E',f);
      h+='<div class="prow"><span class="pl">Nivel '+v+'</span><div class="area-l">'+ls.map(function(l,i){return chip('E',f,i,l)}).join('');
      if(!S.ro&&ls.length<MAXA)h+='<button type="button" class="add" data-act="addMenu" data-k="'+f+'" aria-label="Agregar lámpara en el nivel '+v+'">+</button>';
      else if(!ls.length)h+='<span class="hint">Sin lámparas</span>';
      h+='</div></div>';
    }
    h+='</div>';
  }
  keepFocus(box,function(){box.innerHTML=h});
}
function legacyPick(a){var n=S.legacy['N-'+a]||[],s=S.legacy['S-'+a]||[];return s.length>=n.length?{k:'S',l:s}:{k:'N',l:n}}
function renderMig(){
  var box=$('#mig'),parts=[];
  if(!S.ro&&S.loaded)MIG.forEach(function(m){var p=legacyPick(m[0]);if(p.l.length&&!lamps('C',m[1]).length)parts.push(m[2]+' ('+p.l.length+', de Torre '+T[p.k].name+')')});
  box.hidden=!parts.length;
  if(parts.length)$('#mig-msg').textContent='Hay lámparas registradas con la estructura anterior: '+parts.join(' y ')+'. Pásalas a las áreas compartidas para no cargarlas de nuevo. Si las dos torres tenían lista, se toma la más larga.';
}
function roleOf(p){return p.admin?'admin':p.edita?'editor':'lector'}
function renderPeople(){
  var box=$('#p-list'),h='';
  if(!S.people.length){box.innerHTML='<li><span class="mail hint">Cargando la lista de personas…</span></li>';return}
  S.people.forEach(function(p){
    var r=roleOf(p);
    h+='<li><span class="mail">'+esc(p.id)+'</span>';
    if(p.id===me)h+='<span class="hint">Tú, administras</span>';
    else{
      h+='<select data-pmail="'+esc(p.id)+'" aria-label="Permiso de '+esc(p.id)+'">'+ROLES.map(function(x){return'<option value="'+x[0]+'"'+(x[0]===r?' selected':'')+'>'+x[1]+'</option>'}).join('')+'</select>';
      h+='<button type="button" class="x" data-act="pdel" data-k="'+esc(p.id)+'">'+(S.pRm===p.id?'Confirmar':'Quitar')+'</button>';
    }
    h+='</li>';
  });
  keepFocus(box,function(){box.innerHTML=h});
}
function blankMf(){return{id:'',n:'',f:'panel',w:'',d:true}}
function mfModel(){var f=S.mf,w=Math.floor(+f.w);w=w>=1&&w<=500?w:0;return{f:f.f,w:w,d:famDrv(f.f)&&!!f.d&&w>0}}
function mfRule(){
  var f=S.mf;
  if(famDrv(f.f)&&f.d&&!mfModel().w)return'Indica la potencia: el driver se pide por potencia.';
  return ruleText(mfModel());
}
function renderModels(){
  if(!S.mf)S.mf=blankMf();
  var f=S.mf,use=modelUse(),fb=$('#m-form'),h='';
  h+='<h3>'+(f.id?'Editar modelo':'Nuevo modelo')+'</h3>';
  h+='<div><label class="lbl" for="m-n">Código o nombre</label><input id="m-n" type="text" maxlength="40" autocomplete="off" spellcheck="false" placeholder="D-LPL-36W" value="'+esc(f.n)+'"></div>';
  h+='<fieldset><legend>Familia</legend><div class="seg wrap fam">'+FAM.map(function(x){return'<button type="button" data-act="mfam" data-v="'+x[0]+'" aria-pressed="'+(f.f===x[0])+'">'+x[1]+'</button>'}).join('')+'</div></fieldset>';
  h+='<div><label class="lbl" for="m-w">Potencia en W (opcional si no lleva driver)</label><input id="m-w" type="number" inputmode="numeric" min="1" max="500" step="1" value="'+esc(f.w)+'"></div>';
  if(famDrv(f.f))h+='<fieldset><legend>Driver</legend><div class="seg"><button type="button" data-act="mdrv" data-v="1" aria-pressed="'+(!!f.d)+'">Con driver</button><button type="button" data-act="mdrv" data-v="0" aria-pressed="'+(!f.d)+'">Sin driver</button></div></fieldset>';
  h+='<p class="hint" id="m-rule">'+esc(mfRule())+'</p>';
  h+='<p class="err" id="m-err"'+(S.mErr?'':' hidden')+'>'+esc(S.mErr)+'</p>';
  h+='<div class="acts"><button type="button" class="btn primary" data-act="msave">'+(f.id?'Guardar cambios':'Agregar modelo')+'</button>'+(f.id?'<button type="button" class="btn" data-act="mcancel">Cancelar</button>':'')+'</div>';
  keepFocus(fb,function(){fb.innerHTML=h});
  var box=$('#m-list'),lh='';
  if(!S.models.length)lh='<li><span class="mail hint">'+(S.mloaded?'Aún no hay modelos. Los paneles genéricos, la T8, los bombillos E27 y la emergencia genérica siempre están disponibles.':'Cargando modelos…')+'</span></li>';
  FAM.forEach(function(x){S.models.filter(function(m){return m.f===x[0]}).forEach(function(m){
    var n=use[m.id]||0,det=[FNAME[m.f]];
    if(m.w)det.push(m.w+' W');if(famDrv(m.f))det.push(m.d?'con driver':'sin driver');
    det.push(n?plural(n,'en uso','en uso'):'sin uso');if(!m.on)det.push('inactivo');
    lh+='<li'+(m.on?'':' class="off"')+'><span class="mail"><strong>'+esc(m.n)+'</strong><span class="cnt">'+esc(det.join(' · '))+'</span></span>';
    lh+='<span class="acts-sm"><button type="button" class="x" data-act="medit" data-k="'+m.id+'">Editar</button>';
    if(n)lh+='<button type="button" class="x" data-act="mtog" data-k="'+m.id+'">'+(m.on?'Desactivar':'Activar')+'</button>';
    else lh+='<button type="button" class="x" data-act="mdel" data-k="'+m.id+'">'+(S.mRm===m.id?'Confirmar':'Borrar')+'</button>';
    lh+='</span></li>';
  })});
  keepFocus(box,function(){box.innerHTML=lh});
}
function newId(){var id;do{id=(Date.now().toString(36)+Math.random().toString(36).slice(2,6)).slice(-8)}while(!RE_MID.test(id)||model(id));return id}
function saveModel(){
  if(!S.admin||S.ro)return;
  var f=S.mf,n=cleanName(String(f.n||'')),raw=String(f.w).trim(),w=raw===''?0:Number(raw),err='',old=f.id?model(f.id):null,use=modelUse();
  if(!n)err='Escribe el código o nombre del modelo.';
  else if(raw!==''&&!(Number.isInteger(w)&&w>=1&&w<=500))err='La potencia va de 1 a 500 W. Déjala vacía si no la sabes.';
  else if(famDrv(f.f)&&f.d&&!w)err='Con driver hay que indicar la potencia: el driver se pide por potencia.';
  else if(S.models.some(function(m){return m.id!==f.id&&normName(m.n)===normName(n)}))err='Ya existe un modelo con ese nombre.';
  else if(!old&&S.models.length>=MAXM)err='Llegaste al máximo de '+MAXM+' modelos. Borra los que no uses.';
  else if(old&&use[old.id]&&(old.f==='em')!==(f.f==='em'))err='Este modelo está en uso: no puede pasar de emergencia a otra familia ni al revés.';
  S.mErr=err;
  if(err)return render();
  var o={id:old?old.id:newId(),n:n,f:f.f,w:w,d:famDrv(f.f)&&!!f.d&&w>0,on:old?old.on:true};
  S.models=old?S.models.map(function(m){return m.id===old.id?o:m}):S.models.concat([o]);
  writeModels();addLog({a:'cat',op:old?'edit':'alta',n:n});
  S.mf=blankMf();S.mRm=null;
  toast(old?'Modelo actualizado.':'Modelo agregado. Ya aparece al agregar lámparas.');
  render();
}
function savePerson(mail,r){
  return people.save(mail,{edita:r!=='lector',admin:r==='admin'}).then(function(){return true},function(){toast('No se pudo guardar el cambio. Revisa tu permiso y la conexión.');return false});
}
function renderInsumos(nd){
  var h='',zv=S.insV==='z';
  $('#ins-seg').innerHTML=[['t','Total'],['z','Por zona']].map(function(o){return'<button type="button" data-act="insV" data-v="'+o[0]+'" aria-pressed="'+((zv?'z':'t')===o[0])+'">'+o[1]+'</button>'}).join('');
  $('#ins-zh').hidden=!zv;
  if(zv){
    $('#thd').innerHTML='<tr><th scope="col">Pieza</th>'+GROUPS.map(function(k){return'<th scope="col" title="'+ZNAME[k]+'">'+ZSHORT[k]+'</th>'}).join('')+'<th scope="col">Total</th></tr>';
    var sum={},all=0,rows=nd.ps.filter(function(p){return nd.req[p]});
    rows.forEach(function(p){
      h+='<tr><td>'+esc(pname(p)||'Pieza sin modelo')+'</td>'+GROUPS.map(function(k){var c=nd.byG[k][p]||0;sum[k]=(sum[k]||0)+c;return'<td class="'+(c?'':'zc')+'">'+c+'</td>'}).join('')+'<td class="ped">'+nd.req[p]+'</td></tr>';
      all+=nd.req[p];
    });
    if(rows.length)h+='<tr class="sum"><td>Total requerido</td>'+GROUPS.map(function(k){return'<td>'+(sum[k]||0)+'</td>'}).join('')+'<td>'+all+'</td></tr>';
    else h='<tr><td colspan="6" class="zc">Sin requerimientos por ahora.</td></tr>';
    var tz=$('#tbl');keepFocus(tz,function(){tz.innerHTML=h});
    h=null;
  }else $('#thd').innerHTML='<tr><th scope="col">Pieza</th><th scope="col">Requerido</th><th scope="col">En bodega</th><th scope="col">A pedir</th></tr>';
  if(h!==null)nd.ps.forEach(function(k){
    var nm=esc(pname(k)||'Pieza sin modelo'),st=S.stock[k]||0,ped=Math.max(0,nd.req[k]-st);
    h+='<tr><td>'+nm+'</td><td>'+nd.req[k]+'</td><td>';
    if(S.ro)h+=st;
    else h+='<span class="stp"><button type="button" data-act="stk" data-k="'+k+'" data-d="-1" aria-label="Quitar 1 '+nm+' de bodega">−</button><output>'+st+'</output><button type="button" data-act="stk" data-k="'+k+'" data-d="1" aria-label="Agregar 1 '+nm+' a bodega">+</button></span>';
    h+='</td><td class="ped'+(ped?'':' z')+'">'+ped+'</td></tr>';
  });
  if(h!==null){var tb=$('#tbl');keepFocus(tb,function(){tb.innerHTML=h})}
  var u=$('#unk');u.hidden=!nd.unk;
  u.textContent=nd.unk+(nd.unk===1?' lámpara con novedad no tiene':' lámparas con novedad no tienen')+' tipo confirmado y no entran en el conteo. Confirma su potencia en Pasillos.';
  $('#req').hidden=S.ro;
  if(S.ro){$('#msg-in').textContent='';$('#wa-in').href='https://wa.me/'}
  else{var m=insMsg(nd);$('#msg-in').textContent=m;$('#wa-in').href=waUrl(m)}
}
function desc(e){
  var t=T[e.k],okf=validPlace(e.k,e.f),oki=okf&&Number.isInteger(e.i)&&e.i>=0&&e.i<(typeof e.f==='number'?t.n:MAXA);
  var tb=Number.isInteger(e.tb)&&e.tb>=0&&e.tb<2?', tubo '+(e.tb+1):'';
  var loc=oki?gName(e.k)+', '+placeName(e.f)+', '+lampName(e.k,e.f,e.i)+tb:'';
  var em=typeof e.m==='string'?model(e.m):null;
  var ty=typeof e.m==='string'?(em?em.n:'un modelo ya borrado'):(W.indexOf(e.w)>=0?e.w+' W ':'')+(e.d?'con driver':'sin driver');
  function names(a){return(Array.isArray(a)?a:[]).filter(function(p){return typeof p==='string'&&pname(p)}).map(pname).join(', ')}
  if(e.a==='cat'){var op={alta:'se agregó',edit:'se editó',off:'se desactivó',on:'se activó',del:'se borró'}[e.op];return op?'Modelos: '+op+' '+cleanName(e.n):'Modelos: cambio registrado'}
  if(e.a==='modelo'&&oki)return loc+': modelo '+(e.m?ty:e.g==='EM'?'emergencia genérica':'panel genérico');
  if(e.a==='st'&&oki&&ST[e.from]&&ST[e.to])return loc+': '+ST[e.from]+' → '+ST[e.to];
  if(e.a==='rep'&&oki){
    if(Array.isArray(e.ps)){var dn=names(e.dn);return loc+': reemplazada'+(dn?', se descontó de bodega: '+dn:', sin descuento de bodega')}
    return loc+': reemplazada'+(PNAME[e.p]?(e.disc?', se descontó 1 '+PNAME[e.p]+' de bodega':', sin descuento de bodega'):'');
  }
  if(e.a==='tipo'&&oki)return e.t==='E27'?loc+': bombillo E27 '+(EW.indexOf(e.w)>=0?e.w+' W':''):loc+': tipo '+ty;
  if(e.a==='tipoPiso'&&okf)return gName(e.k)+', '+placeName(e.f)+': '+(typeof e.f==='number'?'todo el piso':'toda el área')+' como '+ty;
  if(e.a==='alta'&&okf)return gName(e.k)+', '+placeName(e.f)+': '+(e.t==='M'?ty:e.t==='P'&&W.indexOf(e.w)>=0?'panel '+ty:(TNAME[e.t]||'lámpara'))+' agregada';
  if(e.a==='baja'&&oki)return loc+': lámpara quitada';
  if(e.a==='tipoTorre'&&t)return gName(e.k)+': '+(e.k==='C'?'todas las áreas':'toda la torre')+' como '+ty;
  if(e.a==='migra')return'Áreas compartidas: lámparas pasadas desde la estructura anterior';
  if(e.a==='nivel'&&PNAMES[e.sec])return'Estacionamiento, '+PNAMES[e.sec].toLowerCase()+': de '+(+e.from||0)+' a '+(+e.to||0)+' niveles';
  if(e.a==='copiaEm'&&okf)return gName(e.k)+', '+placeName(e.f)+': copiadas a '+plural(+e.n||0,'piso','pisos');
  if(e.a==='copiaNivel'&&okf)return'Estacionamiento, '+placeName(e.f)+': copiado a '+plural(+e.n||0,'nivel vacío','niveles vacíos');
  if(e.a==='stock'&&typeof e.p==='string'&&pname(e.p))return'Bodega, '+pname(e.p)+': '+(+e.from||0)+' → '+(+e.to||0);
  return'Cambio registrado';
}
function allEvents(){
  var evs=[];
  Object.keys(S.logs).forEach(function(m){S.logs[m].forEach(function(e){if(e&&typeof e==='object'&&typeof e.ts==='number')evs.push(e)})});
  evs.sort(function(a,b){return b.ts-a.ts});
  return evs;
}
async function renderHist(){
  var run=++histRun,top=allEvents().slice(0,150),box=$('#hist');
  if(!top.length){box.innerHTML='<li><span class="when"></span><span>Aún no hay cambios registrados. Aparecen aquí cuando alguien marca una falla, confirma un tipo o ajusta la bodega.</span></li>';return}
  box.innerHTML=top.map(function(e,n){return'<li><span class="when">'+esc(fmt(e.ts))+'</span><span>'+esc(desc(e))+'</span><span class="who" data-n="'+n+'"></span></li>'}).join('');
  if(!user)return;
  var ids=[];top.forEach(function(e){if(typeof e.by==='string'&&ids.indexOf(e.by)<0)ids.push(e.by)});
  if(!ids.length)return;
  var ps=await user.profiles(ids);
  if(run!==histRun)return;
  box.querySelectorAll('.who').forEach(function(el){var e=top[+el.dataset.n],p=ps[e.by];if(p)el.textContent=p.isMe?'Tú':(p.name||'Alguien')});
}

/* ---- hojas ---- */
function openSheet(){$('#ov').hidden=false;$('#sheet').focus()}
function closeSheet(){
  if(!S.sheet)return;
  var sh=S.sheet;S.sheet=null;$('#ov').hidden=true;$('#sheet').innerHTML='';
  var n=sh.type==='lamp'&&lastLamp?document.querySelector('.lamp[data-f="'+lastLamp.f+'"][data-i="'+lastLamp.i+'"]'):sh.type==='add'?document.querySelector('[data-act="addMenu"][data-k="'+sh.f+'"]'):$('#open-status');
  if(n)n.focus();
}
function segSt(act,cur,extra){return'<div class="seg wrap">'+STORD.map(function(v){return'<button type="button" class="s'+v+'" data-act="'+act+'" data-v="'+v+'"'+(extra||'')+' aria-pressed="'+(cur===v)+'">'+ST[v]+'</button>'}).join('')+'</div>'}
function segRp(act,cur,main,extra){return'<div class="seg">'+[['p',main],['s','Sócate'],['a','Ambos']].map(function(o){return'<button type="button" data-act="'+act+'" data-v="'+o[0]+'"'+(extra||'')+' aria-pressed="'+(cur===o[0])+'">'+o[1]+'</button>'}).join('')+'</div>'}
function repLabel(ps){
  var have=ps.filter(function(p){return(S.stock[p]||0)>0}),miss=ps.filter(function(p){return!((S.stock[p]||0)>0)});
  var nm=function(a,j){return a.map(function(p){return esc(pname(p))}).join(j)};
  if(!have.length)return'Reemplazada: marcar Ok (bodega sin '+nm(ps,' ni ')+')';
  return'Reemplazada: descontar de bodega '+nm(have,' y ')+(miss.length?' (sin '+nm(miss,' ni ')+' en bodega)':'');
}
// Modelos a los que puede pasar una lámpara: las de emergencia entre sí, y los paneles con los modelos que no son de emergencia.
function modelOpts(l){
  if(l.t==='T8'||l.t==='E27')return null;
  var em=isEmLamp(l),o=[[em?'EM':'P',em?'Emergencia genérica':'Panel genérico (potencia y driver)']];
  S.models.forEach(function(m){if((m.f==='em')===em&&(m.on||(l.t==='M'&&l.m===m.id)))o.push(['M'+m.id,m.n+(m.on?'':' (inactivo)')])});
  if(l.t==='M'&&!modelOf(l))o.push(['M'+l.m,'Modelo no disponible']);
  return o.length>1?o:null;
}
function curKey(l){return l.t==='M'?'M'+l.m:l.t==='EM'?'EM':'P'}
function modSel(l){
  var o=modelOpts(l);if(!o)return'';
  var c=curKey(l);
  return'<div><label class="lbl" for="lm-mod">Modelo</label><select id="lm-mod">'+o.map(function(x){return'<option value="'+x[0]+'"'+(x[0]===c?' selected':'')+'>'+esc(x[1])+'</option>'}).join('')+'</select></div>';
}
function convCount(k){var n=0;places(k).forEach(function(q){lamps(k,q).forEach(function(x){if(convertible(x))n++})});return n}
function applyBtns(k,isF,sh){
  return'<div class="acts"><button type="button" class="btn" data-act="applyFloor">'+(isF?'Mismo tipo en todo el piso':'Mismo tipo en toda el área')+'</button><button type="button" class="btn" data-act="applyTower">'+(sh.confirm?'Confirmar: cambia '+convCount(k)+' lámparas':(k==='C'?'Mismo tipo en todas las compartidas':k==='E'?'Mismo tipo en todo el estacionamiento':'Mismo tipo en toda la torre'))+'</button></div>';
}
function repBtn(l){var r=needsOf(l);return r.u||!r.p.length?'':'<button type="button" class="btn full" data-act="rep">'+repLabel(r.p)+'</button>'}
function renderLampSheet(){
  var sh=S.sheet,k=sh.k,f=sh.f,i=sh.i,t=T[k],isF=typeof f==='number',l=lamps(k,f)[i],box=$('#sheet');
  if(!l)return closeSheet();
  var sub='Lámpara '+(i+1)+(isF?', '+t.zoneOf[i]:'')+(l.t?', '+typeText(l):'');
  var h='<div class="sh-head"><div><h2 id="sh-t">'+gName(k)+', '+placeName(f)+'</h2><p class="sub">'+esc(sub)+'</p></div><button type="button" class="x" data-act="close">Cerrar</button></div>';
  if(S.ro){
    h+='<p>'+(l.t==='T8'?l.tu.map(function(u,j){return'Tubo '+(j+1)+': '+ST[u.st]}).join('. '):'Estado: '+ST[l.st])+'. Tipo: '+esc(typeText(l))+'.</p><p class="hint">Tu acceso es de solo lectura.</p>';
  }else if(l.t==='T8'){
    l.tu.forEach(function(u,j){
      var x=' data-t="'+j+'"';
      h+='<fieldset class="tube"><legend>Tubo '+(j+1)+'</legend>'+segSt('tst',u.st,x);
      if(u.st===3)h+='<p class="hint">Baja luminosidad: se cambia el tubo.</p>';
      else if(u.st)h+='<span class="lbl">Qué se cambia</span>'+segRp('trp',u.rp,'Tubo',x);
      if(u.st)h+='<button type="button" class="btn full" data-act="trep" data-t="'+j+'">'+repLabel(u.st===3?['T8']:partsFor(u.rp,'T8','ST8')).replace('Reemplazada','Tubo '+(j+1)+' reemplazado')+'</button>';
      h+='</fieldset>';
    });
  }else if(l.t==='E27'){
    h+='<fieldset><legend>Estado</legend>'+segSt('st',l.st)+'</fieldset>';
    h+='<fieldset><legend>Potencia</legend><div class="seg">'+EW.map(function(w){return'<button type="button" data-act="w" data-v="'+w+'" aria-pressed="'+(l.w===w)+'">'+w+' W</button>'}).join('')+'</div></fieldset>';
    if(l.st===3)h+='<p class="hint">Baja luminosidad: se cambia el bombillo.</p>';
    else if(l.st)h+='<fieldset><legend>Qué se cambia</legend>'+segRp('rp',l.rp,'Bombillo')+'</fieldset>';
    if(l.st)h+=needsOf(l).u?'<p class="hint">Elige la potencia para poder pedir el bombillo.</p>':repBtn(l);
  }else if(l.t==='EM'){
    h+=modSel(l);
    h+='<fieldset><legend>Estado</legend>'+segSt('st',l.st)+'</fieldset>';
    if(l.st)h+=repBtn(l);
  }else if(l.t==='M'){
    var m=modelOf(l);
    h+=modSel(l);
    h+='<fieldset><legend>Estado</legend>'+segSt('st',l.st)+'</fieldset>';
    if(l.st)h+=m?repBtn(l):'<p class="hint">Este modelo ya no está en el catálogo. Elige otro modelo para poder pedir el insumo.</p>';
    if(m)h+='<p class="hint">'+esc(ruleText(m))+'</p>';
    if(m&&m.f!=='em')h+=applyBtns(k,isF,sh);
  }else{
    var p=piece(l);
    h+=modSel(l);
    h+='<fieldset><legend>Estado</legend>'+segSt('st',l.st)+'</fieldset>';
    if(l.st&&p)h+=repBtn(l);
    h+='<fieldset><legend>Potencia</legend><div class="seg">'+W.map(function(w){return'<button type="button" data-act="w" data-v="'+w+'" aria-pressed="'+(l.w===w)+'">'+w+' W</button>'}).join('')+'</div></fieldset>';
    h+='<fieldset><legend>Driver</legend><div class="seg"><button type="button" data-act="d" data-v="1" aria-pressed="'+(l.d===true)+'">Con driver</button><button type="button" data-act="d" data-v="0" aria-pressed="'+(l.d===false)+'">Sin driver</button></div></fieldset>';
    if(p){
      h+='<p class="hint">'+(l.d?'Con driver: falla o intermitencia pide el driver; baja luminosidad pide la lámpara completa.':'Sin driver: cualquier novedad pide la lámpara completa.')+'</p>';
      h+=applyBtns(k,isF,sh);
    }else h+='<p class="hint">Elige potencia y driver para confirmar el tipo. Después puedes copiarlo a todo el piso o a toda la torre.</p>';
  }
  if(!S.ro&&isF){var ne=lamps(k,'e'+pad(f)).length;h+='<div class="emline"><span class="hint">Emergencias en el piso '+f+': '+ne+'</span><button type="button" class="add sm" data-act="addMenu" data-k="e'+pad(f)+'">+ Emergencia en este piso</button></div>'}
  if(!S.ro&&!isF)h+='<button type="button" class="btn danger full" data-act="remove">'+(sh.rm?'Confirmar: quitar esta lámpara':'Quitar esta lámpara')+'</button>';
  var evs=S.ro?[]:allEvents().filter(function(e){return e.k===k&&e.f===f&&e.i===i}).slice(0,3);
  if(evs.length)h+='<div><span class="lbl">Últimos cambios</span><ul class="mini">'+evs.map(function(e){return'<li>'+esc(fmt(e.ts))+': '+esc(desc(e).split(': ').slice(1).join(': '))+'</li>'}).join('')+'</ul></div>';
  keepFocus(box,function(){box.innerHTML=h});
}
function emptyEmFloors(k,f){var a=[];for(var n=1;n<=T[k].floors;n++){var e='e'+pad(n);if(e!==f&&!lamps(k,e).length)a.push(e)}return a}
function emptyLevels(f){return levels(f.charAt(0)).filter(function(x){return x!==f&&!lamps('E',x).length})}
// Opciones del menú Agregar: [clave, nombre, grupo]. kind 'em' deja solo emergencias.
function entries(kind){
  var e=[];
  function mods(fm){S.models.forEach(function(m){if(m.on&&m.f===fm)e.push(['M'+m.id,m.n,FPL[fm]])})}
  if(kind!=='em'){
    W.forEach(function(w){e.push(['P'+w+'y','Panel '+w+' W con driver','Paneles']);e.push(['P'+w+'n','Panel '+w+' W sin driver','Paneles'])});
    ['panel','vap','ref','otro'].forEach(mods);
    e.push(['T8','Lámpara T8 de dos tubos','Tubos y bombillos'],['E60','Bombillo E27 60 W','Tubos y bombillos'],['E100','Bombillo E27 100 W','Tubos y bombillos']);
  }
  e.push(['EM','Emergencia genérica','Emergencias']);mods('em');
  return e;
}
function entryLamp(key){
  var m;
  if(/^P(18|24|36)[yn]$/.test(key))return{w:+key.slice(1,3),d:key.slice(-1)==='y',st:0};
  if(key==='T8')return{t:'T8',tu:[{st:0,rp:'p'},{st:0,rp:'p'}]};
  if(key==='E60'||key==='E100')return{t:'E27',w:+key.slice(1),st:0,rp:'p'};
  if(key==='EM')return{t:'EM',st:0};
  if(key.charAt(0)==='M'&&(m=model(key.slice(1)))&&m.on)return{t:'M',m:m.id,st:0};
  return null;
}
function lampKey(l){
  if(l.t==='T8')return'T8';if(l.t==='E27')return l.w?'E'+l.w:'';if(l.t==='EM')return'EM';if(l.t==='M')return'M'+l.m;
  return piece(l)?'P'+l.w+(l.d?'y':'n'):'';
}
function renderAddSheet(){
  var sh=S.sheet,k=sh.k,f=sh.f,ls=lamps(k,f),box=$('#sheet'),ent=entries(sh.kind),by={},used={};
  ent.forEach(function(x){by[x[0]]=x});
  ls.forEach(function(l){var kk=lampKey(l);if(by[kk])used[kk]=(used[kk]||0)+1});
  var uk=Object.keys(used).sort(function(a,b){return used[b]-used[a]});
  function row(x,c){return'<button type="button" class="mrow" data-act="addT" data-v="'+x[0]+'"><span>'+esc(x[1])+(c?'<span class="cnt">'+c+' aquí</span>':'')+'</span><span class="plus" aria-hidden="true">+</span></button>'}
  var h='<div class="sh-head"><div><h2 id="sh-t">'+gName(k)+', '+placeName(f)+'</h2><p class="sub">'+plural(ls.length,'lámpara','lámparas')+'</p></div><button type="button" class="x" data-act="close">Cerrar</button></div>';
  h+=sh.last?'<p class="hint" role="status">Agregado: '+esc(sh.last)+'. Puedes seguir agregando o tocar Cerrar.</p>':'<p class="hint">Cada toque agrega una lámpara. La T8 se registra con sus dos tubos.</p>';
  if(isLevel(f)&&ls.length){
    var el=emptyLevels(f).length;
    h+=el?'<button type="button" class="btn full" data-act="copyLevel">'+(sh.cf?'Confirmar: copiar a '+plural(el,'nivel vacío','niveles vacíos'):'Copiar este nivel a los niveles vacíos de la sección')+'</button>':'<p class="hint">No quedan niveles vacíos en esta sección para copiar.</p>';
  }
  if(isEmRow(f)&&ls.length){
    var ef=emptyEmFloors(k,f).length;
    h+=ef?'<button type="button" class="btn full" data-act="copyEm">'+(sh.cf?'Confirmar: copiar a '+plural(ef,'piso','pisos'):'Copiar estas emergencias a los pisos sin emergencias de la torre')+'</button>':'<p class="hint">Todos los pisos de la torre ya tienen emergencias.</p>';
  }
  if(uk.length)h+='<div><span class="lbl">Usados aquí</span><div class="mlist">'+uk.map(function(x){return row(by[x],used[x])}).join('')+'</div></div>';
  var groups=[];ent.forEach(function(x){if(groups.indexOf(x[2])<0)groups.push(x[2])});
  groups.forEach(function(g){h+='<div><span class="lbl">'+g+'</span><div class="mlist">'+ent.filter(function(x){return x[2]===g}).map(function(x){return row(x,0)}).join('')+'</div></div>'});
  if(S.admin)h+='<p class="hint">¿Falta un modelo? Agrégalo en la pestaña Modelos.</p>';
  else h+='<p class="hint">¿Falta un modelo? Pídele a un administrador que lo agregue.</p>';
  keepFocus(box,function(){box.innerHTML=h});
}
function buildStatusSheet(){
  var sh=S.sheet,box=$('#sheet');
  var h='<div class="sh-head"><h2 id="sh-t">Mensaje de status</h2><button type="button" class="x" data-act="close">Cerrar</button></div>';
  h+='<div class="fields"><div><label class="lbl" for="sc-t">Sección</label><select id="sc-t">'+[['A','Todo'],['N','Torre Norte'],['S','Torre Sur'],['C','Áreas compartidas'],['E','Estacionamiento']].map(function(o){return'<option value="'+o[0]+'"'+(sh.scope===o[0]?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select></div>';
  if(sh.scope!=='A'){
    var o=[];
    if(sh.scope==='E'){o.push(['0','Todo el estacionamiento']);PSEC.forEach(function(p){o.push([p[0],p[1]])});o.push(['ram','Rampa'])}
    else{
      o.push(['0',sh.scope==='C'?'Todas las áreas':'Toda la torre']);
      AREAS[sh.scope].forEach(function(a){o.push([a[0],a[1]])});
      for(var f=T[sh.scope].floors;f>=1;f--)o.push([String(f),'Piso '+f]);
    }
    h+='<div><label class="lbl" for="sc-f">Parte</label><select id="sc-f">'+o.map(function(x){return'<option value="'+x[0]+'"'+(String(sh.floor||0)===x[0]?' selected':'')+'>'+x[1]+'</option>'}).join('')+'</select></div>';
  }
  h+='</div>';
  h+='<fieldset><legend>Imagen</legend><div class="seg">'+[['r','Resumen con novedades'],['c','Completo piso a piso']].map(function(o){return'<button type="button" data-act="repType" data-v="'+o[0]+'" aria-pressed="'+((sh.img||'r')===o[0])+'">'+o[1]+'</button>'}).join('')+'</div></fieldset>';
  h+='<p class="hint">'+((sh.img||'r')==='c'?'Completo: el porcentaje general y cada piso, nivel y área con sus lámparas por color, sin la lista de novedades ni insumos.':'Resumen: el porcentaje general, una barra por sección, las novedades principales y los insumos a pedir.')+'</p>';
  h+='<pre class="msg" id="msg-st"></pre>';
  var canShare=!!(navigator.canShare&&navigator.share);
  h+='<div class="acts">'+(canShare?'<button type="button" class="btn primary" id="share-img" data-act="shareImg">Compartir imagen y texto</button>':'')+'<button type="button" class="btn" data-act="saveImg">Guardar imagen</button></div>';
  h+='<div class="acts"><a class="btn wa" id="wa-st" target="_blank" rel="noopener" href="https://wa.me/">Solo texto por WhatsApp</a><button type="button" class="btn" data-copy="msg-st">Copiar texto</button></div>';
  h+='<p class="hint">'+(canShare?'Compartir abre el menú del celular: elige WhatsApp y el chat. Si el texto no llega junto a la imagen, envíalo después con Solo texto.':'Este navegador no comparte imágenes directo. Usa Guardar imagen y adjúntala en WhatsApp.')+'</p>';
  keepFocus(box,function(){box.innerHTML=h});
  updateStatusMsg();
}
function updateStatusMsg(){
  var sh=S.sheet,el=$('#msg-st');if(!sh||sh.type!=='status'||!el)return;
  var m=statusMsg(sh.scope,sh.floor);
  if(el.textContent!==m){el.textContent=m;$('#wa-st').href=waUrl(m)}
  prepRep(m);
}

/* ---- acciones ---- */
function stockStep(k,dlt){
  if(S.ro||typeof k!=='string'||!RE_PIECE.test(k)||!pname(k))return;
  var cur=S.stock[k]||0,nv=Math.max(0,Math.min(999,cur+dlt));
  if(nv===cur)return;
  if(!(k in stkFrom))stkFrom[k]=cur;
  var o=Object.assign({},S.stock);o[k]=nv;S.stock=o;
  writeStock();
  clearTimeout(stkT[k]);
  stkT[k]=setTimeout(function(){var from=stkFrom[k];delete stkFrom[k];var to=S.stock[k]||0;if(from!==to)addLog({a:'stock',p:k,from:from,to:to})},2000);
  render();
}
// Copia una lámpara sin novedades (para copiar niveles).
function fresh(x){if(x.t==='T8')return{t:'T8',tu:[{st:0,rp:'p'},{st:0,rp:'p'}]};var y=clone(x);y.st=0;if(y.rp)y.rp='p';return y}
// Evento de alta sin campos vacíos (Firestore rechaza undefined).
function altaEv(k,f,l){var e={a:'alta',k:k,f:f,t:l.t||'P'};if(l.t==='M')e.m=l.m;if(!l.t){e.w=l.w;e.d=l.d}return e}
function modelAct(a,d){
  if(!S.admin||S.ro)return;
  if(!S.mf)S.mf=blankMf();
  if(a==='mfam'){if(!FNAME[d.v])return;S.mf.f=d.v;if(famDrv(d.v)&&S.mf.d===undefined)S.mf.d=true}
  else if(a==='mdrv')S.mf.d=d.v==='1';
  else if(a==='msave')return saveModel();
  else if(a==='mcancel'){S.mf=blankMf();S.mErr=''}
  else if(a==='medit'){var m=model(d.k);if(!m)return;S.mf={id:m.id,n:m.n,f:m.f,w:m.w?String(m.w):'',d:m.d};S.mErr='';S.mRm=null;window.scrollTo(0,0)}
  else if(a==='mtog'){
    var mt=model(d.k);if(!mt)return;
    S.models=S.models.map(function(m){return m.id===mt.id?Object.assign({},m,{on:!m.on}):m});
    writeModels();addLog({a:'cat',op:mt.on?'off':'on',n:mt.n});
    toast(mt.on?'Modelo desactivado: ya no aparece al agregar lámparas.':'Modelo activado.');
  }else if(a==='mdel'){
    var md=model(d.k);if(!md)return;
    if(modelUse()[md.id])return toast('Ese modelo está en uso. Desactívalo en lugar de borrarlo.');
    if(S.mRm!==md.id){S.mRm=md.id;return render()}
    S.mRm=null;S.models=S.models.filter(function(m){return m.id!==md.id});
    if(S.mf&&S.mf.id===md.id)S.mf=blankMf();
    writeModels();
    if(S.stock['M'+md.id]){var o=Object.assign({},S.stock);delete o['M'+md.id];S.stock=o;writeStock()}
    addLog({a:'cat',op:'del',n:md.n});toast('Modelo borrado.');
  }else return;
  if(a!=='mdel')S.mRm=null;
  render();
}
function chgModel(v){
  var sh=S.sheet;if(!sh||sh.type!=='lamp'||S.ro)return;
  var arr=clone(lamps(sh.k,sh.f)),l=arr[sh.i];if(!l)return;
  var o=modelOpts(l);if(!o||!o.some(function(x){return x[0]===v})||v===curKey(l))return;
  var nl,ev={a:'modelo',k:sh.k,f:sh.f,i:sh.i};
  if(v==='P'){var om=modelOf(l);nl={w:om&&om.f==='panel'&&W.indexOf(om.w)>=0?om.w:0,d:om&&om.f==='panel'&&om.w?om.d:null,st:l.st};ev.g='P'}
  else if(v==='EM'){nl={t:'EM',st:l.st};ev.g='EM'}
  else{var m=model(v.slice(1));if(!m)return;nl={t:'M',m:m.id,st:l.st};ev.m=m.id}
  arr[sh.i]=nl;setFloor(sh.k,sh.f,arr);addLog(ev);sh.confirm=false;sh.rm=false;
  render();
}
function shareAct(a){
  var el=$('#msg-st');if(S.ro||!el)return;
  var msg=el.textContent;
  if(!rep.file||rep.key!==repKey(S.sheet,msg)){toast('Preparando la imagen. Intenta de nuevo en un segundo.');prepRep(msg);return}
  if(a==='saveImg'){
    var ln=document.createElement('a');ln.href=rep.canvas.toDataURL('image/png');ln.download=rep.file.name;
    document.body.appendChild(ln);ln.click();ln.remove();toast('Imagen guardada en descargas.');return;
  }
  if(!navigator.canShare||!navigator.canShare({files:[rep.file]})){toast('Este navegador no permite compartir imágenes. Usa Guardar imagen y adjúntala en WhatsApp.');return}
  navigator.share({files:[rep.file],text:msg}).catch(function(e){if(!e||e.name!=='AbortError')toast('No se pudo compartir. Usa Guardar imagen.')});
}
function act(a,d){
  if(a==='close')return closeSheet();
  if(a==='status'){if(S.ro)return;S.sheet={type:'status',scope:S.tower,floor:0,img:S.repImg||'r'};buildStatusSheet();return openSheet()}
  if(a==='shareImg'||a==='saveImg')return shareAct(a);
  if(a==='repType'){var rs=S.sheet;if(!rs||rs.type!=='status'||(d.v!=='r'&&d.v!=='c')||rs.img===d.v)return;rs.img=d.v;S.repImg=d.v;rep={key:'',file:null,canvas:null};buildStatusSheet();return}
  if(a==='stk')return stockStep(d.k,+d.d);
  if(a==='insV'){if(d.v!=='t'&&d.v!=='z')return;S.insV=d.v;try{localStorage.setItem('insV',d.v)}catch(x){}return render()}
  if(a==='emEdit'){S.emEdit=!S.emEdit;return render()}
  if(a==='psec'){if(!/^[ncsr]$/.test(d.v||''))return;S.psec=d.v;S.plevRm=null;try{localStorage.setItem('psec',S.psec)}catch(x){}return render()}
  if(a==='plev'){
    var sec=S.psec,n=S.plev[sec];
    if(!S.admin||S.ro||!PNAMES[sec])return;
    if(+d.d>0){if(n>=PLEV_MAX)return toast('El máximo es '+PLEV_MAX+' niveles.');S.plevRm=null;S.plev[sec]=n+1;writePlev();addLog({a:'nivel',sec:sec,from:n,to:n+1});return render()}
    if(n<=1)return;
    var last=sec+pad(n);
    if(lamps('E',last).length&&S.plevRm!==sec){S.plevRm=sec;return render()}
    if(lamps('E',last).length)setFloor('E',last,[]);
    S.plevRm=null;S.plev[sec]=n-1;writePlev();addLog({a:'nivel',sec:sec,from:n,to:n-1});
    return render();
  }
  if(a==='migrate'){
    if(S.ro||!S.loaded)return;
    var moved=0;
    MIG.forEach(function(m){
      var p=legacyPick(m[0]);
      if(!p.l.length||lamps('C',m[1]).length)return;
      setFloor('C',m[1],clone(p.l));moved+=p.l.length;
      ['N','S'].forEach(function(g){var id=g+'-'+m[0];if(S.legacy[id]&&S.legacy[id].length){S.legacy[id]=[];write('floors/'+id,{l:[]})}});
    });
    if(moved){addLog({a:'migra'});toast(moved+' lámparas pasadas a las áreas compartidas.');S.tower='C'}
    return render();
  }
  if(a==='pdel'){
    if(!S.admin||!people||!d.k||d.k===me)return;
    if(S.pRm!==d.k)S.pRm=d.k;
    else{S.pRm=null;people.remove(d.k).catch(function(){toast('No se pudo quitar a la persona.')})}
    return render();
  }
  if(/^m(fam|drv|save|cancel|edit|tog|del)$/.test(a))return modelAct(a,d);
  if(a==='addMenu'){
    if(S.ro||!S.loaded||typeof d.k!=='string'||!validPlace(S.tower,d.k))return;
    var kind=isEmRow(d.k)?'em':'all';
    if(kind==='em'&&entries('em').length===1){
      var el=clone(lamps(S.tower,d.k));if(el.length>=MAXA)return;
      el.push({t:'EM',st:0});setFloor(S.tower,d.k,el);addLog(altaEv(S.tower,d.k,{t:'EM'}));S.emEdit=true;toast('Emergencia agregada en '+placeName(d.k)+'.');
      return render();
    }
    if(kind==='em')S.emEdit=true;
    S.sheet={type:'add',k:S.tower,f:d.k,kind:kind,last:'',cf:false};renderAddSheet();return openSheet();
  }
  var sh=S.sheet;
  if(sh&&sh.type==='add'){
    if(S.ro)return;
    var al=clone(lamps(sh.k,sh.f));
    if(a==='addT'){
      var ex=entries(sh.kind).filter(function(x){return x[0]===d.v})[0];
      if(al.length>=MAXA||!ex)return;
      var nl=entryLamp(d.v);if(!nl)return;
      al.push(nl);setFloor(sh.k,sh.f,al);addLog(altaEv(sh.k,sh.f,nl));
      sh.cf=false;sh.last=ex[1]+' ('+plural(al.length,'lámpara','lámparas')+' en '+placeName(sh.f)+')';
    }else if(a==='copyEm'){
      var et=emptyEmFloors(sh.k,sh.f);
      if(!isEmRow(sh.f)||!al.length||!et.length)return;
      if(!sh.cf)sh.cf=true;
      else{
        var eb=al.map(fresh);
        et.forEach(function(x){setFloor(sh.k,x,clone(eb))});
        addLog({a:'copiaEm',k:sh.k,f:sh.f,n:et.length});
        toast('Emergencias copiadas a '+plural(et.length,'piso','pisos')+'.');
        sh.cf=false;
      }
    }else if(a==='copyLevel'){
      var targets=emptyLevels(sh.f);
      if(!isLevel(sh.f)||!al.length||!targets.length)return;
      if(!sh.cf)sh.cf=true;
      else{
        var base=al.map(fresh);
        targets.forEach(function(x){setFloor('E',x,clone(base))});
        addLog({a:'copiaNivel',k:'E',f:sh.f,n:targets.length});
        toast('Nivel copiado a '+plural(targets.length,'nivel vacío','niveles vacíos')+'.');
        sh.cf=false;
      }
    }else return;
    return render();
  }
  if(!sh||sh.type!=='lamp'||S.ro)return;
  var k=sh.k,f=sh.f,i=sh.i,t=T[k],arr=clone(lamps(k,f)),l=arr[i];
  if(!l)return closeSheet();
  if(a!=='applyTower')sh.confirm=false;
  if(a!=='remove')sh.rm=false;
  var j=+d.t,u=l.t==='T8'&&(j===0||j===1)?l.tu[j]:null;
  if(a==='st'){
    var v=+d.v;if(l.t==='T8'||v===l.st||!ST[v])return;
    var from=l.st;l.st=v;if(!v&&l.rp)l.rp='p';setFloor(k,f,arr);addLog({a:'st',k:k,f:f,i:i,from:from,to:v});
  }else if(a==='tst'){
    var tv=+d.v;if(!u||tv===u.st||!ST[tv])return;
    var tfrom=u.st;u.st=tv;if(!tv)u.rp='p';setFloor(k,f,arr);addLog({a:'st',k:k,f:f,i:i,tb:j,from:tfrom,to:tv});
  }else if(a==='w'){
    var w=+d.v;
    if(l.t==='E27'){if(w===l.w||EW.indexOf(w)<0)return;l.w=w;setFloor(k,f,arr);addLog({a:'tipo',k:k,f:f,i:i,w:w,t:'E27'})}
    else{if(l.t||w===l.w||W.indexOf(w)<0)return;l.w=w;setFloor(k,f,arr);if(piece(l))addLog({a:'tipo',k:k,f:f,i:i,w:l.w,d:l.d})}
  }else if(a==='d'){
    if(l.t)return;
    var dv=d.v==='1';if(dv===l.d)return;
    l.d=dv;setFloor(k,f,arr);if(piece(l))addLog({a:'tipo',k:k,f:f,i:i,w:l.w,d:l.d});
  }else if(a==='rp'){
    if(l.t!=='E27'||RPOPT.indexOf(d.v)<0||d.v===l.rp)return;
    l.rp=d.v;setFloor(k,f,arr);
  }else if(a==='trp'){
    if(!u||RPOPT.indexOf(d.v)<0||d.v===u.rp)return;
    u.rp=d.v;setFloor(k,f,arr);
  }else if(a==='rep'){
    if(l.t==='T8'||!l.st)return;
    var r=needsOf(l);if(r.u||!r.p.length)return;
    var was=l.st,got=takeStock(r.p);l.st=0;if(l.rp)l.rp='p';setFloor(k,f,arr);
    addLog({a:'rep',k:k,f:f,i:i,ps:r.p,dn:got,from:was});
    toast(got.length?'Lámpara en Ok. Se descontó de bodega: '+got.map(pname).join(', ')+'.':'Lámpara en Ok. La bodega no tenía esas piezas.');
  }else if(a==='trep'){
    if(!u||!u.st)return;
    var tp=u.st===3?['T8']:partsFor(u.rp,'T8','ST8'),tgot=takeStock(tp),twas=u.st;u.st=0;u.rp='p';setFloor(k,f,arr);
    addLog({a:'rep',k:k,f:f,i:i,tb:j,ps:tp,dn:tgot,from:twas});
    toast(tgot.length?'Tubo '+(j+1)+' en Ok. Se descontó de bodega: '+tgot.map(pname).join(', ')+'.':'Tubo '+(j+1)+' en Ok. La bodega no tenía esas piezas.');
  }else if(a==='applyFloor'||a==='applyTower'){
    if(!convertible(l)||(!l.t&&!piece(l))||(l.t==='M'&&!modelOf(l)))return;
    var conv=function(x){return!convertible(x)?x:l.t==='M'?{t:'M',m:l.m,st:x.st}:{w:l.w,d:l.d,st:x.st}};
    var tl=function(e){if(l.t==='M')e.m=l.m;else{e.w=l.w;e.d=l.d}return e};
    if(a==='applyFloor'){
      var cnt=arr.filter(convertible).length;
      setFloor(k,f,arr.map(conv));addLog(tl({a:'tipoPiso',k:k,f:f}));
      toast('Tipo aplicado a '+plural(cnt,'lámpara','lámparas')+' en '+placeName(f)+'.');
    }else if(!sh.confirm)sh.confirm=true;
    else{
      sh.confirm=false;var tc=0;
      places(k).forEach(function(q){
        var ls=lamps(k,q),n=ls.filter(convertible).length;
        if(!n)return;tc+=n;setFloor(k,q,ls.map(conv));
      });
      addLog(tl({a:'tipoTorre',k:k}));
      toast('Tipo aplicado a '+plural(tc,'lámpara','lámparas')+' en '+gName(k)+'.');
    }
  }else if(a==='remove'){
    if(typeof f==='number')return;
    if(!sh.rm)sh.rm=true;
    else{
      arr.splice(i,1);setFloor(k,f,arr);addLog({a:'baja',k:k,f:f,i:i});
      toast('Lámpara quitada de '+placeName(f)+'.');
      closeSheet();
    }
  }else return;
  render();
}
async function copy(id){
  var el=document.getElementById(id);if(!el)return;
  try{await navigator.clipboard.writeText(el.textContent);toast('Texto copiado.')}
  catch(e){
    var r=document.createRange();r.selectNodeContents(el);var s=getSelection();s.removeAllRanges();s.addRange(r);
    toast('Texto seleccionado. Cópialo desde el menú de tu celular.');
  }
}
document.addEventListener('click',function(e){
  if(e.target===$('#ov'))return closeSheet();
  var el=e.target.closest('[data-tower],[data-act],[data-copy],.lamp');
  if(!el)return;
  if(el.dataset.tower){
    if(GROUPS.indexOf(el.dataset.tower)<0)return;
    S.tower=el.dataset.tower;try{localStorage.setItem('torre',S.tower)}catch(x){}
    render();
  }else if(el.classList.contains('lamp')){
    var fv=el.dataset.f;
    lastLamp={f:/^\d+$/.test(fv)?+fv:fv,i:+el.dataset.i};
    if(!validPlace(S.tower,lastLamp.f))return;
    S.sheet={type:'lamp',k:S.tower,f:lastLamp.f,i:lastLamp.i,confirm:false,rm:false};
    renderLampSheet();openSheet();
  }else if(el.dataset.copy)copy(el.dataset.copy);
  else act(el.dataset.act,el.dataset);
});
document.addEventListener('change',function(e){
  var pm=e.target.dataset&&e.target.dataset.pmail;
  if(pm){
    var rv=e.target.value;
    if(S.admin&&people&&pm!==me&&ROLES.some(function(x){return x[0]===rv}))savePerson(pm,rv);
    return;
  }
  if(e.target.id==='lm-mod')return chgModel(e.target.value);
  var sh=S.sheet;if(!sh||sh.type!=='status')return;
  if(e.target.id==='sc-t'){var v=e.target.value;sh.scope=GROUPS.indexOf(v)>=0?v:'A';sh.floor=0;buildStatusSheet()}
  else if(e.target.id==='sc-f'){
    var fv=e.target.value;
    sh.floor=(sh.scope==='E'&&/^[ncs]$/.test(fv))||isArea(sh.scope,fv)?fv:(+fv||0);
    if(sh.floor&&!/^[ncs]$/.test(sh.floor)&&!validPlace(sh.scope,sh.floor))sh.floor=0;
    updateStatusMsg();
  }
});
$('#p-form').addEventListener('submit',function(e){
  e.preventDefault();
  var inp=$('#p-mail'),err=$('#p-err'),mail=inp.value.trim().toLowerCase(),r=$('#p-rol').value,bad='';
  if(!S.admin||!people)bad='No tienes permiso para agregar personas.';
  else if(mail.length>100||!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(mail))bad='Escribe un correo válido, por ejemplo nombre@gmail.com.';
  else if(S.people.some(function(p){return p.id===mail}))bad='Ese correo ya está en la lista.';
  err.hidden=!bad;err.textContent=bad;
  if(bad)return;
  inp.value='';
  savePerson(mail,ROLES.some(function(x){return x[0]===r})?r:'editor').then(function(ok){if(ok)toast('Persona agregada.')});
});
$('#p-mail').addEventListener('input',function(){$('#p-err').hidden=true});
// Formulario de modelos: se guarda lo escrito sin redibujar, para no perder el cursor.
document.addEventListener('input',function(e){
  var id=e.target.id;if(id!=='m-n'&&id!=='m-w')return;
  if(!S.mf)S.mf=blankMf();
  if(id==='m-n')S.mf.n=e.target.value.slice(0,40);else S.mf.w=e.target.value.slice(0,4);
  S.mErr='';var er=$('#m-err');if(er)er.hidden=true;
  var r=$('#m-rule');if(r)r.textContent=mfRule();
});
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeSheet()});
function route(){
  var h=location.hash.replace('#','');
  S.view=VIEWS.indexOf(h)>=0?h:'pasillos';
  closeSheet();render();window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);

/* ---- datos compartidos (Firebase) ---- */
function listDoc(id){
  var k=id.charAt(0),f=id.slice(2);
  if(!T[k]||id.charAt(1)!=='-')return false;
  return isArea(k,f)||((k==='N'||k==='S')&&isEmRow(f)&&validPlace(k,f))||(k==='E'&&isLevel(f));
}
function subscribe(){
  var timer=setTimeout(function(){S.slow=true;render()},10000);
  function fresh(meta){if(meta&&!meta.fromCache){clearTimeout(timer);S.slow=false}}
  function dead(){clearTimeout(timer);S.slow=false;S.err=true;S.loaded=true;render()}
  db.collection('floors').onSnapshot(function(snap){
    snap.docs.forEach(function(d){
      if(pend['floors/'+d.id])return;
      var k=d.id.charAt(0);
      if(/^[NS]\d\d$/.test(d.id)){var f=+d.id.slice(1);if(f>=1&&f<=T[k].floors)S.floors[d.id]=norm(k,d.data())}
      else if(listDoc(d.id))S.floors[d.id]=normList(d.data());
      else if(/^[NS]-(ent|pas)$/.test(d.id))S.legacy[d.id]=normList(d.data());
    });
    fresh(snap.metadata);S.loaded=true;render();
  },dead);
  db.doc('meta/stock').onSnapshot(function(d){
    if(pend['meta/stock'])return;
    var raw=d.exists?d.data():{},o={};
    Object.keys(raw||{}).forEach(function(k){if(!RE_PIECE.test(k))return;var n=Math.floor(+raw[k]);if(n>0)o[k]=Math.min(n,999)});
    S.stock=o;render();
  },function(){});
  db.doc('meta/modelos').onSnapshot(function(d){
    if(pend['meta/modelos'])return;
    var raw=d.exists?d.data():{},arr=raw&&Array.isArray(raw.m)?raw.m:[],seen={};
    S.models=arr.slice(0,MAXM).map(cleanModel).filter(function(m){if(!m||seen[m.id])return false;seen[m.id]=1;return true});
    S.mloaded=true;render();
  },function(){S.mloaded=true;render()});
  db.doc('meta/parking').onSnapshot(function(d){
    if(pend['meta/parking'])return;
    var raw=d.exists?d.data():{};
    PSEC.forEach(function(p){var n=Math.floor(+raw[p[0]]);S.plev[p[0]]=n>=1&&n<=PLEV_MAX?n:PLEV});
    render();
  },function(){});
  if(!S.ro)db.collection('log').orderBy('m','desc').limit(3).onSnapshot(function(snap){
    snap.docs.forEach(function(d){
      if(!/^\d{4}-\d\d$/.test(d.id)||pend['log/'+d.id])return;
      var raw=d.data();S.logs[d.id]=raw&&Array.isArray(raw.ev)?raw.ev.slice():[];
    });
    render();
  },function(){});
  if(S.admin&&people)people.watch(function(list){
    S.people=list.slice().sort(function(a,b){return a.id<b.id?-1:a.id>b.id?1:0});
    render();
  },function(){});
}
window.LampApp={start:function(ext){
  db=ext.db;user=ext.user;S.uid=ext.uid||null;S.ro=!!ext.ro;
  S.admin=!!ext.admin;people=ext.people||null;me=ext.me||'';
  var h=location.hash.replace('#','');if(VIEWS.indexOf(h)>=0)S.view=h;
  render();subscribe();
}};
})();
