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
W.forEach(function(w){PIECES.push(['L'+w,'Lámpara '+w+' W sin driver'])});
PIECES.push(['B60','Bombillo E27 60 W'],['B100','Bombillo E27 100 W'],['T8','Tubo LED T8 120 cm'],['SE27','Sócate E27'],['ST8','Sócate T8'],['EM','Lámpara de emergencia']);
var PNAME={};PIECES.forEach(function(p){PNAME[p[0]]=p[1]});
var ST=['Ok','Falla','Intermitente','Baja luminosidad'],STL=['ok','falla','intermitente','baja luminosidad'],STORD=[0,1,3,2];
var VIEWS=['pasillos','insumos','historial','personas'];
var GROUPS=['N','S','C','E'];
var GSHORT={N:'Torre Norte',S:'Torre Sur',C:'Comunes',E:'Estacionamiento'};
var TAREAS=[['pb','PB'],['bas','Cuarto de basura'],['ele','Cuarto eléctrico'],['bom','Cuarto de bombas']];
var AREAS={N:TAREAS,S:TAREAS,C:[['ent','Entrada principal'],['pasc','Pasillo central (centro)'],['pasn','Pasillo central (ala norte)'],['pass','Pasillo central (ala sur)'],['patc','Patio central'],['patt','Patio trasero'],['sal','Salón de fiestas']],E:[['ram','Rampa de entrada/salida']]};
var ANAME={pas:'Pasillo central'};GROUPS.forEach(function(g){AREAS[g].forEach(function(a){ANAME[a[0]]=a[1]})});
// Estacionamiento: tres secciones con niveles numerados desde la entrada (nivel 1) hacia abajo.
var PSEC=[['n','Sección Norte','Norte'],['c','Sección Centro','Centro'],['s','Sección Sur','Sur']];
var PNAMES={n:'Sección Norte',c:'Sección Centro',s:'Sección Sur'};
var PLEV=18,PLEV_MAX=30;
// Qué se cambia en una falla de T8 o E27: p = tubo o bombillo, s = sócate, a = ambos.
var RPOPT=['p','s','a'];
var TNAME={T8:'tubo T8',E27:'bombillo E27',EM:'lámpara de emergencia'};
var BOLT='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="currentColor"/></svg>';
var MIG=[['ent','ent','Entrada principal'],['pas','pasc','Pasillo central (centro)']];
var ROLES=[['admin','Administra personas y registra'],['editor','Registra lámparas'],['lector','Solo consulta']];
var MAXA=60;
var S={tower:'N',psec:'n',emEdit:false,plev:{n:PLEV,c:PLEV,s:PLEV},plevRm:null,view:'pasillos',floors:{},legacy:{},stock:{},logs:{},loaded:false,slow:false,err:false,ro:false,local:false,uid:null,sheet:null,admin:false,people:[],pRm:null};
var db=null,user=null,people=null,me='',pend={},busy={},stkFrom={},stkT={},lastLamp=null,histRun=0,toastT=null,rep={key:'',file:null,canvas:null},repT=null;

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
  return clean(x);
}
function norm(k,raw){var arr=raw&&Array.isArray(raw.l)?raw.l:[];return blank(k).map(function(b,i){return clean(arr[i])})}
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
  if(!l.w&&l.d===null)return'tipo por confirmar';
  return(l.w?l.w+' W':'potencia por confirmar')+(l.d===null?', driver por confirmar':l.d?' con driver':' sin driver');
}
function untyped(l){return l.t==='E27'?!l.w:(!l.t&&!piece(l))}
function partsFor(rp,main,sock){return rp==='s'?[sock]:rp==='a'?[main,sock]:[main]}
// Piezas que pide una lámpara con novedad. u cuenta las que no se pueden pedir por falta de tipo.
function needsOf(l){
  var o={p:[],u:0};
  if(l.t==='T8'){l.tu.forEach(function(u){if(u.st)o.p=o.p.concat(partsFor(u.rp,'T8','ST8'))});return o}
  if(!l.st)return o;
  if(l.t==='E27'){partsFor(l.rp,l.w?'B'+l.w:null,'SE27').forEach(function(x){if(x)o.p.push(x);else o.u++});return o}
  if(l.t==='EM'){o.p.push('EM');return o}
  var p=piece(l);if(p)o.p.push(p);else o.u++;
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
function writeStock(){var o={};PIECES.forEach(function(p){o[p[0]]=S.stock[p[0]]||0});write('meta/stock',o)}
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
  var o={n:0,st:[0,0,0,0],w:{0:0,18:0,24:0,36:0},dy:0,dn:0,du:0,unc:0,ty:{T8:0,E60:0,E100:0,E0:0,EM:0},issues:[]};
  pl.forEach(function(p){lamps(k,p).forEach(function(l,i){
    var s=lampSt(l);o.n++;o.st[s]++;
    if(!l.t){o.w[l.w]++;if(l.d===null)o.du++;else if(l.d)o.dy++;else o.dn++}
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
  var req={},unk=0;PIECES.forEach(function(p){req[p[0]]=0});
  GROUPS.forEach(function(k){places(k).forEach(function(f){lamps(k,f).forEach(function(l){var r=needsOf(l);r.p.forEach(function(p){req[p]++});unk+=r.u})})});
  var tot=0;PIECES.forEach(function(p){tot+=Math.max(0,req[p[0]]-(S.stock[p[0]]||0))});
  return{req:req,unk:unk,tot:tot};
}
function subRows(k){
  if(k==='E')return PSEC.map(function(p){return{name:p[1],pl:levels(p[0])}}).concat([{name:'Rampa',pl:['ram']}]);
  var r=[],fl=[],em=[];
  for(var f=1;f<=T[k].floors;f++){fl.push(f);em.push('e'+pad(f))}
  if(fl.length){r.push({name:'Pisos',pl:fl});r.push({name:'Emergencias de pisos',pl:em})}
  AREAS[k].forEach(function(a){r.push({name:a[1],pl:[a[0]]})});
  return r;
}
function distText(s){
  var w=W.filter(function(x){return s.w[x]}).map(function(x){return x+' W: '+s.w[x]});
  if(s.w[0])w.push('potencia por confirmar: '+s.w[0]);
  if(s.ty.T8)w.push('T8: '+s.ty.T8);
  if(s.ty.E60)w.push('E27 60 W: '+s.ty.E60);
  if(s.ty.E100)w.push('E27 100 W: '+s.ty.E100);
  if(s.ty.E0)w.push('E27 sin potencia: '+s.ty.E0);
  if(s.ty.EM)w.push('emergencia: '+s.ty.EM);
  return w.join(', ');
}
function statusMsg(scope,floor){
  var ks=scope==='A'?GROUPS:[scope];
  var t='*Status de iluminación*\n'+now()+'\n';
  ks.forEach(function(k){
    var f=ks.length===1&&floor?floor:0,s=stats(k,f);
    if(scope==='A'&&!s.n)return;
    t+='\n*'+gName(k)+(f?', '+placeName(f):'')+'* ('+s.n+(s.n===1?' lámpara':' lámparas')+')\n';
    if(!s.n){t+='Sin lámparas registradas.\n';return}
    t+='Ok '+s.st[0]+' | Falla '+s.st[1]+' | Baja luminosidad '+s.st[3]+' | Intermitente '+s.st[2]+'\n';
    t+='Distribución: '+distText(s)+'\n';
    if(s.panels){var d=[];if(s.dy)d.push('con driver: '+s.dy);if(s.dn)d.push('sin driver: '+s.dn);if(s.du)d.push('por confirmar: '+s.du);t+='Drivers: '+d.join(', ')+'\n'}
    if(!f){
      var ar=subRows(k).map(function(r){return{n:r.name,c:statsP(k,r.pl).n}}).filter(function(a){return a.c});
      if(ar.length)t+='Por área: '+ar.map(function(a){return a.n+' '+a.c}).join(', ')+'\n';
    }
    if(s.issues.length){
      t+='Novedades:\n';
      s.issues.forEach(function(x){t+='- '+placeCap(x.f)+', '+lampName(k,x.f,x.i)+': '+issueText(x.l)+'\n'});
    }else t+='Sin novedades.\n';
  });
  if(scope==='A'&&t.indexOf('\n*',4)<0)t+='\nSin lámparas registradas.';
  return t.trim();
}
function insMsg(nd){
  var t='*Solicitud de insumos de iluminación*\n'+now()+'\n\n',used=false;
  PIECES.forEach(function(p){var st=S.stock[p[0]]||0,ped=Math.max(0,nd.req[p[0]]-st);if(nd.req[p[0]]&&st)used=true;if(ped)t+=p[1]+': '+ped+'\n'});
  if(!nd.tot)t+='Sin requerimientos por ahora.\n';
  else t+='\nTotal a pedir: '+nd.tot+(nd.tot===1?' pieza':' piezas')+'\n';
  if(used)t+='Ya se descontó lo que hay en bodega.\n';
  if(nd.unk)t+='Pendiente: '+nd.unk+(nd.unk===1?' lámpara con novedad sin tipo confirmado.':' lámparas con novedad sin tipo confirmado.')+'\n';
  return t.trim();
}
function waUrl(m){return'https://wa.me/?text='+encodeURIComponent(m)}

/* ---- reporte en imagen ---- */
function plural(n,a,b){return n+' '+(n===1?a:b)}
function reportData(scope,floor){
  var rows=[],agg={},ok=0,n=0;
  function add(name,k,pl){
    var s=statsP(k,pl);if(!s.n)return;
    rows.push({name:name,n:s.n,st:s.st});ok+=s.st[0];n+=s.n;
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
  return{rows:rows,ok:ok,n:n,list:list,title:scope==='A'?'Todas las áreas':gName(scope)+(floor?', '+placeName(floor):'')};
}
function rr(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function wrapText(ctx,txt,max){
  var words=txt.split(' '),lines=[],cur='';
  words.forEach(function(w){var t=cur?cur+' '+w:w;if(ctx.measureText(t).width>max&&cur){lines.push(cur);cur=w}else cur=t});
  if(cur)lines.push(cur);
  return lines;
}
async function drawReport(scope,floor){
  var d=reportData(scope,floor),nd=need();
  var ped=PIECES.map(function(p){return{n:p[1],c:Math.max(0,nd.req[p[0]]-(S.stock[p[0]]||0))}}).filter(function(x){return x.c});
  if(document.fonts&&document.fonts.ready){try{await document.fonts.ready}catch(e){}}
  var C={bg:'#ffffff',fg:'#16202a',mu:'#566473',ln:'#d3dae2',tr:'#e9eef3',ok:'#2f9e6a',bad:'#d14343',low:'#7d5fd0',warn:'#d9a21b'};
  var FD='"Space Grotesk", Inter, system-ui, sans-serif',FB='Inter, system-ui, sans-serif';
  var Wd=1080,P=64,cv=document.createElement('canvas'),ctx=cv.getContext('2d');
  ctx.font='400 30px '+FB;
  var insLines=[];
  (ped.length?ped.map(function(x){return x.n+': '+x.c}):['Sin insumos por pedir.']).forEach(function(s){insLines=insLines.concat(wrapText(ctx,s,Wd-2*P))});
  var nl=Math.min(8,d.list.length),more=d.list.length-nl;
  var H=P+170+70+Math.max(1,d.rows.length)*100+40+(84+Math.max(1,nl)*46+(more?44:0))+40+(84+insLines.length*44)+60+P;
  cv.width=Wd;cv.height=H;
  ctx.fillStyle=C.bg;ctx.fillRect(0,0,Wd,H);
  var y=P;
  ctx.textBaseline='alphabetic';
  ctx.fillStyle=C.fg;ctx.font='600 54px '+FD;ctx.textAlign='left';ctx.fillText('Status de iluminación',P,y+50);
  ctx.fillStyle=C.mu;ctx.font='400 30px '+FB;ctx.fillText(d.title,P,y+100);ctx.fillText(now(),P,y+142);
  var pct=d.n?Math.round(d.ok*100/d.n):0;
  ctx.textAlign='right';ctx.fillStyle=pct>=90?C.ok:pct>=75?C.warn:C.bad;ctx.font='600 100px '+FD;ctx.fillText(d.n?pct+'%':'-',Wd-P,y+96);
  ctx.fillStyle=C.mu;ctx.font='400 28px '+FB;ctx.fillText(d.n?'operativas, '+d.ok+' de '+d.n:'sin lámparas',Wd-P,y+140);
  y+=170;
  ctx.textAlign='left';var lx=P;
  [['Ok',C.ok],['Falla',C.bad],['Baja luz',C.low],['Intermitente',C.warn]].forEach(function(g){
    ctx.fillStyle=g[1];rr(ctx,lx,y+14,24,24,5);ctx.fill();
    ctx.fillStyle=C.mu;ctx.font='400 28px '+FB;ctx.fillText(g[0],lx+34,y+36);lx+=34+ctx.measureText(g[0]).width+40;
  });
  y+=70;
  if(!d.rows.length){ctx.fillStyle=C.mu;ctx.font='400 30px '+FB;ctx.fillText('Sin lámparas registradas.',P,y+40);y+=100}
  d.rows.forEach(function(r){
    ctx.fillStyle=C.fg;ctx.font='500 32px '+FB;ctx.textAlign='left';ctx.fillText(r.name,P,y+34);
    ctx.fillStyle=C.mu;ctx.font='400 28px '+FB;ctx.textAlign='right';ctx.fillText(r.st[0]+' de '+r.n,Wd-P,y+34);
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
function repName(){var d=new Date();return'status-iluminacion-'+d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+'-'+pad(d.getHours())+pad(d.getMinutes())+'.png'}
function prepRep(msg){
  if(rep.key===msg&&rep.file)return;
  rep={key:'',file:null,canvas:null};
  clearTimeout(repT);
  repT=setTimeout(async function(){
    var sh=S.sheet;if(!sh||sh.type!=='status')return;
    var key=statusMsg(sh.scope,sh.floor);
    try{
      var cv=await drawReport(sh.scope,sh.floor);
      var blob=await new Promise(function(r){cv.toBlob(r,'image/png')});
      if(!blob)return;
      rep={key:key,canvas:cv,file:new File([blob],repName(),{type:'image/png'})};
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
  if(S.view==='personas'&&!S.admin)S.view='pasillos';
  if(S.view==='historial'&&S.ro)S.view='pasillos';
  VIEWS.forEach(function(v){
    $('#v-'+v).hidden=S.view!==v;
    var a=$('#nav-'+v);if(S.view===v)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  $('#nav-personas').hidden=!S.admin;
  $('#nav-historial').hidden=S.ro;
  var nd=need(),nb=$('#nb');nb.hidden=!nd.tot;nb.textContent=nd.tot;
  if(S.view==='pasillos')renderPasillos();
  else if(S.view==='insumos')renderInsumos(nd);
  else if(S.view==='historial')renderHist();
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
    if(!S.ro)h+='<div class="emtg"><button type="button" class="link" data-act="emEdit">'+(S.emEdit?'Ocultar filas de emergencia vacías':'Agregar lámparas de emergencia por piso')+'</button></div>';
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
        if(S.emEdit&&!S.ro&&em.length<MAXA)h+='<button type="button" class="add sm" data-act="addEm" data-k="'+ef+'">+ Emergencia</button>';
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
  $('#areas-hint').textContent='Agrega las lámparas de cada área durante el recorrido. Cada lámpara nueva copia el tipo de la anterior; tócala para corregirlo.';
  AREAS[k].forEach(function(a){
    var ls=lamps(k,a[0]);
    h+='<div class="area"><div class="area-h"><strong>'+a[1]+'</strong><span>'+plural(ls.length,'lámpara','lámparas')+'</span></div><div class="area-l">';
    h+=ls.map(function(l,i){return chip(k,a[0],i,l)}).join('');
    if(!S.ro&&ls.length<MAXA)h+='<button type="button" class="add" data-act="addLamp" data-k="'+a[0]+'">+ Agregar</button><button type="button" class="add" data-act="addEm" data-k="'+a[0]+'">+ Emergencia</button>';
    else if(!ls.length)h+='<span class="hint">Sin lámparas registradas.</span>';
    h+='</div></div>';
  });
  keepFocus(box,function(){box.innerHTML=h});
}
function renderParking(){
  var box=$('#areas'),sec=S.psec,h='';
  $('#areas-t').textContent='Estacionamiento';
  $('#areas-hint').textContent='El nivel 1 es el de la entrada. Toca "+" en un nivel para agregar lámparas T8, bombillos E27 o lámparas de emergencia.';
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
function savePerson(mail,r){
  return people.save(mail,{edita:r!=='lector',admin:r==='admin'}).then(function(){return true},function(){toast('No se pudo guardar el cambio. Revisa tu permiso y la conexión.');return false});
}
function renderInsumos(nd){
  var h='';
  PIECES.forEach(function(p){
    var k=p[0],st=S.stock[k]||0,ped=Math.max(0,nd.req[k]-st);
    h+='<tr><td>'+p[1]+'</td><td>'+nd.req[k]+'</td><td>';
    if(S.ro)h+=st;
    else h+='<span class="stp"><button type="button" data-act="stk" data-k="'+k+'" data-d="-1" aria-label="Quitar 1 '+p[1]+' de bodega">−</button><output>'+st+'</output><button type="button" data-act="stk" data-k="'+k+'" data-d="1" aria-label="Agregar 1 '+p[1]+' a bodega">+</button></span>';
    h+='</td><td class="ped'+(ped?'':' z')+'">'+ped+'</td></tr>';
  });
  var tb=$('#tbl');keepFocus(tb,function(){tb.innerHTML=h});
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
  var ty=(W.indexOf(e.w)>=0?e.w+' W ':'')+(e.d?'con driver':'sin driver');
  function names(a){return(Array.isArray(a)?a:[]).filter(function(p){return PNAME[p]}).map(function(p){return PNAME[p]}).join(', ')}
  if(e.a==='st'&&oki&&ST[e.from]&&ST[e.to])return loc+': '+ST[e.from]+' → '+ST[e.to];
  if(e.a==='rep'&&oki){
    if(Array.isArray(e.ps)){var dn=names(e.dn);return loc+': reemplazada'+(dn?', se descontó de bodega: '+dn:', sin descuento de bodega')}
    return loc+': reemplazada'+(PNAME[e.p]?(e.disc?', se descontó 1 '+PNAME[e.p]+' de bodega':', sin descuento de bodega'):'');
  }
  if(e.a==='tipo'&&oki)return e.t==='E27'?loc+': bombillo E27 '+(EW.indexOf(e.w)>=0?e.w+' W':''):loc+': tipo '+ty;
  if(e.a==='tipoPiso'&&okf)return gName(e.k)+', '+placeName(e.f)+': '+(typeof e.f==='number'?'todo el piso':'toda el área')+' como '+ty;
  if(e.a==='alta'&&okf)return gName(e.k)+', '+placeName(e.f)+': '+(TNAME[e.t]||'lámpara')+' agregada';
  if(e.a==='baja'&&oki)return loc+': lámpara quitada';
  if(e.a==='tipoTorre'&&t)return gName(e.k)+': '+(e.k==='C'?'todas las áreas':'toda la torre')+' como '+ty;
  if(e.a==='migra')return'Áreas compartidas: lámparas pasadas desde la estructura anterior';
  if(e.a==='nivel'&&PNAMES[e.sec])return'Estacionamiento, '+PNAMES[e.sec].toLowerCase()+': de '+(+e.from||0)+' a '+(+e.to||0)+' niveles';
  if(e.a==='copiaNivel'&&okf)return'Estacionamiento, '+placeName(e.f)+': copiado a '+plural(+e.n||0,'nivel vacío','niveles vacíos');
  if(e.a==='stock'&&PNAME[e.p])return'Bodega, '+PNAME[e.p]+': '+(+e.from||0)+' → '+(+e.to||0);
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
  var nm=function(a,j){return a.map(function(p){return PNAME[p]}).join(j)};
  if(!have.length)return'Reemplazada: marcar Ok (bodega sin '+nm(ps,' ni ')+')';
  return'Reemplazada: descontar de bodega '+nm(have,' y ')+(miss.length?' (sin '+nm(miss,' ni ')+' en bodega)':'');
}
function renderLampSheet(){
  var sh=S.sheet,k=sh.k,f=sh.f,i=sh.i,t=T[k],isF=typeof f==='number',l=lamps(k,f)[i],box=$('#sheet');
  if(!l)return closeSheet();
  var sub='Lámpara '+(i+1)+(isF?', '+t.zoneOf[i]:'')+(l.t?', '+typeText(l):'');
  var h='<div class="sh-head"><div><h2 id="sh-t">'+gName(k)+', '+placeName(f)+'</h2><p class="sub">'+sub+'</p></div><button type="button" class="x" data-act="close">Cerrar</button></div>';
  if(S.ro){
    h+='<p>'+(l.t==='T8'?l.tu.map(function(u,j){return'Tubo '+(j+1)+': '+ST[u.st]}).join('. '):'Estado: '+ST[l.st])+'. Tipo: '+typeText(l)+'.</p><p class="hint">Tu acceso es de solo lectura.</p>';
  }else if(l.t==='T8'){
    l.tu.forEach(function(u,j){
      var x=' data-t="'+j+'"';
      h+='<fieldset class="tube"><legend>Tubo '+(j+1)+'</legend>'+segSt('tst',u.st,x);
      if(u.st){
        h+='<span class="lbl">Qué se cambia</span>'+segRp('trp',u.rp,'Tubo',x);
        h+='<button type="button" class="btn full" data-act="trep" data-t="'+j+'">'+repLabel(partsFor(u.rp,'T8','ST8')).replace('Reemplazada','Tubo '+(j+1)+' reemplazado')+'</button>';
      }
      h+='</fieldset>';
    });
  }else if(l.t==='E27'){
    h+='<fieldset><legend>Estado</legend>'+segSt('st',l.st)+'</fieldset>';
    h+='<fieldset><legend>Potencia</legend><div class="seg">'+EW.map(function(w){return'<button type="button" data-act="w" data-v="'+w+'" aria-pressed="'+(l.w===w)+'">'+w+' W</button>'}).join('')+'</div></fieldset>';
    if(l.st){
      h+='<fieldset><legend>Qué se cambia</legend>'+segRp('rp',l.rp,'Bombillo')+'</fieldset>';
      var r=needsOf(l);
      h+=r.u?'<p class="hint">Elige la potencia para poder pedir el bombillo.</p>':'<button type="button" class="btn full" data-act="rep">'+repLabel(r.p)+'</button>';
    }
  }else if(l.t==='EM'){
    h+='<fieldset><legend>Estado</legend>'+segSt('st',l.st)+'</fieldset>';
    if(l.st)h+='<button type="button" class="btn full" data-act="rep">'+repLabel(['EM'])+'</button>';
  }else{
    var p=piece(l);
    h+='<fieldset><legend>Estado</legend>'+segSt('st',l.st)+'</fieldset>';
    if(l.st&&p)h+='<button type="button" class="btn full" data-act="rep">'+repLabel([p])+'</button>';
    h+='<fieldset><legend>Potencia</legend><div class="seg">'+W.map(function(w){return'<button type="button" data-act="w" data-v="'+w+'" aria-pressed="'+(l.w===w)+'">'+w+' W</button>'}).join('')+'</div></fieldset>';
    h+='<fieldset><legend>Driver</legend><div class="seg"><button type="button" data-act="d" data-v="1" aria-pressed="'+(l.d===true)+'">Con driver</button><button type="button" data-act="d" data-v="0" aria-pressed="'+(l.d===false)+'">Sin driver</button></div></fieldset>';
    if(p)h+='<div class="acts"><button type="button" class="btn" data-act="applyFloor">'+(isF?'Mismo tipo en todo el piso':'Mismo tipo en toda el área')+'</button><button type="button" class="btn" data-act="applyTower">'+(sh.confirm?'Confirmar: cambia '+stats(k,0).panels+' lámparas':(k==='C'?'Mismo tipo en todas las compartidas':'Mismo tipo en toda la torre'))+'</button></div>';
    else h+='<p class="hint">Elige potencia y driver para confirmar el tipo. Después puedes copiarlo a todo el piso o a toda la torre.</p>';
  }
  if(!S.ro&&!isF)h+='<button type="button" class="btn danger full" data-act="remove">'+(sh.rm?'Confirmar: quitar esta lámpara':'Quitar esta lámpara')+'</button>';
  var evs=S.ro?[]:allEvents().filter(function(e){return e.k===k&&e.f===f&&e.i===i}).slice(0,3);
  if(evs.length)h+='<div><span class="lbl">Últimos cambios</span><ul class="mini">'+evs.map(function(e){return'<li>'+esc(fmt(e.ts))+': '+esc(desc(e).split(': ').slice(1).join(': '))+'</li>'}).join('')+'</ul></div>';
  keepFocus(box,function(){box.innerHTML=h});
}
function emptyLevels(f){return levels(f.charAt(0)).filter(function(x){return x!==f&&!lamps('E',x).length})}
function renderAddSheet(){
  var sh=S.sheet,k=sh.k,f=sh.f,ls=lamps(k,f),box=$('#sheet');
  var h='<div class="sh-head"><div><h2 id="sh-t">'+gName(k)+', '+placeName(f)+'</h2><p class="sub">'+plural(ls.length,'lámpara','lámparas')+'</p></div><button type="button" class="x" data-act="close">Cerrar</button></div>';
  h+='<div class="acts">'+[['T8','+ Lámpara T8'],['E27','+ Bombillo E27'],['EM','+ Emergencia']].map(function(x){return'<button type="button" class="btn" data-act="addT" data-v="'+x[0]+'">'+x[1]+'</button>'}).join('')+'</div>';
  h+=sh.last?'<p class="hint">Agregado: '+sh.last+'. Puedes seguir agregando o tocar Cerrar.</p>':'<p class="hint">Cada toque agrega una lámpara. La T8 se registra con sus dos tubos.</p>';
  if(isLevel(f)&&ls.length){
    var el=emptyLevels(f).length;
    h+=el?'<button type="button" class="btn full" data-act="copyLevel">'+(sh.cf?'Confirmar: copiar a '+plural(el,'nivel vacío','niveles vacíos'):'Copiar este nivel a los niveles vacíos de la sección')+'</button>':'<p class="hint">No quedan niveles vacíos en esta sección para copiar.</p>';
  }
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
  h+='</div><pre class="msg" id="msg-st"></pre>';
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
  if(S.ro||!PNAME[k])return;
  var cur=S.stock[k]||0,nv=Math.max(0,Math.min(999,cur+dlt));
  if(nv===cur)return;
  if(!(k in stkFrom))stkFrom[k]=cur;
  var o=Object.assign({},S.stock);o[k]=nv;S.stock=o;
  writeStock();
  clearTimeout(stkT[k]);
  stkT[k]=setTimeout(function(){var from=stkFrom[k];delete stkFrom[k];var to=S.stock[k]||0;if(from!==to)addLog({a:'stock',p:k,from:from,to:to})},2000);
  render();
}
function newLamp(type,list){
  if(type==='T8')return{t:'T8',tu:[{st:0,rp:'p'},{st:0,rp:'p'}]};
  if(type==='E27'){var prev=list.filter(function(x){return x.t==='E27'&&x.w}).pop();return{t:'E27',w:prev?prev.w:0,st:0,rp:'p'}}
  return{t:'EM',st:0};
}
function shareAct(a){
  var el=$('#msg-st');if(S.ro||!el)return;
  var msg=el.textContent;
  if(!rep.file||rep.key!==msg){toast('Preparando la imagen. Intenta de nuevo en un segundo.');prepRep(msg);return}
  if(a==='saveImg'){
    var ln=document.createElement('a');ln.href=rep.canvas.toDataURL('image/png');ln.download=rep.file.name;
    document.body.appendChild(ln);ln.click();ln.remove();toast('Imagen guardada en descargas.');return;
  }
  if(!navigator.canShare||!navigator.canShare({files:[rep.file]})){toast('Este navegador no permite compartir imágenes. Usa Guardar imagen y adjúntala en WhatsApp.');return}
  navigator.share({files:[rep.file],text:msg}).catch(function(e){if(!e||e.name!=='AbortError')toast('No se pudo compartir. Usa Guardar imagen.')});
}
function act(a,d){
  if(a==='close')return closeSheet();
  if(a==='status'){if(S.ro)return;S.sheet={type:'status',scope:S.tower,floor:0};buildStatusSheet();return openSheet()}
  if(a==='shareImg'||a==='saveImg')return shareAct(a);
  if(a==='stk')return stockStep(d.k,+d.d);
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
  if(a==='addLamp'){
    if(S.ro||!S.loaded||S.tower==='E'||!isArea(S.tower,d.k))return;
    var cur=clone(lamps(S.tower,d.k));
    if(cur.length>=MAXA)return;
    var prev=cur.filter(function(x){return!x.t}).pop();
    cur.push({w:prev?prev.w:0,d:prev?prev.d:null,st:0});
    setFloor(S.tower,d.k,cur);addLog({a:'alta',k:S.tower,f:d.k});
    return render();
  }
  if(a==='addEm'){
    if(S.ro||!S.loaded||!validPlace(S.tower,d.k)||typeof d.k!=='string')return;
    var el=clone(lamps(S.tower,d.k));
    if(el.length>=MAXA)return;
    el.push(newLamp('EM',el));setFloor(S.tower,d.k,el);addLog({a:'alta',k:S.tower,f:d.k,t:'EM'});
    return render();
  }
  if(a==='addMenu'){
    if(S.ro||!S.loaded||S.tower!=='E'||!validPlace('E',d.k))return;
    S.sheet={type:'add',k:'E',f:d.k,last:'',cf:false};renderAddSheet();return openSheet();
  }
  var sh=S.sheet;
  if(sh&&sh.type==='add'){
    if(S.ro)return;
    var al=clone(lamps(sh.k,sh.f));
    if(a==='addT'){
      if(['T8','E27','EM'].indexOf(d.v)<0||al.length>=MAXA)return;
      al.push(newLamp(d.v,al));setFloor(sh.k,sh.f,al);addLog({a:'alta',k:sh.k,f:sh.f,t:d.v});
      sh.cf=false;sh.last=TNAME[d.v]+' ('+plural(al.length,'lámpara','lámparas')+' en '+placeName(sh.f)+')';
    }else if(a==='copyLevel'){
      var targets=emptyLevels(sh.f);
      if(!isLevel(sh.f)||!al.length||!targets.length)return;
      if(!sh.cf)sh.cf=true;
      else{
        var base=al.map(function(x){return x.t==='T8'?{t:'T8',tu:[{st:0,rp:'p'},{st:0,rp:'p'}]}:x.t==='E27'?{t:'E27',w:x.w,st:0,rp:'p'}:{t:'EM',st:0}});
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
    toast(got.length?'Lámpara en Ok. Se descontó de bodega: '+got.map(function(p){return PNAME[p]}).join(', ')+'.':'Lámpara en Ok. La bodega no tenía esas piezas.');
  }else if(a==='trep'){
    if(!u||!u.st)return;
    var tp=partsFor(u.rp,'T8','ST8'),tgot=takeStock(tp),twas=u.st;u.st=0;u.rp='p';setFloor(k,f,arr);
    addLog({a:'rep',k:k,f:f,i:i,tb:j,ps:tp,dn:tgot,from:twas});
    toast(tgot.length?'Tubo '+(j+1)+' en Ok. Se descontó de bodega: '+tgot.map(function(p){return PNAME[p]}).join(', ')+'.':'Tubo '+(j+1)+' en Ok. La bodega no tenía esas piezas.');
  }else if(a==='applyFloor'){
    if(l.t||!piece(l))return;
    var cnt=0;
    setFloor(k,f,arr.map(function(x){if(x.t)return x;cnt++;return{w:l.w,d:l.d,st:x.st}}));
    addLog({a:'tipoPiso',k:k,f:f,w:l.w,d:l.d});
    toast('Tipo aplicado a '+plural(cnt,'lámpara','lámparas')+' en '+placeName(f)+'.');
  }else if(a==='applyTower'){
    if(l.t||!piece(l))return;
    if(!sh.confirm)sh.confirm=true;
    else{
      sh.confirm=false;
      places(k).forEach(function(q){
        var ls=lamps(k,q);
        if(typeof q!=='number'&&!ls.some(function(x){return!x.t}))return;
        setFloor(k,q,ls.map(function(x){return x.t?x:{w:l.w,d:l.d,st:x.st}}));
      });
      addLog({a:'tipoTorre',k:k,w:l.w,d:l.d});
      toast('Tipo aplicado a '+stats(k,0).panels+' lámparas en '+gName(k)+'.');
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
    PIECES.forEach(function(p){var n=Math.floor(+raw[p[0]]);o[p[0]]=n>0?Math.min(n,999):0});
    S.stock=o;render();
  },function(){});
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
