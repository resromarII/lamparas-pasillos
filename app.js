(function(){
'use strict';
var $=function(s){return document.querySelector(s)};
var T={
  N:{name:'Norte',floors:14,z:[['Oeste','ala oeste',2],['Asc.','ascensores',1],['Esc.','escaleras',1],['Este','ala este',2]]},
  S:{name:'Sur',floors:17,z:[['Ascensores','ascensores',2],['Escaleras','escaleras',2]]},
  C:{name:'Comunes',floors:0,z:[]}
};
Object.keys(T).forEach(function(k){var t=T[k];t.zoneOf=[];t.z.forEach(function(z){for(var i=0;i<z[2];i++)t.zoneOf.push(z[1])});t.n=t.zoneOf.length});
var W=[18,24,36];
var PIECES=[];
W.forEach(function(w){PIECES.push(['D'+w,'Driver '+w+' W'])});
W.forEach(function(w){PIECES.push(['L'+w,'Lámpara '+w+' W sin driver'])});
var PNAME={};PIECES.forEach(function(p){PNAME[p[0]]=p[1]});
var ST=['Ok','Falla','Intermitente','Baja luminosidad'],STL=['ok','falla','intermitente','baja luminosidad'],STORD=[0,1,3,2];
var VIEWS=['pasillos','insumos','historial','personas'];
var GROUPS=['N','S','C'];
var TAREAS=[['pb','PB'],['bas','Cuarto de basura'],['ele','Cuarto eléctrico'],['bom','Cuarto de bombas']];
var AREAS={N:TAREAS,S:TAREAS,C:[['ent','Entrada principal'],['pasc','Pasillo central (centro)'],['pasn','Pasillo central (ala norte)'],['pass','Pasillo central (ala sur)'],['patc','Patio central'],['patt','Patio trasero'],['sal','Salón de fiestas']]};
var ANAME={pas:'Pasillo central'};GROUPS.forEach(function(g){AREAS[g].forEach(function(a){ANAME[a[0]]=a[1]})});
var MIG=[['ent','ent','Entrada principal'],['pas','pasc','Pasillo central (centro)']];
var ROLES=[['admin','Administra personas y registra'],['editor','Registra lámparas'],['lector','Solo consulta']];
var MAXA=60;
var S={tower:'N',view:'pasillos',floors:{},legacy:{},stock:{},logs:{},loaded:false,slow:false,err:false,ro:false,local:false,uid:null,sheet:null,admin:false,people:[],pRm:null};
var db=null,user=null,people=null,me='',pend={},busy={},stkFrom={},stkT={},lastLamp=null,histRun=0,toastT=null;

try{var tw=localStorage.getItem('torre');if(tw==='N'||tw==='S'||tw==='C')S.tower=tw}catch(e){}
function gName(k){return k==='C'?'Áreas compartidas':'Torre '+T[k].name}
function isArea(k,f){return!!AREAS[k]&&AREAS[k].some(function(a){return a[0]===f})}

function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fid(k,f){return typeof f==='number'?k+(f<10?'0':'')+f:k+'-'+f}
function blank(k){var a=[];for(var i=0;i<T[k].n;i++)a.push({w:0,d:null,st:0});return a}
function norm(k,raw){var arr=raw&&Array.isArray(raw.l)?raw.l:[];return blank(k).map(function(b,i){var x=arr[i]||{};return{w:W.indexOf(x.w)>=0?x.w:0,d:x.d===true?true:x.d===false?false:null,st:x.st===1||x.st===2||x.st===3?x.st:0}})}
function clean(x){x=x||{};return{w:W.indexOf(x.w)>=0?x.w:0,d:x.d===true?true:x.d===false?false:null,st:x.st===1||x.st===2||x.st===3?x.st:0}}
function normArea(raw){var arr=raw&&Array.isArray(raw.l)?raw.l:[];return arr.slice(0,MAXA).map(clean)}
function lamps(k,f){return S.floors[fid(k,f)]||(typeof f==='number'?blank(k):[])}
function places(k){var a=[];for(var f=1;f<=T[k].floors;f++)a.push(f);AREAS[k].forEach(function(x){a.push(x[0])});return a}
function validPlace(k,f){var t=T[k];return!!t&&(typeof f==='number'?Number.isInteger(f)&&f>=1&&f<=t.floors:typeof f==='string'&&!!ANAME[f])}
function placeName(f){return typeof f==='number'?'piso '+f:(f==='pb'?'PB':ANAME[f].toLowerCase())}
function placeCap(f){return typeof f==='number'?'Piso '+f:ANAME[f]}
function lampName(k,f,i){return'L'+(i+1)+(typeof f==='number'?' '+T[k].zoneOf[i]:'')}
function piece(l){return l.w&&l.d!==null?(l.d?'D':'L')+l.w:null}
function typeText(l){if(!l.w&&l.d===null)return'tipo por confirmar';return(l.w?l.w+' W':'potencia por confirmar')+(l.d===null?', driver por confirmar':l.d?' con driver':' sin driver')}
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
function addLog(ev){
  ev.ts=Date.now();ev.by=S.uid;
  var d=new Date(ev.ts),m=d.getFullYear()+'-'+(d.getMonth()<9?'0':'')+(d.getMonth()+1);
  var arr=(S.logs[m]||[]).concat([ev]).slice(-1500);
  S.logs[m]=arr;write('log/'+m,{m:m,ev:arr});
}

/* ---- calculos ---- */
function stats(k,f){
  var t=T[k],o={n:0,st:[0,0,0,0],w:{0:0,18:0,24:0,36:0},dy:0,dn:0,du:0,unc:0,issues:[]};
  (f?[f]:places(k)).forEach(function(p){lamps(k,p).forEach(function(l,i){
    o.n++;o.st[l.st]++;o.w[l.w]++;
    if(l.d===null)o.du++;else if(l.d)o.dy++;else o.dn++;
    if(!piece(l))o.unc++;
    if(l.st)o.issues.push({f:p,i:i,l:l});
  })});
  return o;
}
function need(){
  var req={},unk=0;PIECES.forEach(function(p){req[p[0]]=0});
  GROUPS.forEach(function(k){places(k).forEach(function(f){lamps(k,f).forEach(function(l){if(!l.st)return;var p=piece(l);if(p)req[p]++;else unk++})})});
  var tot=0;PIECES.forEach(function(p){tot+=Math.max(0,req[p[0]]-(S.stock[p[0]]||0))});
  return{req:req,unk:unk,tot:tot};
}
function statusMsg(scope,floor){
  var ks=scope==='A'?GROUPS:[scope];
  var t='*Status lámparas de pasillo*\n'+now()+'\n';
  ks.forEach(function(k){
    var f=ks.length===1&&floor?floor:0,s=stats(k,f);
    t+='\n*'+gName(k)+(f?', '+placeName(f):'')+'* ('+s.n+(s.n===1?' lámpara':' lámparas')+')\n';
    if(!s.n){t+='Sin lámparas registradas.\n';return}
    t+='Ok '+s.st[0]+' | Falla '+s.st[1]+' | Baja luminosidad '+s.st[3]+' | Intermitente '+s.st[2]+'\n';
    var w=W.filter(function(x){return s.w[x]}).map(function(x){return x+' W: '+s.w[x]});
    if(s.w[0])w.push('potencia por confirmar: '+s.w[0]);
    t+='Distribución: '+w.join(', ')+'\n';
    var d=[];if(s.dy)d.push('con driver: '+s.dy);if(s.dn)d.push('sin driver: '+s.dn);if(s.du)d.push('por confirmar: '+s.du);
    t+='Drivers: '+d.join(', ')+'\n';
    if(!f){
      var ar=AREAS[k].map(function(a){return{n:a[1],c:lamps(k,a[0]).length}}).filter(function(a){return a.c});
      if(ar.length)t+='Por área: '+ar.map(function(a){return a.n+' '+a.c}).join(', ')+'\n';
    }
    if(s.issues.length){
      t+='Novedades:\n';
      s.issues.forEach(function(x){t+='- '+placeCap(x.f)+', '+lampName(k,x.f,x.i)+': '+STL[x.l.st]+' ('+typeText(x.l)+')\n'});
    }else t+='Sin novedades.\n';
  });
  return t.trim();
}
function insMsg(nd){
  var t='*Solicitud de insumos, lámparas de pasillo*\n'+now()+'\n\n',used=false;
  PIECES.forEach(function(p){var st=S.stock[p[0]]||0,ped=Math.max(0,nd.req[p[0]]-st);if(nd.req[p[0]]&&st)used=true;if(ped)t+=p[1]+': '+ped+'\n'});
  if(!nd.tot)t+='Sin requerimientos por ahora.\n';
  else t+='\nTotal a pedir: '+nd.tot+(nd.tot===1?' pieza':' piezas')+'\n';
  if(used)t+='Ya se descontó lo que hay en bodega.\n';
  if(nd.unk)t+='Pendiente: '+nd.unk+(nd.unk===1?' lámpara con novedad sin tipo confirmado.':' lámparas con novedad sin tipo confirmado.')+'\n';
  return t.trim();
}
function waUrl(m){return'https://wa.me/?text='+encodeURIComponent(m)}

/* ---- render ---- */
function keepFocus(box,fn){
  var a=document.activeElement,sel=null;
  if(a&&box.contains(a)){
    if(a.id)sel='#'+a.id;
    else if(a.dataset&&a.dataset.act){sel='[data-act="'+a.dataset.act+'"]';['v','k','d'].forEach(function(n){if(a.dataset[n]!==undefined)sel+='[data-'+n+'="'+a.dataset[n]+'"]'})}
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
  if(S.sheet){if(S.sheet.type==='lamp')renderLampSheet();else updateStatusMsg()}
}
function renderPasillos(){
  GROUPS.forEach(function(k){$('#tw-'+k).setAttribute('aria-pressed',String(S.tower===k))});
  var t=T[S.tower],s=stats(S.tower,0);
  $('#stats').innerHTML='<div><dt>Ok</dt><dd class="ok">'+s.st[0]+'</dd></div><div><dt>Falla</dt><dd class="bad">'+s.st[1]+'</dd></div><div><dt>Baja luz</dt><dd class="low">'+s.st[3]+'</dd></div><div><dt>Interm.</dt><dd class="warn">'+s.st[2]+'</dd></div><div><dt>Sin tipo</dt><dd>'+s.unc+'</dd></div>';
  renderMig();
  $('#open-status').hidden=S.ro;
  var pn=$('#pend-note'),unc=s.unc;
  pn.hidden=!S.loaded||!unc;
  pn.textContent='Primer recorrido: toca cada lámpara para registrar su potencia y si lleva driver. Faltan '+unc+' de '+s.n+' en esta sección.';
  var g=$('#grid');
  g.hidden=S.loaded&&!t.floors;
  if(!S.loaded){g.innerHTML='<p class="empty">Cargando el estado de las lámparas…</p>';$('#areas').innerHTML='';return}
  var h='<div class="zrow"><span class="fl">Piso</span><div class="zones">'+t.z.map(function(z){return'<span class="zl" style="width:calc(var(--lamp)*'+z[2]+' + '+(z[2]-1)*6+'px)">'+z[0]+'</span>'}).join('')+'</div></div>';
  for(var f=t.floors;f>=1;f--){
    var ls=lamps(S.tower,f),i=0;
    h+='<div class="frow"><span class="fl">'+f+'</span><div class="zones">';
    t.z.forEach(function(z){
      h+='<span class="zone">';
      for(var j=0;j<z[2];j++,i++){
        var l=ls[i];
        h+='<button type="button" class="lamp st'+l.st+' '+(l.d===null?'du':l.d?'dy':'dn')+'" data-f="'+f+'" data-i="'+i+'" aria-label="Piso '+f+', lámpara '+(i+1)+', '+z[1]+', '+typeText(l)+', '+STL[l.st]+'">'+(l.w||'?')+'</button>';
      }
      h+='</span>';
    });
    h+='</div></div>';
  }
  keepFocus(g,function(){g.innerHTML=h});
  renderAreas();
}
function renderAreas(){
  var k=S.tower,box=$('#areas'),h='';
  $('#areas-t').textContent=k==='C'?'Áreas compartidas por las dos torres':'Áreas de la Torre '+T[k].name;
  AREAS[k].forEach(function(a){
    var ls=lamps(k,a[0]);
    h+='<div class="area"><div class="area-h"><strong>'+a[1]+'</strong><span>'+ls.length+(ls.length===1?' lámpara':' lámparas')+'</span></div><div class="area-l">';
    ls.forEach(function(l,i){h+='<button type="button" class="lamp st'+l.st+' '+(l.d===null?'du':l.d?'dy':'dn')+'" data-f="'+a[0]+'" data-i="'+i+'" aria-label="'+a[1]+', lámpara '+(i+1)+', '+typeText(l)+', '+STL[l.st]+'">'+(l.w||'?')+'</button>'});
    if(!S.ro&&ls.length<MAXA)h+='<button type="button" class="add" data-act="addLamp" data-k="'+a[0]+'">+ Agregar</button>';
    else if(!ls.length)h+='<span class="hint">Sin lámparas registradas.</span>';
    h+='</div></div>';
  });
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
  u.textContent=nd.unk+(nd.unk===1?' lámpara con novedad no tiene':' lámparas con novedad no tienen')+' tipo confirmado y no entran en el conteo. Confirma su potencia y driver en Pasillos.';
  $('#req').hidden=S.ro;
  if(S.ro){$('#msg-in').textContent='';$('#wa-in').href='https://wa.me/'}
  else{var m=insMsg(nd);$('#msg-in').textContent=m;$('#wa-in').href=waUrl(m)}
}
function desc(e){
  var t=T[e.k],okf=validPlace(e.k,e.f),oki=okf&&Number.isInteger(e.i)&&e.i>=0&&e.i<(typeof e.f==='number'?t.n:MAXA);
  var loc=oki? gName(e.k)+', '+placeName(e.f)+', '+lampName(e.k,e.f,e.i):'';
  var ty=(W.indexOf(e.w)>=0?e.w+' W ':'')+(e.d?'con driver':'sin driver');
  if(e.a==='st'&&oki&&ST[e.from]&&ST[e.to])return loc+': '+ST[e.from]+' → '+ST[e.to];
  if(e.a==='rep'&&oki)return loc+': reemplazada'+(PNAME[e.p]?(e.disc?', se descontó 1 '+PNAME[e.p]+' de bodega':', sin descuento de bodega'):'');
  if(e.a==='tipo'&&oki)return loc+': tipo '+ty;
  if(e.a==='tipoPiso'&&okf)return gName(e.k)+', '+placeName(e.f)+': '+(typeof e.f==='number'?'todo el piso':'toda el área')+' como '+ty;
  if(e.a==='alta'&&okf)return gName(e.k)+', '+placeName(e.f)+': lámpara agregada';
  if(e.a==='baja'&&oki)return loc+': lámpara quitada';
  if(e.a==='tipoTorre'&&t)return gName(e.k)+': '+(e.k==='C'?'todas las áreas':'toda la torre')+' como '+ty;
  if(e.a==='migra')return'Áreas compartidas: lámparas pasadas desde la estructura anterior';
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
  var wasLamp=S.sheet.type==='lamp';S.sheet=null;$('#ov').hidden=true;$('#sheet').innerHTML='';
  var n=wasLamp&&lastLamp?document.querySelector('.lamp[data-f="'+lastLamp.f+'"][data-i="'+lastLamp.i+'"]'):$('#open-status');
  if(n)n.focus();
}
function renderLampSheet(){
  var sh=S.sheet,k=sh.k,f=sh.f,i=sh.i,t=T[k],isF=typeof f==='number',l=lamps(k,f)[i],box=$('#sheet');
  if(!l)return closeSheet();
  var p=piece(l);
  var h='<div class="sh-head"><div><h2 id="sh-t">'+gName(k)+', '+placeName(f)+'</h2><p class="sub">Lámpara '+(i+1)+(isF?', '+t.zoneOf[i]:'')+'</p></div><button type="button" class="x" data-act="close">Cerrar</button></div>';
  if(S.ro){
    h+='<p>Estado: '+ST[l.st]+'. Tipo: '+typeText(l)+'.</p><p class="hint">Tu acceso es de solo lectura.</p>';
  }else{
    h+='<fieldset><legend>Estado</legend><div class="seg wrap">'+STORD.map(function(v){return'<button type="button" class="s'+v+'" data-act="st" data-v="'+v+'" aria-pressed="'+(l.st===v)+'">'+ST[v]+'</button>'}).join('')+'</div></fieldset>';
    if(l.st&&p){
      var have=S.stock[p]||0;
      h+='<button type="button" class="btn full" data-act="rep">'+(have?'Reemplazada: descontar 1 '+PNAME[p]+' de bodega':'Reemplazada: marcar Ok (bodega sin '+PNAME[p]+')')+'</button>';
    }
    h+='<fieldset><legend>Potencia</legend><div class="seg">'+W.map(function(w){return'<button type="button" data-act="w" data-v="'+w+'" aria-pressed="'+(l.w===w)+'">'+w+' W</button>'}).join('')+'</div></fieldset>';
    h+='<fieldset><legend>Driver</legend><div class="seg"><button type="button" data-act="d" data-v="1" aria-pressed="'+(l.d===true)+'">Con driver</button><button type="button" data-act="d" data-v="0" aria-pressed="'+(l.d===false)+'">Sin driver</button></div></fieldset>';
    if(p)h+='<div class="acts"><button type="button" class="btn" data-act="applyFloor">'+(isF?'Mismo tipo en todo el piso':'Mismo tipo en toda el área')+'</button><button type="button" class="btn" data-act="applyTower">'+(sh.confirm?'Confirmar: cambia '+stats(k,0).n+' lámparas':(k==='C'?'Mismo tipo en todas las compartidas':'Mismo tipo en toda la torre'))+'</button></div>';
    else h+='<p class="hint">Elige potencia y driver para confirmar el tipo. Después puedes copiarlo a todo el piso o a toda la torre.</p>';
    if(!isF)h+='<button type="button" class="btn danger full" data-act="remove">'+(sh.rm?'Confirmar: quitar esta lámpara':'Quitar esta lámpara del área')+'</button>';
  }
  var evs=S.ro?[]:allEvents().filter(function(e){return e.k===k&&e.f===f&&e.i===i}).slice(0,3);
  if(evs.length)h+='<div><span class="lbl">Últimos cambios</span><ul class="mini">'+evs.map(function(e){return'<li>'+esc(fmt(e.ts))+': '+esc(desc(e).split(': ').slice(1).join(': '))+'</li>'}).join('')+'</ul></div>';
  keepFocus(box,function(){box.innerHTML=h});
}
function buildStatusSheet(){
  var sh=S.sheet,box=$('#sheet');
  var h='<div class="sh-head"><h2 id="sh-t">Mensaje de status</h2><button type="button" class="x" data-act="close">Cerrar</button></div>';
  h+='<div class="fields"><div><label class="lbl" for="sc-t">Sección</label><select id="sc-t"><option value="A"'+(sh.scope==='A'?' selected':'')+'>Todo</option><option value="N"'+(sh.scope==='N'?' selected':'')+'>Torre Norte</option><option value="S"'+(sh.scope==='S'?' selected':'')+'>Torre Sur</option><option value="C"'+(sh.scope==='C'?' selected':'')+'>Áreas compartidas</option></select></div>';
  if(sh.scope!=='A'){
    h+='<div><label class="lbl" for="sc-f">Piso o área</label><select id="sc-f"><option value="0">'+(sh.scope==='C'?'Todas las áreas':'Toda la torre')+'</option>';
    AREAS[sh.scope].forEach(function(a){h+='<option value="'+a[0]+'"'+(sh.floor===a[0]?' selected':'')+'>'+a[1]+'</option>'});
    for(var f=T[sh.scope].floors;f>=1;f--)h+='<option value="'+f+'"'+(sh.floor===f?' selected':'')+'>Piso '+f+'</option>';
    h+='</select></div>';
  }
  h+='</div><pre class="msg" id="msg-st"></pre><div class="acts"><a class="btn wa" id="wa-st" target="_blank" rel="noopener" href="https://wa.me/">Abrir en WhatsApp</a><button type="button" class="btn" data-copy="msg-st">Copiar texto</button></div><p class="hint">WhatsApp se abre con el texto listo y tú eliges el chat o grupo.</p>';
  keepFocus(box,function(){box.innerHTML=h});
  updateStatusMsg();
}
function updateStatusMsg(){
  var sh=S.sheet,el=$('#msg-st');if(!sh||sh.type!=='status'||!el)return;
  var m=statusMsg(sh.scope,sh.floor);el.textContent=m;$('#wa-st').href=waUrl(m);
}

/* ---- acciones ---- */
function stockStep(k,dlt){
  if(S.ro||!PNAME[k])return;
  var cur=S.stock[k]||0,nv=Math.max(0,Math.min(999,cur+dlt));
  if(nv===cur)return;
  if(!(k in stkFrom))stkFrom[k]=cur;
  var o={};Object.keys(S.stock).forEach(function(x){o[x]=S.stock[x]});o[k]=nv;S.stock=o;
  writeStock();
  clearTimeout(stkT[k]);
  stkT[k]=setTimeout(function(){var from=stkFrom[k];delete stkFrom[k];var to=S.stock[k]||0;if(from!==to)addLog({a:'stock',p:k,from:from,to:to})},2000);
  render();
}
function act(a,d){
  if(a==='close')return closeSheet();
  if(a==='status'){if(S.ro)return;S.sheet={type:'status',scope:S.tower,floor:0};buildStatusSheet();return openSheet()}
  if(a==='stk')return stockStep(d.k,+d.d);
  if(a==='migrate'){
    if(S.ro||!S.loaded)return;
    var moved=0;
    MIG.forEach(function(m){
      var p=legacyPick(m[0]);
      if(!p.l.length||lamps('C',m[1]).length)return;
      setFloor('C',m[1],p.l.map(function(x){return{w:x.w,d:x.d,st:x.st}}));moved+=p.l.length;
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
    if(S.ro||!S.loaded||!isArea(S.tower,d.k))return;
    var cur=lamps(S.tower,d.k).map(function(x){return{w:x.w,d:x.d,st:x.st}});
    if(cur.length>=MAXA)return;
    var prev=cur[cur.length-1];
    cur.push({w:prev?prev.w:0,d:prev?prev.d:null,st:0});
    setFloor(S.tower,d.k,cur);addLog({a:'alta',k:S.tower,f:d.k});
    return render();
  }
  var sh=S.sheet;
  if(!sh||sh.type!=='lamp'||S.ro)return;
  var k=sh.k,f=sh.f,i=sh.i,t=T[k],arr=lamps(k,f).map(function(x){return{w:x.w,d:x.d,st:x.st}}),l=arr[i];
  if(!l)return closeSheet();
  if(a!=='applyTower')sh.confirm=false;
  if(a!=='remove')sh.rm=false;
  if(a==='st'){
    var v=+d.v;if(v===l.st||!ST[v])return;
    var from=l.st;l.st=v;setFloor(k,f,arr);addLog({a:'st',k:k,f:f,i:i,from:from,to:v});
  }else if(a==='w'){
    var w=+d.v;if(w===l.w||W.indexOf(w)<0)return;
    l.w=w;setFloor(k,f,arr);if(piece(l))addLog({a:'tipo',k:k,f:f,i:i,w:l.w,d:l.d});
  }else if(a==='d'){
    var dv=d.v==='1';if(dv===l.d)return;
    l.d=dv;setFloor(k,f,arr);if(piece(l))addLog({a:'tipo',k:k,f:f,i:i,w:l.w,d:l.d});
  }else if(a==='rep'){
    var p=piece(l);if(!p||!l.st)return;
    var was=l.st,have=S.stock[p]||0;l.st=0;setFloor(k,f,arr);
    if(have){var o={};Object.keys(S.stock).forEach(function(x){o[x]=S.stock[x]});o[p]=have-1;S.stock=o;writeStock()}
    addLog({a:'rep',k:k,f:f,i:i,p:p,disc:have>0,from:was});
    toast(have?'Lámpara en Ok. Se descontó 1 '+PNAME[p]+'.':'Lámpara en Ok. La bodega no tenía esa pieza.');
  }else if(a==='applyFloor'){
    if(!piece(l))return;
    setFloor(k,f,arr.map(function(x){return{w:l.w,d:l.d,st:x.st}}));
    addLog({a:'tipoPiso',k:k,f:f,w:l.w,d:l.d});
    toast('Tipo aplicado a '+arr.length+(arr.length===1?' lámpara':' lámparas')+' en '+placeName(f)+'.');
  }else if(a==='applyTower'){
    if(!piece(l))return;
    if(!sh.confirm)sh.confirm=true;
    else{
      sh.confirm=false;
      places(k).forEach(function(q){var ls=lamps(k,q);if(typeof q==='number'||ls.length)setFloor(k,q,ls.map(function(x){return{w:l.w,d:l.d,st:x.st}}))});
      addLog({a:'tipoTorre',k:k,w:l.w,d:l.d});
      toast('Tipo aplicado a '+stats(k,0).n+' lámparas en '+gName(k)+'.');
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
    S.tower=el.dataset.tower;try{localStorage.setItem('torre',S.tower)}catch(x){}
    render();
  }else if(el.classList.contains('lamp')){
    lastLamp={f:/^\d+$/.test(el.dataset.f)?+el.dataset.f:el.dataset.f,i:+el.dataset.i};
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
  else if(e.target.id==='sc-f'){var fv=e.target.value;sh.floor=isArea(sh.scope,fv)?fv:(+fv||0);updateStatusMsg()}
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
function subscribe(){
  var timer=setTimeout(function(){S.slow=true;render()},10000);
  function fresh(meta){if(meta&&!meta.fromCache){clearTimeout(timer);S.slow=false}}
  function dead(){clearTimeout(timer);S.slow=false;S.err=true;S.loaded=true;render()}
  db.collection('floors').onSnapshot(function(snap){
    snap.docs.forEach(function(d){
      if(pend['floors/'+d.id])return;
      var k=d.id.charAt(0);
      if(/^[NS]\d\d$/.test(d.id)){var f=+d.id.slice(1);if(f>=1&&f<=T[k].floors)S.floors[d.id]=norm(k,d.data())}
      else if(d.id.charAt(1)==='-'&&isArea(k,d.id.slice(2)))S.floors[d.id]=normArea(d.data());
      else if(/^[NS]-(ent|pas)$/.test(d.id))S.legacy[d.id]=normArea(d.data());
    });
    fresh(snap.metadata);S.loaded=true;render();
  },dead);
  db.doc('meta/stock').onSnapshot(function(d){
    if(pend['meta/stock'])return;
    var raw=d.exists?d.data():{},o={};
    PIECES.forEach(function(p){var n=Math.floor(+raw[p[0]]);o[p[0]]=n>0?Math.min(n,999):0});
    S.stock=o;render();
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
