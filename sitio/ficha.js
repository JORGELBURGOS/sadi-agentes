// ---- Ficha del lugar: OFERTA, DEMANDA y COBERTURA, con la confiabilidad de cada dato
(function(){
const st=document.createElement('style');
st.textContent='@media(min-width:761px){.card{width:440px}}'
+'.here h3{font-size:13px;margin:14px 0 5px;padding-top:9px;border-top:2px solid var(--line);display:flex;align-items:center;gap:6px;color:var(--ink)}'
+'.here h3 .nb{display:inline-flex;width:20px;height:20px;border-radius:50%;color:#fff;font-size:11px;align-items:center;justify-content:center}'
+'.here table.t{width:100%;border-collapse:collapse;font-size:12px;margin:3px 0}'
+'.here table.t th{font-weight:600;color:var(--mut);text-align:left;font-size:11px;padding:2px 3px;border-bottom:1px solid var(--line)}'
+'.here table.t td{padding:3px;border-bottom:1px solid var(--line);vertical-align:top;text-align:left;color:var(--ink)}'
+'.here table.t th.n,.here table.t td.n{text-align:right;white-space:nowrap}'
+'.here .kv{display:grid;grid-template-columns:1fr auto;gap:2px 8px;font-size:12px;margin:3px 0}.here .kv span:nth-child(2n){text-align:right;font-variant-numeric:tabular-nums}'
+'.here .sb{font-size:11px;color:var(--mut);margin:6px 0 2px;font-weight:600}'
+'.here .al{font-size:12px;border-left:3px solid #b45309;background:#fef3c722;padding:4px 8px;margin:6px 0}'
+'.here ul.cf{margin:4px 0;padding-left:16px;font-size:12px}.here ul.cf li{margin:3px 0}';
document.head.appendChild(st);

const TG=(t,c,b)=>'<span style="display:inline-block;font-size:10px;font-weight:700;border-radius:4px;padding:0 4px;margin-left:4px;vertical-align:1px;background:'+b+';color:'+c+'">'+t+'</span>';
const T={r:TG('real','#166534','#dcfce7'),o:TG('OSM','#075985','#e0f2fe'),e:TG('estimado','#92400e','#fef3c7'),s:TG('sin dato','#374151','#e5e7eb'),t:TG('típico','#92400e','#fef3c7')};
const mwf=n=>n<10?Number(n).toLocaleString('es-AR',{maximumFractionDigits:1}):fmt(n);
const kvn=x=>Number(x)||0;
const kvt=x=>kvn(x)?fmt(kvn(x))+' kV':'tensión s/d';
const dot=t=>'<span class="dot" style="display:inline-block;width:9px;height:9px;background:'+TYPES[t].c+';margin-right:4px"></span>';
const GN=TG('GeoNames','#075985','#e0f2fe');
const kvr=(a,b,tag)=>'<span>'+a+'</span><span>'+b+(tag||'')+'</span>';

// demanda nacional en vivo (CAMMESA, desde la función del sitio)
let LIVE=null;
function traerLive(){fetch('/api/demanda').then(r=>r.json()).then(j=>{if(j&&j.mw){LIVE=j;NAT=Number(j.mw);if(CTX)updateSim()}}).catch(()=>{})}
traerLive();setInterval(traerLive,600000);

// ---------- cálculo geográfico (una vez por punto)
function G(c){
  if(c._g)return c._g;
  const lat=c.lat,lon=c.lon;
  const pl=data.map(d=>({d,km:hav(lat,lon,d.lat,d.lon)})).sort((a,b)=>a.km-b.km);
  const rad=[25,50,100,250].map(k=>{const s=pl.filter(x=>x.km<=k);return {k,n:s.length,sm:s.filter(x=>!x.d.mw).length,mw:s.reduce((a,x)=>a+x.d.mw,0),firm:s.reduce((a,x)=>a+x.d.mw*FIRM[x.d.t],0)}});
  const mix={};pl.filter(x=>x.km<=100).forEach(x=>{const m=mix[x.d.t]=mix[x.d.t]||{n:0,mw:0,firm:0};m.n++;m.mw+=x.d.mw;m.firm+=x.d.mw*FIRM[x.d.t]});
  const rows=pl.filter(x=>x.km<=150).slice(0,12).map(x=>{
    const f=infra(x.d.lat,x.d.lon),ds=f.sub?f.sub.km:1e9,dl=f.lin?f.lin.km:1e9,dm=Math.min(ds,dl);
    const kv=ds<=dl?(f.sub?kvn(f.sub.s.tension_kv):0):(f.lin?kvn(f.lin.x.tension_kv):0);
    return {d:x.d,km:x.km,dm,kv};
  });
  const subs=SUBS.map(s=>({s,km:hav(lat,lon,s.lat,s.lon)})).sort((a,b)=>a.km-b.km).slice(0,4);
  const per=LREAL.map(x=>{let m=1e9;const cc=x.coords;for(let i=0;i<cc.length-1;i++){const k=distSeg(lat,lon,cc[i],cc[i+1]);if(k<m)m=k}return {x,km:m}});
  const seen=new Set(),lines=[];
  per.slice().sort((a,b)=>a.km-b.km).forEach(p=>{const key=(p.x.nombre||'')+'|'+kvn(p.x.tension_kv);if(lines.length<5&&!seen.has(key)){seen.add(key);lines.push(p)}});
  const kvIn=k=>per.filter(p=>p.km<=k).reduce((m,p)=>Math.max(m,kvn(p.x.tension_kv)),0);
  const por25={};per.filter(p=>p.km<=25).forEach(p=>{const k=kvn(p.x.tension_kv)||0;por25[k]=(por25[k]||0)+1});
  const locs=LOCS.map(l=>({l,km:hav(lat,lon,l.lat,l.lon)})).filter(x=>x.km<=30).sort((a,b)=>a.km-b.km);
  let loc1=null;LOCS.forEach(l=>{const k=hav(lat,lon,l.lat,l.lon);if(!loc1||k<loc1.km)loc1={l,km:k}});
  const provN=norm(c.prov||'').replace('ciudad de buenos aires','caba');
  const nProv=data.filter(d=>norm(d.prov||'').replace('ciudad de buenos aires','caba')===provN).length;
  return c._g={pl,rad,mix,rows,subs,lines,kv:{25:kvIn(25),50:kvIn(50),100:kvIn(100)},por25,locs,loc1,nProv};
}

// ---------- 1) OFERTA
function oferta(c,g){
  const rv=reservaNacional();
  let h='<h3><b class="nb" style="background:#2a78c2">1</b>Oferta · qué energía hay cerca</h3>';
  h+='<div class="sb">Potencia de las centrales alrededor del punto'+T.o+'</div><table class="t"><tr><th>Radio</th><th class="n">Centrales</th><th class="n">Instalada</th><th class="n">Firme</th></tr>';
  g.rad.forEach(r=>{h+='<tr><td>hasta '+r.k+' km</td><td class="n">'+r.n+(r.sm?' <small>('+r.sm+' sin MW)</small>':'')+'</td><td class="n">'+mwf(r.mw)+' MW</td><td class="n">'+mwf(r.firm)+' MW</td></tr>'});
  h+='</table><div class="cn" style="margin-top:2px">Firme = potencia × disponibilidad típica (térmica 85%, nuclear 90%, hidro 50%, eólica 30%, solar 25%)'+T.e+'. «Sin MW»: la central existe pero el mapa no informa su potencia, así que no suma.</div>';
  const tipos=Object.entries(g.mix).sort((a,b)=>b[1].mw-a[1].mw);
  h+='<div class="sb">Qué tecnologías hay a menos de 100 km</div>';
  h+=tipos.length?'<table class="t"><tr><th>Tecnología</th><th class="n">Centrales</th><th class="n">Instalada</th><th class="n">Firme</th></tr>'+tipos.map(([t,m])=>'<tr><td>'+dot(t)+TYPES[t].n+'</td><td class="n">'+m.n+'</td><td class="n">'+mwf(m.mw)+' MW</td><td class="n">'+mwf(m.firm)+' MW</td></tr>').join('')+'</table>':'<div class="al">No hay ninguna central cargada a menos de 100 km.</div>';
  h+='<div class="sb">Las centrales más cercanas (hasta 150 km)</div>';
  h+=g.rows.length?'<table class="t"><tr><th>Central</th><th class="n">MW</th><th class="n">Dist.</th><th>Conexión</th></tr>'+g.rows.map(r=>{
    const con=r.dm<=25?'<span style="color:#15803d">✔ '+(r.kv?fmt(r.kv)+' kV':'red')+' a '+Math.round(r.dm)+' km</span>':'<span style="color:#b91c1c">✖ sin red a &lt;25 km</span>';
    return '<tr><td>'+dot(r.d.t)+r.d.n+'<br><small style="color:var(--mut)">'+TYPES[r.d.t].n+(r.d.prov?' · '+r.d.prov:'')+'</small></td><td class="n">'+(r.d.mw?mwf(r.d.mw):'s/d')+'</td><td class="n">'+Math.round(r.km)+' km</td><td>'+con+'</td></tr>'}).join('')+'</table>':'<div class="al">No hay centrales a menos de 150 km.</div>';
  const sp=c.sp||{mw:0,firm:0};
  h+='<div class="sb">Provincia: '+c.prov+'</div><div class="kv">'+kvr('Centrales cargadas',g.nProv)+kvr('Potencia instalada',mwf(sp.mw)+' MW',T.o)+kvr('Potencia firme',mwf(sp.firm)+' MW',T.e)+'</div>';
  h+='<div class="sb">Sistema nacional (la energía circula por toda la red)</div><div class="kv">'
    +kvr('Potencia instalada oficial',fmt(INST_OFICIAL)+' MW',T.r)
    +kvr('Generación firme estimada',fmt(rv.firm)+' MW',T.e)
    +kvr('Demanda ahora',fmt(NAT)+' MW',LIVE?T.r:T.e)
    +kvr('Reserva ahora',(rv.ahora>=0?'+':'−')+fmt(Math.abs(rv.ahora))+' MW',T.e)
    +kvr('Reserva en el pico récord ('+fmt(PICO_RECORD)+' MW)',(rv.pico>=0?'+':'−')+fmt(Math.abs(rv.pico))+' MW',T.e)+'</div>';
  if(c.sinmw>0)h+='<div class="al">'+c.sinmw+' centrales a menos de 100 km no informan su potencia: la oferta local real puede ser mayor que la mostrada.</div>';
  return h;
}

// ---------- 2) DEMANDA
function demanda(c,g,X){
  const totPob=(DEM.reduce((s,x)=>s+Number(x.poblacion_millones),0)*1e6)||46e6;
  const ppNow=NAT/totPob,ppPico=PICO_RECORD/totPob;
  let h='<h3><b class="nb" style="background:#64748b">2</b>Demanda · cuánto se consume</h3>';
  h+='<div class="sb">País</div><div class="kv">'
    +kvr('Demanda ahora',fmt(NAT)+' MW',LIVE?T.r:T.e)
    +kvr('Promedio de hoy',LIVE&&LIVE.prom_dia?fmt(LIVE.prom_dia)+' MW':'s/d',LIVE&&LIVE.prom_dia?T.r:'')
    +kvr('Récord histórico',fmt(PICO_RECORD)+' MW',T.r)
    +kvr('Hoy vs. récord',Math.round(100*NAT/PICO_RECORD)+'%','')+'</div>';
  if(LIVE&&LIVE.fecha)h+='<div class="cn" style="margin-top:0">CAMMESA, medición de '+String(LIVE.fecha).replace('T',' ').slice(0,16)+'.</div>';
  const dem=c.dem;
  h+='<div class="sb">Provincia: '+c.prov+'</div>'+(dem==null?'<div class="al">Sin dato de población para esta provincia.</div>':'<div class="kv">'+kvr('Consumo ahora (reparto por población)',mwf(dem)+' MW',T.e)+kvr('Genera (firme)',mwf((c.sp||{firm:0}).firm)+' MW',T.e)+'</div>');
  // localidades
  const con=g.locs.filter(x=>x.l.pob>0),near25=g.locs.filter(x=>x.km<=25&&x.l.pob>0);
  const pob25=near25.reduce((s,x)=>s+x.l.pob,0);
  h+='<div class="sb">Pueblos y ciudades a menos de 30 km'+GN+'</div>';
  if(g.locs.length){
    h+='<table class="t"><tr><th>Localidad</th><th class="n">Dist.</th><th class="n">Habitantes</th><th class="n">Consumo est.</th></tr>'+g.locs.slice(0,8).map(x=>'<tr><td>'+x.l.nombre+'</td><td class="n">'+Math.round(x.km)+' km</td><td class="n">'+(x.l.pob?fmt(x.l.pob):'s/d')+'</td><td class="n">'+(x.l.pob?mwf(x.l.pob*ppNow)+' MW':'—')+'</td></tr>').join('')+'</table>';
    if(g.locs.length>8)h+='<div class="cn" style="margin-top:0">Y '+(g.locs.length-8)+' más.</div>';
  }else h+='<div class="al">No hay ninguna localidad cargada a menos de 30 km'+(g.loc1?' (la más cercana, '+g.loc1.l.nombre+', está a '+Math.round(g.loc1.km)+' km)':'')+'.</div>';
  if(pob25>0){
    const e=pob25*ppNow,ep=pob25*ppPico;
    h+='<div class="kv">'+kvr('Habitantes a ≤25 km (los que informan dato)',fmt(pob25),GN)+kvr('Consumo zonal ahora',mwf(e)+' MW',T.e)+kvr('Consumo zonal en el pico país',mwf(ep)+' MW',T.e)
      +(X>0?kvr('Tu pedido ('+mwf(X)+' MW) equivale a',(X/e>=10?fmt(X/e):(X/e).toLocaleString('es-AR',{maximumFractionDigits:1}))+' veces ese consumo',''):'')+'</div>';
  }else if(g.locs.length)h+='<div class="cn" style="margin-top:0">GeoNames no informa habitantes de estas localidades, así que no puedo estimar el consumo local.</div>';
  h+='<div class="cn">Consumo estimado = habitantes × demanda del país ÷ población del país ('+(ppNow*1000).toLocaleString('es-AR',{maximumFractionDigits:2})+' kW por persona ahora, '+(ppPico*1000).toLocaleString('es-AR',{maximumFractionDigits:2})+' en el pico). Incluye industria y comercio promediados; una zona con una fábrica grande consume más.</div>';
  return h;
}

// ---------- 3) COBERTURA
function cobertura(c,g,X){
  const dm=Math.min(g.subs[0]?g.subs[0].km:1e9,g.lines[0]?g.lines[0].km:1e9);
  const kvN=(g.subs[0]&&(!g.lines[0]||g.subs[0].km<=g.lines[0].km)?kvn(g.subs[0].s.tension_kv):(g.lines[0]?kvn(g.lines[0].x.tension_kv):0))||132;
  const cap=capMinOf(kvN);
  let h='<h3><b class="nb" style="background:#15803d">3</b>Cobertura · red y posibilidad de servicio</h3>';
  h+='<div class="sb">Subestaciones de 132 kV o más más cercanas'+T.o+'</div>';
  h+=g.subs.length?'<table class="t"><tr><th>Subestación</th><th class="n">Tensión</th><th class="n">Dist.</th></tr>'+g.subs.map(s=>'<tr><td>'+(s.s.nombre||'sin nombre')+'</td><td class="n">'+kvt(s.s.tension_kv)+'</td><td class="n">'+(s.km<10?s.km.toFixed(1):Math.round(s.km))+' km</td></tr>').join('')+'</table>':'<div class="al">No hay subestaciones cargadas.</div>';
  h+='<div class="sb">Líneas de 132 kV o más más cercanas'+T.o+'</div>';
  h+=g.lines.length?'<table class="t"><tr><th>Línea</th><th class="n">Tensión</th><th class="n">Dist.</th></tr>'+g.lines.map(p=>'<tr><td>'+(p.x.nombre||'sin nombre')+'</td><td class="n">'+kvt(p.x.tension_kv)+'</td><td class="n">'+(p.km<10?p.km.toFixed(1):Math.round(p.km))+' km</td></tr>').join('')+'</table>':'<div class="al">No hay líneas cargadas.</div>';
  const k=g.kv;
  h+='<div class="sb">Nivel de tensión más alto al que se puede llegar</div><div class="kv">'+kvr('a ≤25 km',k[25]?fmt(k[25])+' kV':'ninguno')+kvr('a ≤50 km',k[50]?fmt(k[50])+' kV':'ninguno')+kvr('a ≤100 km',k[100]?fmt(k[100])+' kV':'ninguno')+'</div>';
  const t25=Object.entries(g.por25).sort((a,b)=>b[0]-a[0]).map(([kv,n])=>(kv>0?fmt(kv)+' kV':'s/d')+': '+n).join(' · ');
  h+='<div class="kv">'+kvr('Tramos de línea mapeados a ≤25 km',t25||'ninguno',T.o)+'</div>';
  // capacidad vs pedido
  h+='<div class="sb">Tu pedido contra la red más cercana</div><div class="kv">'
    +kvr('Red más cercana',dm>=1e9?'s/d':fmt(kvN)+' kV a '+(dm<10?dm.toFixed(1):Math.round(dm))+' km','')
    +kvr('Capacidad típica de una línea de ese nivel','~'+fmt(cap)+' MW',T.t)
    +(X>0?kvr('Tu pedido ('+mwf(X)+' MW) usaría',Math.round(100*X/cap)+'% de esa capacidad',T.e)+kvr('Nivel de conexión recomendado para '+mwf(X)+' MW',needKv(X),T.e):'')+'</div>';
  // redes chicas
  h+='<div class="sb">Redes de menos de 132 kV (distribución)'+T.o+'</div>';
  if(c.mtAll===undefined)h+='<div class="cn" style="margin-top:0">Consultando…</div>';
  else if(c.mtAll===null)h+='<div class="al">No pude consultar las líneas de 66 kV y menores en este momento.</div>';
  else{
    const mk=c.mtAll,a66=mk.filter(p=>kvn(p.x.tension_kv)>=60).sort((a,b)=>a.km-b.km)[0],anyp=mk.slice().sort((a,b)=>a.km-b.km)[0];
    const n10=mk.filter(p=>p.km<=10),por={};n10.forEach(p=>{const kv=kvn(p.x.tension_kv)||0;por[kv]=(por[kv]||0)+1});
    h+='<div class="kv">'+kvr('Línea de 66 kV o más cercana',a66?fmt(kvn(a66.x.tension_kv))+' kV a '+(a66.km<10?a66.km.toFixed(1):Math.round(a66.km))+' km':'ninguna a ≤80 km')
      +kvr('Cualquier línea menor más cercana',anyp?(kvn(anyp.x.tension_kv)?fmt(kvn(anyp.x.tension_kv))+' kV':'tensión s/d')+' a '+(anyp.km<10?anyp.km.toFixed(1):Math.round(anyp.km))+' km':'ninguna a ≤80 km')
      +kvr('Líneas menores a ≤10 km',n10.length?Object.entries(por).sort((a,b)=>b[0]-a[0]).map(([kv,n])=>(kv>0?fmt(kv)+' kV':'s/d')+': '+n).join(' · '):'ninguna')+'</div>'
      +'<div class="cn" style="margin-top:2px">OpenStreetMap casi no tiene mapeadas las redes de distribución del país: si acá no aparece nada, no quiere decir que no haya red local.</div>';
  }
  if(g.loc1&&g.loc1.km<=10)h+='<div class="kv">'+kvr('Localidad con red de distribución',g.loc1.l.nombre+' (a '+Math.round(g.loc1.km)+' km)','')+'</div>';
  return h;
}

// ---------- 4) CONFIABILIDAD
function confianza(c,g){
  const conMW=data.filter(d=>d.mw>0).length,pct=data.length?Math.round(100*conMW/data.length):0;
  const fr=document.getElementById('demreal');
  let h='<h3><b class="nb" style="background:#475569">!</b>Qué tan seguro es esto</h3><ul class="cf">'
   +'<li><b>Red ≥132 kV</b>'+T.o+': '+LREAL.length+' tramos y '+SUBS.length+' subestaciones de OpenStreetMap. Puede faltar algún tramo; la geometría es confiable, la completitud no.</li>'
   +'<li><b>Capacidad de las líneas</b>'+T.t+': valor típico por nivel de tensión. <u>No sé</u> cuánta carga lleva hoy cada línea ni cuánto margen real queda.</li>'
   +'<li><b>Potencia de centrales</b>'+T.o+': '+conMW+' de '+data.length+' ('+pct+'%) informan MW. El total oficial es '+fmt(INST_OFICIAL)+' MW'+T.r+'; lo cargado no lo reemplaza.</li>'
   +'<li><b>Demanda del país</b>'+(LIVE?T.r:T.e)+': '+(LIVE?'CAMMESA en vivo.':'estimada, no pude leer CAMMESA ahora.')+'</li>'
   +'<li><b>Demanda provincial y local</b>'+T.e+': reparto por habitantes; no es un dato medido.</li>'
   +'<li><b>Pueblos y habitantes</b>'+GN+': GeoNames; hay localidades sin población informada.</li></ul>'
   +'<div class="al"><b>Lo que ninguna base pública permite saber:</b> la carga actual de cada línea, la capacidad libre de transformación en la subestación, ni si CAMMESA o la distribuidora aceptarían la conexión. Antes de decidir, hay que pedir la factibilidad a la distribuidora de la zona (o a CAMMESA / el transportista si es en 132 kV o más). Este resultado sirve para descartar o priorizar, no para firmar.</div>';
  return h;
}

function cuerpo(){
  if(!CTX)return '';
  const g=G(CTX),X=REQ>0?REQ:0;
  return simHTML()+oferta(CTX,g)+demanda(CTX,g,X)+cobertura(CTX,g,X)+confianza(CTX,g);
}

panelHTML=function(c){
  const g=G(c),l=g.loc1;
  const cerca=l&&l.km<=15;
  const titulo=cerca?l.l.nombre+' <span>· '+c.prov+'</span>':c.prov+(l?' <span>· cerca de '+l.l.nombre+' (a '+Math.round(l.km)+' km)</span>':'');
  return '<div class="pt">'+titulo+'</div>'
   +'<div class="sub" style="margin:0 0 6px">'+c.lat.toFixed(4)+', '+c.lon.toFixed(4)+' · <span id="elev">altitud: consultando…</span>'+(cerca&&l.l.pob?' · '+fmt(l.l.pob)+' hab.':'')+'</div>'
   +'<div class="req"><input id="reqin" type="number" value="'+REQ+'"><span id="simeq"></span></div>'
   +'<div id="fbody">'+cuerpo()+'</div>'
   +'<div class="acts" style="margin-top:12px"><button type="button" id="bshare">🔗 Copiar enlace</button><button type="button" id="bprint">🖨 Exportar ficha</button><span id="bmsg" class="cn"></span></div>'
   +'<div class="fine">Etiquetas: <b>real</b> = dato publicado por la fuente oficial; <b>OSM</b> = mapa colaborativo, puede estar incompleto; <b>típico</b> y <b>estimado</b> = cálculo propio, no medición. Es una orientación previa, no un estudio de factibilidad.</div>';
};
updateSim=function(){const e=document.getElementById('fbody');if(e)e.innerHTML=cuerpo();const h=document.getElementById('simeq');if(h)h.textContent=REQ>0?'≈ '+fmt(REQ*1000)+' casas':''};

// redes chicas del entorno (OSM) y ficha abierta por defecto
const _aq=aqui;
aqui=function(lat,lon){
  const p=_aq(lat,lon);
  if(CTX&&CTX.lat===lat){
    CTX.mtAll=undefined;
    fetch('/api/lineas66?s='+(lat-.8)+'&w='+(lon-.8)+'&n='+(lat+.8)+'&e='+(lon+.8)).then(r=>r.json()).then(arr=>{
      if(!CTX||CTX.lat!==lat||!Array.isArray(arr))throw 0;
      CTX.mtAll=arr.map(x=>{let m=1e9;const cc=x.coords;for(let i=0;i<cc.length-1;i++){const k=distSeg(lat,lon,cc[i],cc[i+1]);if(k<m)m=k}return {x,km:m}}).filter(p=>p.km<=80);
      updateSim();
    }).catch(()=>{if(CTX&&CTX.lat===lat){CTX.mtAll=null;updateSim()}});
  }
  const card=document.getElementById('result');
  if(card&&!card.classList.contains('full')){const b=document.getElementById('cfull');if(b)b.click()}
  return p;
};
})();
