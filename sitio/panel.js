// ---- "oferta aquí": análisis de cualquier punto
const R=6371;
const hav=(a,b,c,d)=>{const x=Math.PI/180,dl=(c-a)*x,dn=(d-b)*x,h=Math.sin(dl/2)**2+Math.cos(a*x)*Math.cos(c*x)*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(h))};
function distSeg(lat,lon,a,b){const k=Math.cos(lat*Math.PI/180),px=lon*k,py=lat,ax=a[1]*k,ay=a[0],bx=b[1]*k,by=b[0],dx=bx-ax,dy=by-ay,t=dx||dy?Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy))):0;return hav(lat,lon,ay+t*dy,(ax+t*dx)/k)}
function demandaProv(p){const tot=DEM.reduce((s,x)=>s+Number(x.poblacion_millones),0)||1;const k=norm(p||'').replace('ciudad de buenos aires','caba');const x=DEM.find(r=>norm(r.provincia).replace('ciudad de buenos aires','caba')===k);return x?NAT*Number(x.poblacion_millones)/tot:null}
const CAP=[[500,'unos 1.000 MW o más por circuito'],[330,'unos 500–700 MW por circuito'],[220,'unos 150–300 MW por circuito'],[132,'unos 50–100 MW por circuito']];
function kmLinea(c){let t=0;for(let i=0;i<c.length-1;i++)t+=hav(c[i][0],c[i][1],c[i+1][0],c[i+1][1]);return t}
function popLinea(x){const kv=x.tension_kv;const tipo=!kv?'Tensión no informada':kv>=500?'Troncal de extra alta tensión (500 kV)':kv>=330?'Línea de extra alta tensión':kv>=220?'Línea de alta tensión':'Línea de alta tensión regional (132 kV)';
  return '<b>'+(x.nombre||'Línea sin nombre')+'</b><br>'+tipo+'<br>Tensión: <b>'+(kv?kv+' kV':'s/d')+'</b><br>Largo de este tramo: '+fmt(kmLinea(x.coords))+' km<br>Capacidad típica: '+(kv?capDe(kv):'s/d')+'<br><span style="color:#5d6b78;font-size:12px">Fuente: OpenStreetMap. La capacidad es un valor típico por nivel de tensión, no un dato medido de esta línea.</span>'}
function popSub(x){const kv=x.tension_kv;return '<b>'+(x.nombre||'Subestación sin nombre')+'</b><br>Tensión: <b>'+(kv?kv+' kV':'s/d')+'</b><br>Capacidad típica de la red que llega: '+(kv?capDe(kv):'s/d')+'<br><span style="color:#5d6b78;font-size:12px">Fuente: OpenStreetMap.</span>'}
function popCentral(d){
  const base='<b>'+d.n+'</b><br>'+TYPES[d.t].n+(d.prov?' · '+d.prov:'')+'<br>'+(d.mw?fmt(d.mw)+' MW':'potencia s/d');
  const i=infra(d.lat,d.lon);
  const dm=Math.min(i.sub?i.sub.km:1e9,i.lin?i.lin.km:1e9);
  let con;
  if(!(SUBS.length||LREAL.length))con='sin datos de red cargados';
  else if(dm<=25)con='<span style="color:#15803d"><b>Conectada</b></span>: '+(i.sub&&i.sub.km<=(i.lin?i.lin.km:1e9)?'subestación'+(i.sub.s.tension_kv?' de '+i.sub.s.tension_kv+' kV':'')+' a '+Math.round(i.sub.km)+' km':'línea'+(i.lin.x.tension_kv?' de '+i.lin.x.tension_kv+' kV':'')+' a '+Math.round(i.lin.km)+' km');
  else con='<span style="color:#b91c1c"><b>Sin conexión cargada</b></span>: la línea o subestación de 132 kV o más más cercana está a '+Math.round(dm)+' km. Probablemente el mapa de OpenStreetMap no tiene esa conexión (la central sí existe y entrega energía).';
  return base+'<br><span style="font-size:12px">Red: '+con+'</span>';
}
function pickNet(e){
  const lat=e.latlng.lat,lon=e.latlng.lng;
  const tol=14*40075*Math.cos(lat*Math.PI/180)/(256*Math.pow(2,map.getZoom()));
  let best=null;
  if(lineLayer&&map.hasLayer(lineLayer))LREAL.forEach(x=>{const c=x.coords;for(let i=0;i<c.length-1;i++){const k=distSeg(lat,lon,c[i],c[i+1]);if(k<=tol&&(!best||k<best.k))best={k,h:popLinea(x)}}});
  if(map.hasLayer(subLayer))SUBS.forEach(x=>{const k=hav(lat,lon,x.lat,x.lon);if(k<=tol&&(!best||k<=best.k))best={k,h:popSub(x)}});
  if(best)L.popup({maxWidth:260}).setLatLng(e.latlng).setContent(best.h).openOn(map);
}
function capDe(kv){for(const [k,t] of CAP)if(kv>=k)return t;return 'capacidad menor'}
function infra(lat,lon){
  let sub=null;SUBS.forEach(s=>{const k=hav(lat,lon,s.lat,s.lon);if(!sub||k<sub.km)sub={s,km:k}});
  let lin=null;LREAL.forEach(x=>{const c=x.coords;for(let i=0;i<c.length-1;i++){const k=distSeg(lat,lon,c[i],c[i+1]);if(!lin||k<lin.km)lin={x,km:k}}});
  let kvMax=0;LREAL.forEach(x=>{if(x.tension_kv>kvMax){const c=x.coords;for(let i=0;i<c.length-1;i+=1){if(distSeg(lat,lon,c[i],c[i+1])<=50){kvMax=x.tension_kv;break}}}});
  return {sub,lin,kvMax};
}

const GOOD='#15803d',MID='#b45309',BAD='#b91c1c',GREY='#5d6b78';
const ICO=c=>c===GOOD?'✔ ':c===BAD?'✖ ':c===MID?'▲ ':'';
const SEV=c=>c===GOOD?0:c===MID?1:c===BAD?2:-1;
const INST_OFICIAL=43839, PICO_RECORD=30257; // MW instalados en el SADI (3T 2025) y récord de demanda (10/02/2025)
const CAPMIN=[[500,1000],[330,500],[220,150],[132,50]];
const capMinOf=kv=>{for(const [k,c] of CAPMIN)if(kv>=k)return c;return 20};
const needKv=x=>x<=10?'33–66 kV (red de distribución)':x<=50?'132 kV':x<=150?'220 kV':x<=500?'330 o 500 kV':'500 kV';
let REQ=5, CTX=null;

function reservaNacional(){
  const inst=data.reduce((s,d)=>s+d.mw,0),firm=data.reduce((s,d)=>s+d.mw*FIRM[d.t],0);
  const esc=inst?INST_OFICIAL/inst:1,f=firm*esc;
  return {firm:f,ahora:f-NAT,pico:f-PICO_RECORD,esc};
}
function evalSim(c,X){
  const {inf,loc}=c;
  const hasNet=SUBS.length||LREAL.length;
  const dm=hasNet?Math.min(inf.sub?inf.sub.km:1e9,inf.lin?inf.lin.km:1e9):null;
  // ---- red
  let red;
  if(dm==null)red={col:GREY,tit:'Sin datos de red cargados',det:''};
  else if(X<=5&&loc&&loc.km<=10)red={col:GOOD,tit:loc.n+' ya tiene red de distribución',det:'Hasta unos 5 MW suelen entrar por la red local. Lo confirma la distribuidora.',local:true};
  else if(dm>100)red={col:BAD,tit:'No hay red de alta tensión cerca (a '+Math.round(dm)+' km)',det:'Habría que construir más de 100 km de línea.'};
  else{
    const kvN=(inf.sub&&inf.sub.km<=(inf.lin?inf.lin.km:1e9)?inf.sub.s.tension_kv:(inf.lin?inf.lin.x.tension_kv:0))||132;
    const cap=capMinOf(kvN),need=needKv(X);
    if(dm>25)red={col:MID,tit:'Hace falta una obra: unos '+Math.round(dm)+' km de línea',det:'La red más cercana es de '+kvN+' kV. Para '+fmt(X)+' MW conviene conectarse a '+need+'.'};
    else if(X<=cap*.5)red={col:GOOD,tit:'Sí: red de '+kvN+' kV a '+Math.round(dm)+' km',det:'Capacidad típica de la línea: ~'+fmt(cap)+' MW o más. '+fmt(X)+' MW entran con holgura.'};
    else if(X<=cap)red={col:MID,tit:'Justo: '+fmt(X)+' MW está cerca del límite de una línea de '+kvN+' kV',det:'Capacidad típica ~'+fmt(cap)+' MW; hay que verificar cuánta usan hoy.'};
    else red={col:MID,tit:'Hay que reforzar la red',det:fmt(X)+' MW supera lo típico de una línea de '+kvN+' kV (~'+fmt(cap)+' MW). Conviene conectarse a '+need+'.'};
  }
  // ---- energía
  const rv=reservaNacional();
  let en;
  if(X<=rv.pico)en={col:GOOD,tit:'Sí: el sistema tiene reserva incluso en el pico récord',det:'Reserva estimada en el pico: ~'+fmt(rv.pico)+' MW.'};
  else if(X<=rv.ahora)en={col:MID,tit:'Hoy sí; en horas pico podría faltar',det:'Reserva estimada hoy: ~'+fmt(rv.ahora)+' MW; en el pico récord, ~'+fmt(Math.max(rv.pico,0))+' MW.'};
  else en={col:BAD,tit:'No hay reserva suficiente',det:'Reserva estimada hoy: ~'+fmt(Math.max(rv.ahora,0))+' MW.'};
  en.det+=' Generación firme a menos de 100 km: ~'+fmt(c.firm100)+' MW.';
  // ---- conclusión
  let f;
  const sr=SEV(red.col),se=SEV(en.col);
  if(sr<0)f={col:GREY,t:'No se puede concluir',d:'Faltan datos de red para esta zona.'};
  else if(sr===0&&se===0)f={col:GOOD,t:'Sí, se puede conectar '+fmt(X)+' MW',d:'Hay red cerca con capacidad y el sistema tiene reserva.'};
  else if(sr===2)f={col:BAD,t:'Difícil: falta red para '+fmt(X)+' MW',d:red.tit+'.'};
  else if(se===2)f={col:BAD,t:'No hay energía de reserva para '+fmt(X)+' MW',d:'El sistema no tendría con qué abastecerlo hoy.'};
  else if(sr===1)f={col:MID,t:'Se puede, pero con una obra o refuerzo',d:red.tit+'.'+(se===1?' Además, en horas pico la energía podría ser justa.':'')};
  else f={col:MID,t:'Se puede, con reservas',d:'La red alcanza, pero en horas pico la reserva del sistema es justa.'};
  return {red,en,f};
}
const fila=(a,b)=>'<tr><td>'+a+'</td><td>'+b+'</td></tr>';
function simHTML(){
  if(!CTX)return '';
  const X=REQ>0?REQ:0;
  if(!X)return '<div class="hint">Ingresá cuántos MW querés conectar.</div>';
  const {red,en,f}=evalSim(CTX,X);
  const card=(n,q,o)=>'<div class="cd"><div class="ch"><b class="nb" style="background:'+o.col+'">'+n+'</b>'+q+'</div><div class="cv" style="color:'+o.col+'">'+ICO(o.col)+o.tit+'</div><div class="cn">'+o.det+'</div></div>';
  return '<div class="fin" style="border-color:'+f.col+';background:'+f.col+'14"><div class="ft" style="color:'+f.col+'">'+ICO(f.col)+f.t+'</div><div class="fd">'+f.d+'</div></div>'
    +card(1,'¿Hay red para llevarla?',red)+card(2,'¿Hay energía en el sistema?',en);
}
function updateSim(){const e=$('simres');if(e)e.innerHTML=simHTML();const h=$('simeq');if(h)h.textContent=REQ>0?'≈ '+fmt(REQ*1000)+' casas':''}
function setReq(v){REQ=Math.max(0,Number(v)||0);const i=$('reqin');if(i&&Number(i.value)!==REQ)i.value=REQ;updateSim()}

function panelHTML(c){
  const {lat,lon,prov,sp,dem,inf,near,sum,radios,mix}=c;
  const margen=dem==null?null:sp.firm-dem;
  const mx=Math.max(sp.firm,dem||0,1);
  const bar=(lab,v,col)=>'<div class="br"><span class="bl">'+lab+'</span><span class="bt"><i style="width:'+Math.max(2,Math.round(100*v/mx))+'%;background:'+col+'"></i></span><span class="bv">'+fmt(v)+' MW</span></div>';
  const prov_ref=dem==null?'<div class="cn">Sin dato de consumo para esta provincia.</div>'
    :bar('Genera',sp.firm,'#2a78c2')+bar('Consume',dem,'#94a3b8')+'<div class="cn">'+prov+(margen>=0?' genera ~'+fmt(margen)+' MW más de lo que consume':' consume ~'+fmt(-margen)+' MW más de lo que genera')+'. Es solo una referencia: la energía circula entre provincias por la red nacional y el consumo provincial es un reparto por población.</div>';
  const chips=[1,5,20,100,500].map(v=>'<button type="button" class="qb" data-v="'+v+'">'+v+'</button>').join('');
  return '<div class="pt">'+prov+' <span>· '+lat.toFixed(3)+', '+lon.toFixed(3)+'</span></div>'
    +'<div class="req"><label for="reqin">Quiero conectar</label><div class="rq"><input id="reqin" type="number" min="0" step="any" value="'+REQ+'"><span>MW</span></div><div class="rc">'+chips+'<span id="simeq" class="eq"></span></div></div>'
    +'<div id="simres">'+simHTML()+'</div>'
    +'<details><summary>Referencia provincial (informativa)</summary>'+prov_ref+'</details>'
    +'<details><summary>Más datos de este punto</summary><div class="sub" style="margin:6px 0 4px"><span id="elev">altitud: consultando…</span></div><table>'
    +fila('Subestación más cercana',inf.sub?(inf.sub.s.nombre||'sin nombre')+(inf.sub.s.tension_kv?' ('+inf.sub.s.tension_kv+' kV)':'')+', a '+Math.round(inf.sub.km)+' km':'—')
    +fila('Línea más cercana',inf.lin?(inf.lin.x.tension_kv?inf.lin.x.tension_kv+' kV, ':'')+'a '+Math.round(inf.lin.km)+' km':'—')
    +fila('Localidad más cercana',c.loc?c.loc.n+', a '+Math.round(c.loc.km)+' km':'—')
    +radios.map(k=>fila('Potencia instalada a '+k+' km',fmt(sum(k))+' MW')).join('')
    +fila('Central más cercana',near?near.d.n+', a '+Math.round(near.km)+' km':'—')
    +'</table><div class="sub" style="margin:8px 0 2px">Qué hay en 100 km</div><div style="font-size:12px">'+mix+'</div></details>'
    +'<details class="gl"><summary>¿Qué significan estos términos?</summary><dl><dt>MW</dt><dd>Megavatios: potencia. 1 MW alcanza para unas 1.000 casas.</dd><dt>Red de alta tensión</dt><dd>Líneas y subestaciones de 132 kV o más. Es la autopista de la electricidad; los pueblos se conectan a ella con redes menores.</dd><dt>Reserva</dt><dd>Energía firme del sistema menos lo que se consume. En el pico récord de demanda la reserva baja.</dd><dt>Capacidad típica</dt><dd>Valor orientativo por nivel de tensión (500 kV: 1.000+ MW, 330 kV: ~500, 220 kV: ~150, 132 kV: ~50). No es la capacidad medida de esa línea ni cuánto se usa hoy.</dd></dl></details>'
    +'<div class="fine">Cómo se calcula: la <b>red</b> sale de la línea o subestación de 132 kV o más más cercana (OpenStreetMap, puede estar incompleto) y su capacidad típica. La <b>energía</b> es la generación firme del país (potencia instalada × factor: térmica 85%, nuclear 90%, hidro 50%, eólica 30%, solar 25%, escalada al total oficial de '+fmt(INST_OFICIAL)+' MW) menos la demanda actual ('+fmt(NAT)+' MW'+(NATNOTE.indexOf('CAMMESA')===0?', real de CAMMESA, '+NATNOTE.replace('CAMMESA tiempo real ','').replace('T',' ').replace(/\(.*\)/,'').trim():', estimada')+') o el pico récord de '+fmt(PICO_RECORD)+' MW. Es una orientación previa, no un estudio de factibilidad.</div>';
}
let hereMarker=null,hereCircle=null,elevSeq=0;
async function aqui(lat,lon){
  const vis=visible();
  const radios=[25,50,100,250];
  const ds=vis.map(d=>({d,km:hav(lat,lon,d.lat,d.lon)})).sort((a,b)=>a.km-b.km);
  const sum=km=>ds.filter(x=>x.km<=km).reduce((s,x)=>s+x.d.mw,0);
  const near=ds[0];
  const prov=provOf(lat,lon)||'fuera del territorio cargado';
  const r100=ds.filter(x=>x.km<=100),porT={};r100.forEach(x=>{porT[x.d.t]=(porT[x.d.t]||0)+x.d.mw});
  const firm100=r100.reduce((s,x)=>s+x.d.mw*FIRM[x.d.t],0);
  const mix=Object.entries(porT).sort((a,b)=>b[1]-a[1]).map(([t,v])=>'<span class="dot" style="display:inline-block;background:'+TYPES[t].c+';margin-right:4px"></span>'+TYPES[t].n+' '+fmt(v)+' MW').join('<br>')||'—';
  const box=$('here');box.style.display='block';
  const seq=++elevSeq;
  const kp=norm(prov).replace('ciudad de buenos aires','caba');
  const sp=supProv[kp]||{mw:0,firm:0};
  const dem=demandaProv(prov);
  const inf=infra(lat,lon);
  let loc=null;LOCS.forEach(x=>{const k=hav(lat,lon,x.lat,x.lon);if(!loc||k<loc.km)loc={n:x.nombre,km:k}});
  CTX={lat,lon,prov,sp,dem,inf,near,sum,radios,mix,loc,firm100};
  box.innerHTML=panelHTML(CTX);
  const ri=$('reqin');if(ri)ri.oninput=()=>setReq(ri.value);
  box.querySelectorAll('.qb').forEach(b=>b.onclick=()=>setReq(b.dataset.v));
  updateSim();
  const asd=document.querySelector('aside');if(asd)asd.scrollTo({top:0,behavior:'smooth'});
  if(hereMarker)map.removeLayer(hereMarker);if(hereCircle)map.removeLayer(hereCircle);
  hereMarker=L.marker([lat,lon]).addTo(map);
  hereCircle=L.circle([lat,lon],{radius:100000,color:'#2a78c2',weight:1.5,fillOpacity:.05,interactive:false}).addTo(map);
  try{const r=await fetch('https://api.open-meteo.com/v1/elevation?latitude='+lat+'&longitude='+lon);const j=await r.json();if(seq===elevSeq&&$('elev'))$('elev').textContent='altitud: '+Math.round(j.elevation[0])+' m sobre el nivel del mar'}catch(e){if(seq===elevSeq&&$('elev'))$('elev').textContent='altitud: no disponible'}
}
map.on('click',e=>{aqui(e.latlng.lat,e.latlng.lng);pickNet(e)});

