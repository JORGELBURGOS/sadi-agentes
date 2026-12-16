// ---- Ficha del lugar: OFERTA, DEMANDA y COBERTURA, con la confiabilidad de cada dato
(function(){
const st=document.createElement('style');
st.textContent=`
html,body{font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
#result{position:absolute;top:14px;right:14px;left:auto;bottom:auto;width:470px;min-width:340px;max-width:calc(100% - 24px);max-height:calc(100% - 28px);min-height:90px;padding:0!important;background:#fff;border:1px solid #c5cfd8!important;border-radius:12px!important;box-shadow:0 12px 36px #0004!important;overflow:hidden;resize:both;z-index:1300}
#result.has{display:flex!important;flex-direction:column}
#result .ctop,#result #sheetH{display:none!important}
#wbar{display:flex;align-items:center;gap:6px;padding:8px 8px 8px 14px;background:#1c2630;color:#fff;cursor:move;user-select:none;flex:none;touch-action:none}
#wbar #wt{flex:1;font-weight:700;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#wbar button{background:#ffffff1f;color:#fff;border:0;border-radius:6px;width:28px;height:26px;font-size:15px;line-height:1;cursor:pointer;padding:0}
#wbar button:hover{background:#ffffff40}
#result #here{flex:1 1 auto;min-height:0;overflow:auto;padding:12px 16px 16px!important}
#result.mini{height:auto!important;resize:none;min-height:0}#result.mini #here{display:none}
.here .sub{font-size:12.5px;color:#5d6b78;margin:0 0 10px!important}
.ver{border-left:6px solid;border-radius:8px;padding:10px 14px;margin:0 0 12px}
.ver .vt{font-size:18px;font-weight:700;line-height:1.2}.ver .vd{font-size:13.5px;margin-top:3px;color:#2b3640}
details.cat{border:1px solid #d6dde3;border-left:6px solid;border-radius:8px;margin:0 0 8px;background:#fff}
details.cat>summary{list-style:none;display:grid;grid-template-columns:1fr auto 18px;gap:1px 12px;align-items:center;padding:9px 12px;cursor:pointer;color:#111!important;font-size:13px!important}
details.cat>summary::-webkit-details-marker{display:none}
details.cat>summary::after{content:'▾';grid-column:3;grid-row:1/3;color:#5d6b78;font-size:14px}
details.cat[open]>summary::after{content:'▴'}
details.cat>summary:hover{background:#f6f9fb}
details.cat .cl{grid-column:1;font-size:11px;font-weight:700;letter-spacing:.06em;color:#5d6b78}
details.cat .cb{grid-column:2;grid-row:1/3;font-size:22px;font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}
details.cat .cs{grid-column:1;font-size:12px;line-height:1.35;color:#3b4752}
details.cat>.cx{padding:2px 14px 12px;border-top:1px solid #e6ebef}
.lead{border-left:4px solid;padding:6px 12px;margin:10px 0;font-size:13.5px;line-height:1.45;background:#f7f9fb;border-radius:0 6px 6px 0}
.here table.t{width:100%;border-collapse:collapse;font-size:12.5px;margin:4px 0 8px}
.here table.t th{font-weight:600;color:#5d6b78;text-align:left;font-size:11.5px;padding:4px 6px;border-bottom:2px solid #d6dde3}
.here table.t td{padding:5px 6px;border-bottom:1px solid #e6ebef;vertical-align:top;text-align:left;color:#111}
.here table.t th.n,.here table.t td.n{text-align:right;white-space:nowrap}
.here .kv{display:grid;grid-template-columns:1fr auto;gap:4px 14px;font-size:12.5px;margin:4px 0 8px;padding:6px 0;border-top:1px solid #e6ebef}.here .kv span:nth-child(2n){text-align:right;font-variant-numeric:tabular-nums;font-weight:600}
.here .sb{font-size:11.5px;color:#2b3640;margin:12px 0 2px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}
.here .cn{font-size:12px;color:#5d6b78;line-height:1.45}
.here .al{font-size:12.5px;border-left:4px solid #b45309;background:#fff7ed;padding:7px 12px;margin:8px 0;line-height:1.45}
.here ul.cf{margin:6px 0;padding-left:18px;font-size:12.5px}.here ul.cf li{margin:5px 0;line-height:1.45}
details.conf{border:1px solid #d6dde3;border-radius:8px;margin:0 0 8px}details.conf>summary{padding:8px 12px;font-size:13px!important;font-weight:700;cursor:pointer;color:#111!important}details.conf>.cx{padding:0 14px 10px}
.here .acts{margin-top:10px}.here .fine{font-size:11px;color:#5d6b78;margin-top:10px}
.leaflet-container{background:#eef2f5}
@media(max-width:760px){#result{left:6px!important;right:6px!important;width:auto;top:auto;bottom:6px;max-height:70vh}}
`;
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
function oferta(c,g,e){
  const rv=reservaNacional();
  let h='<div class="lead" style="border-color:'+e.en.col+'"><b>'+e.en.tit+'</b><br>'+e.en.det+'</div>';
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
  let h='';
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
function cobertura(c,g,X,e){
  const dm=Math.min(g.subs[0]?g.subs[0].km:1e9,g.lines[0]?g.lines[0].km:1e9);
  const kvN=(g.subs[0]&&(!g.lines[0]||g.subs[0].km<=g.lines[0].km)?kvn(g.subs[0].s.tension_kv):(g.lines[0]?kvn(g.lines[0].x.tension_kv):0))||132;
  const cap=capMinOf(kvN);
  let h='<div class="lead" style="border-color:'+e.red.col+'"><b>'+e.red.tit+'</b><br>'+e.red.det+'</div>';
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
  // redes de menos de 132 kV (datos oficiales de la Secretaría de Energía + OSM)
  h+='<div class="sb">Redes de menos de 132 kV (distribución)'+T.r+'</div>';
  const rd=c.red;
  if(rd===undefined)h+='<div class="cn" style="margin-top:0">Consultando…</div>';
  else if(rd===null)h+='<div class="al">No pude consultar la red de distribución en este momento.</div>';
  else if(!rd.total)h+='<div class="al">No hay datos oficiales de redes de distribución en esta zona. Las distribuidoras de algunas provincias no publicaron su red, así que <b>no se puede afirmar que no exista</b>.</div>';
  else{
    const q=rd.rad,kvt2=x=>x?fmt(x)+' kV':'s/d';
    h+='<div class="kv">'+kvr('Red de distribución más cercana',rd.cerca?(rd.cerca.kv?fmt(rd.cerca.kv)+' kV':'tensión s/d')+' a '+(rd.cerca.km<10?rd.cerca.km.toFixed(1):Math.round(rd.cerca.km))+' km':'ninguna a ≤35 km')
      +q.map(x=>kvr('Red mapeada a ≤'+x.r+' km',x.km?fmt(x.km)+' km de línea · hasta '+kvt2(x.kv):'ninguna')).join('')+'</div>';
    if(rd.fuentes&&rd.fuentes.length)h+='<div class="cn" style="margin-top:2px">Distribuidora(s) en la zona (a ≤10 km): '+rd.fuentes.map(f=>f.n).join(', ')+'.</div>';
  }
  if(c.mtAll===undefined)h+='<div class="cn" style="margin-top:0">Consultando líneas de 33 kV y más…</div>';
  else if(c.mtAll===null)h+='<div class="al">No pude consultar las líneas de 33 a 132 kV en este momento.</div>';
  else{
    const mk=c.mtAll,a66=mk.filter(p=>kvn(p.x.tension_kv)>=60).sort((a,b)=>a.km-b.km)[0],a33=mk.filter(p=>kvn(p.x.tension_kv)>=30).sort((a,b)=>a.km-b.km)[0];
    const dd=p=>p?fmt(kvn(p.x.tension_kv))+' kV a '+(p.km<10?p.km.toFixed(1):Math.round(p.km))+' km':'ninguna a ≤80 km';
    h+='<div class="kv">'+kvr('Línea de 66 kV o más (sub-transmisión) más cercana',dd(a66))+kvr('Línea de 33 kV o más más cercana',dd(a33))+'</div>';
  }
  h+='<div class="cn" style="margin-top:2px">Fuente: redes que las distribuidoras entregaron a la Secretaría de Energía (archivos de 2017 a 2024; no cubren todas las provincias ni toda la red). Falta lo construido después y las zonas sin datos; un vacío no prueba que no haya red.</div>';
  if(g.loc1&&g.loc1.km<=10)h+='<div class="kv">'+kvr('Localidad con red de distribución',g.loc1.l.nombre+' (a '+Math.round(g.loc1.km)+' km)','')+'</div>';
  return h;
}

// ---------- 4) CONFIABILIDAD
function confianza(c,g){
  const conMW=data.filter(d=>d.mw>0).length,pct=data.length?Math.round(100*conMW/data.length):0;
  const fr=document.getElementById('demreal');
  let h='<ul class="cf">'
   +'<li><b>Red ≥132 kV</b>'+T.o+': '+LREAL.length+' tramos y '+SUBS.length+' subestaciones de OpenStreetMap. Puede faltar algún tramo; la geometría es confiable, la completitud no.</li>'
   +'<li><b>Capacidad de las líneas</b>'+T.t+': valor típico por nivel de tensión. <u>No sé</u> cuánta carga lleva hoy cada línea ni cuánto margen real queda.</li>'
   +'<li><b>Potencia de centrales</b>'+T.o+': '+conMW+' de '+data.length+' ('+pct+'%) informan MW. El total oficial es '+fmt(INST_OFICIAL)+' MW'+T.r+'; lo cargado no lo reemplaza.</li>'
   +'<li><b>Demanda del país</b>'+(LIVE?T.r:T.e)+': '+(LIVE?'CAMMESA en vivo.':'estimada, no pude leer CAMMESA ahora.')+'</li>'
   +'<li><b>Demanda provincial y local</b>'+T.e+': reparto por habitantes; no es un dato medido.</li>'
   +'<li><b>Pueblos y habitantes</b>'+GN+': GeoNames; hay localidades sin población informada.</li></ul>'
   +'<div class="al"><b>Lo que ninguna base pública permite saber:</b> la carga actual de cada línea, la capacidad libre de transformación en la subestación, ni si CAMMESA o la distribuidora aceptarían la conexión. Antes de decidir, hay que pedir la factibilidad a la distribuidora de la zona (o a CAMMESA / el transportista si es en 132 kV o más). Este resultado sirve para descartar o priorizar, no para firmar.</div>';
  return h;
}

const OPEN={};
document.addEventListener('toggle',ev=>{const d=ev.target;if(d&&d.dataset&&d.dataset.k&&/^(cat|conf)$/.test(d.className))OPEN[d.dataset.k]=d.open},true);
function sec(k,lab,n,sub,st,col,body){return '<details class="cat" data-k="'+k+'"'+(OPEN[k]?' open':'')+' style="border-left-color:'+col+'"><summary><span class="cl">'+lab+'</span><span class="cb"><b>'+n+'</b></span><span class="cs">'+sub+'<br><b style="color:'+col+'">'+st+'</b></span></summary><div class="cx">'+body+'</div></details>'}
function cuerpo(){
  if(!CTX)return '';
  const c=CTX,g=G(c),X=REQ>0?REQ:0,e=evalSim(c,X||0.001);
  const r100=g.rad[2],kvN=(g.subs[0]&&(!g.lines[0]||g.subs[0].km<=g.lines[0].km)?kvn(g.subs[0].s.tension_kv):(g.lines[0]?kvn(g.lines[0].x.tension_kv):0))||132;
  const dm=Math.min(g.subs[0]?g.subs[0].km:1e9,g.lines[0]?g.lines[0].km:1e9);
  const totPob=(DEM.reduce((s,x)=>s+Number(x.poblacion_millones),0)*1e6)||46e6;
  const pob25=g.locs.filter(x=>x.km<=25&&x.l.pob>0).reduce((s,x)=>s+x.l.pob,0),zon=pob25*NAT/totPob;
  const ver=X>0?'<div class="ver" style="border-color:'+e.f.col+';background:'+e.f.col+'12"><div class="vt" style="color:'+e.f.col+'">'+ICO(e.f.col)+e.f.t+'</div><div class="vd">'+e.f.d+'</div></div>':'<div class="ver" style="border-color:#94a3b8"><div class="vt">Ingresá cuántos MW querés conectar (arriba)</div></div>';
  return ver
   +sec('o','OFERTA',mwf(r100.firm)+' MW','generación firme a 100 km · '+r100.n+' centrales'+(r100.sm?' ('+r100.sm+' sin MW)':''),ICO(e.en.col)+e.en.tit.replace(/^Sí: /,''),e.en.col,oferta(c,g,e))
   +sec('d','DEMANDA',pob25>0?mwf(zon)+' MW':'s/d',pob25>0?'consumo estimado de la zona ('+fmt(pob25)+' hab. a ≤25 km) · país ahora '+fmt(NAT)+' MW':'sin habitantes informados cerca · país ahora '+fmt(NAT)+' MW',X>0&&zon>0?'Tu pedido = '+(X/zon>=10?fmt(X/zon):(X/zon).toLocaleString('es-AR',{maximumFractionDigits:1}))+'× la zona':'Estimado por habitantes','#475569',demanda(c,g,X))
   +sec('c','COBERTURA',dm>=1e9?'sin red':fmt(kvN)+' kV','red de 132 kV o más más cercana, a '+(dm>=1e9?'—':(dm<10?dm.toFixed(1):Math.round(dm)))+' km',ICO(e.red.col)+e.red.tit,e.red.col,cobertura(c,g,X,e))
   +'<details class="conf" data-k="q"'+(OPEN.q?' open':'')+'><summary>Qué tan seguro es esto</summary><div class="cx">'+confianza(c,g)+'</div></details>';
}

panelHTML=function(c){
  const g=G(c),l=g.loc1;
  const cerca=l&&l.km<=15;
  const titulo=cerca?l.l.nombre+' <span>· '+c.prov+'</span>':c.prov+(l?' <span>· cerca de '+l.l.nombre+' (a '+Math.round(l.km)+' km)</span>':'');
  const wt=document.getElementById('wt');if(wt)wt.innerHTML=titulo.replace(/<span>/g,'<span style="font-weight:400;font-size:12.5px;opacity:.8">');
  return '<div class="sub">'+c.lat.toFixed(4)+', '+c.lon.toFixed(4)+' · <span id="elev">altitud: consultando…</span>'+(cerca&&l.l.pob?' · '+fmt(l.l.pob)+' hab.':'')+'</div>'
   +'<div class="req"><input id="reqin" type="number" value="'+REQ+'"><span id="simeq"></span></div>'
   +'<div id="fbody">'+cuerpo()+'</div>'
   +'<div class="acts"><button type="button" id="bshare">🔗 Copiar enlace</button><button type="button" id="bprint">🖨 Exportar ficha</button><span id="bmsg" class="cn"></span></div>'
   +'<div class="fine">Etiquetas: <b>real</b> = dato publicado por la fuente oficial; <b>OSM</b> = mapa colaborativo, puede estar incompleto; <b>típico</b> y <b>estimado</b> = cálculo propio, no medición. Es una orientación previa, no un estudio de factibilidad.</div>';
};
updateSim=function(){const e=document.getElementById('fbody');if(e)e.innerHTML=cuerpo();const h=document.getElementById('simeq');if(h)h.textContent=REQ>0?'≈ '+fmt(REQ*1000)+' casas':''};

{
  const card=document.getElementById('result'),bar=document.createElement('div');
  bar.id='wbar';bar.innerHTML='<span id="wt">Lugar elegido</span><button type="button" id="wmin" title="Minimizar" aria-label="Minimizar">–</button><button type="button" id="wx" title="Cerrar" aria-label="Cerrar">✕</button>';
  card.insertBefore(bar,card.firstChild);
  let dr=null;
  bar.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;const r=card.getBoundingClientRect(),m=card.parentElement.getBoundingClientRect();dr={dx:e.clientX-r.left,dy:e.clientY-r.top,m};try{bar.setPointerCapture(e.pointerId)}catch(_){}});
  bar.addEventListener('pointermove',e=>{if(!dr)return;let x=e.clientX-dr.dx-dr.m.left,y=e.clientY-dr.dy-dr.m.top;x=Math.max(0,Math.min(dr.m.width-90,x));y=Math.max(0,Math.min(dr.m.height-40,y));card.style.right='auto';card.style.left=x+'px';card.style.top=y+'px';card.style.maxHeight=Math.max(120,dr.m.height-y-12)+'px'});
  const fin=()=>{dr=null};bar.addEventListener('pointerup',fin);bar.addEventListener('pointercancel',fin);
  document.getElementById('wmin').onclick=()=>card.classList.toggle('mini');
  document.getElementById('wx').onclick=()=>card.classList.remove('has');
  bar.addEventListener('dblclick',e=>{if(!e.target.closest('button'))card.classList.toggle('mini')});
}
try{document.getElementById('base').value='claro';setBase('claro')}catch(e){}
setTimeout(()=>map.invalidateSize(),300);
// redes chicas del entorno (OSM) y ficha abierta por defecto
const _aq=aqui;
aqui=function(lat,lon){
  const p=_aq(lat,lon);
  if(CTX&&CTX.lat===lat){
    CTX.mtAll=undefined;CTX.red=undefined;
    fetch('/api/red?lat='+lat+'&lon='+lon).then(r=>r.json()).then(j=>{if(!CTX||CTX.lat!==lat)return;CTX.red=(j&&typeof j.total==='number')?j:null;updateSim()}).catch(()=>{if(CTX&&CTX.lat===lat){CTX.red=null;updateSim()}});
    fetch('/api/lineas66?s='+(lat-.8)+'&w='+(lon-.8)+'&n='+(lat+.8)+'&e='+(lon+.8)).then(r=>r.json()).then(arr=>{
      if(!CTX||CTX.lat!==lat||!Array.isArray(arr))throw 0;
      CTX.mtAll=arr.map(x=>{let m=1e9;const cc=x.coords;for(let i=0;i<cc.length-1;i++){const k=distSeg(lat,lon,cc[i],cc[i+1]);if(k<m)m=k}return {x,km:m}}).filter(p=>p.km<=80);
      updateSim();
    }).catch(()=>{if(CTX&&CTX.lat===lat){CTX.mtAll=null;updateSim()}});
  }
  const card=document.getElementById('result');if(card)card.classList.remove('mini');
  if(card&&!card.classList.contains('full')){const b=document.getElementById('cfull');if(b)b.click()}
  return p;
};
})();
