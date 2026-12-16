// ---- controles
$('base').onchange=e=>setBase(e.target.value);
$('chRelieve').onchange=e=>e.target.checked?shade.addTo(map):map.removeLayer(shade);
$('chRed').onchange=e=>{if(e.target.checked){red.addTo(map)}else map.removeLayer(red)};
$('chProv').onchange=styleProv;
$('chGrid').onchange=e=>{$('gridCtl').style.display=e.target.checked?'block':'none';e.target.checked?gridLayer.addTo(map):map.removeLayer(gridLayer);drawGrid()};
$('cell').onchange=drawGrid;
$('chSub').onchange=e=>e.target.checked?subLayer.addTo(map):map.removeLayer(subLayer);
$('chLines').onchange=e=>e.target.checked?lineLayer.addTo(map):map.removeLayer(lineLayer);
$('chPlants').onchange=e=>e.target.checked?plantLayer.addTo(map):map.removeLayer(plantLayer);
$('q').oninput=e=>{query=norm(e.target.value.trim());render();
  const v=visible();if(query&&v.length)map.fitBounds(L.latLngBounds(v.map(d=>[d.lat,d.lon])).pad(.5),{maxZoom:8})};

function note(txt){$('srcnote').innerHTML=txt}
function sampleNote(){const osm=SAMPLE.filter(d=>d.src==='osm').length;note(osm?'<b>Datos de OpenStreetMap</b>: '+osm+' centrales, subestaciones y líneas de alta tensión, actualizados por los agentes cada semana. La potencia sale de lo que cargó la comunidad y muchas centrales no la tienen: los MW son un piso, no el total oficial. Falta cruzar con CAMMESA.':'<b>Muestra de referencia</b>: '+SAMPLE.length+' centrales aproximadas.')}
$('reset').onclick=()=>{data=SAMPLE.slice();active=new Set(Object.keys(TYPES));sampleNote();render();map.fitBounds([[-55.5,-74],[-21.5,-53]])};

// ---- carga de archivos oficiales
const pick=(o,res)=>{for(const k of Object.keys(o)){const nk=norm(k);if(res.some(r=>r.test(nk)))return o[k]}return undefined};
function toType(s){s=norm(s);if(/nuclear/.test(s))return'N';if(/eolic|wind/.test(s))return'E';if(/solar|fotovolt/.test(s))return'S';if(/hidro|hydro|agua|bombeo/.test(s))return'H';return'T'}
function rowToPlant(o){
  let lat=parseFloat(String(pick(o,[/^lat/,/^y$/])).replace(',','.')),lon=parseFloat(String(pick(o,[/^lon/,/^x$/])).replace(',','.'));
  if(o.__ll){lon=o.__ll[0];lat=o.__ll[1]}
  if(!isFinite(lat)||!isFinite(lon))return null;
  const mw=parseFloat(String(pick(o,[/potencia|^mw$|pot_|capacidad/])||0).replace(',','.'))||0;
  const n=pick(o,[/^nombre|^central|denomin|^name|^nom/])||pick(o,[/agente|empresa/])||'Central';
  const tec=(pick(o,[/tecnolog|^tipo|fuente|^gen/])||'')+' '+(pick(o,[/combust/])||'');
  return {n:String(n),prov:pick(o,[/provincia|^prov/])||provOf(lat,lon)||'',lat,lon,mw,t:toType(tec)};
}
function parseCSV(text){
  const lines=text.replace(/^﻿/,'').split(/\r?\n/).filter(Boolean);if(!lines.length)return[];
  const sep=(lines[0].match(/;/g)||[]).length>(lines[0].match(/,/g)||[]).length?';':',';
  const split=l=>{const out=[];let c='',q=false;for(const ch of l){if(ch==='"')q=!q;else if(ch===sep&&!q){out.push(c);c=''}else c+=ch}out.push(c);return out};
  const h=split(lines[0]).map(s=>s.trim());
  return lines.slice(1).map(l=>{const v=split(l),o={};h.forEach((k,i)=>o[k]=v[i]);return o});
}
async function loadFile(f){
  try{
    let rows=[];
    if(/\.zip$/i.test(f.name)){
      if(typeof shp==='undefined')throw new Error('No se pudo cargar el lector de shapefile.');
      const gj=await shp(await f.arrayBuffer());(Array.isArray(gj)?gj:[gj]).forEach(c=>c.features.forEach(ft=>{if(ft.geometry&&ft.geometry.type==='Point')rows.push(Object.assign({__ll:ft.geometry.coordinates},ft.properties))}));
    }else if(/\.(geo)?json$/i.test(f.name)){
      const gj=JSON.parse(await f.text());gj.features.forEach(ft=>{if(ft.geometry&&ft.geometry.type==='Point')rows.push(Object.assign({__ll:ft.geometry.coordinates},ft.properties))});
    }else rows=parseCSV(await f.text());
    const pl=rows.map(rowToPlant).filter(Boolean);
    if(!pl.length)throw new Error('No encontré columnas de latitud/longitud.');
    data=pl;active=new Set(Object.keys(TYPES));render();
    map.fitBounds(L.latLngBounds(pl.map(d=>[d.lat,d.lon])).pad(.1));
    note('<b>Cargado:</b> '+f.name+' · '+pl.length+' centrales. Tecnología y potencia se detectan por el nombre de las columnas; revisá que coincidan con lo esperado.');
  }catch(e){note('<b>No pude leer el archivo:</b> '+e.message)}
}
$('file').onchange=e=>{if(e.target.files[0])loadFile(e.target.files[0])};

async function boot(){
  setBase('calles');
  try{
    const gr=await fetch('https://cdn.jsdelivr.net/npm/@amcharts/amcharts5-geodata@5.2.0/json/argentinaLow.json');
    GEO=await gr.json();provLayer.addData(GEO);
  }catch(e){}
  try{
    const r=await fetch('/api/datos');if(!r.ok)throw new Error('HTTP '+r.status);
    const j=await r.json();
    DEM=j.demanda||[];const pn=(j.param||[]).find(x=>x.clave==='demanda_media_nacional_mw');if(pn){NAT=Number(pn.valor);NATNOTE=pn.nota||'';const dr=document.getElementById('demreal');if(dr)dr.innerHTML=NATNOTE.indexOf('CAMMESA')===0?'⚡ Demanda del país ahora: <b>'+fmt(NAT)+' MW</b> <span>CAMMESA · '+NATNOTE.slice(22,38).replace('T',' ')+'</span>':'Demanda del país (estimada): <b>'+fmt(NAT)+' MW</b>'}
    SAMPLE=j.centrales.map(c=>({n:c.nombre,prov:c.provincia,lat:c.lat,lon:c.lon,mw:Number(c.potencia_mw),t:c.tecnologia,src:c.fuente}));
    const real=(j.lineas||[]);
    if(real.length){
      LINES=real.map(x=>x.coords);LREAL=real;SUBS=(j.subestaciones||[]);
      const cv=L.canvas({padding:.3});
      real.forEach(x=>L.polyline(x.coords,{renderer:cv,color:x.tension_kv>=500?'#e11d48':x.tension_kv>=330?'#f97316':x.tension_kv>=220?'#a855f7':'#0ea5e9',weight:x.tension_kv>=500?2.5:1.6,opacity:.85}).bindTooltip((x.nombre||'Línea')+(x.tension_kv?' · '+x.tension_kv+' kV':'')).addTo(lineLayer));
      (j.subestaciones||[]).forEach(x=>L.circleMarker([x.lat,x.lon],{renderer:cv,radius:3,color:'#334155',weight:1,fillColor:'#fff',fillOpacity:1}).bindTooltip((x.nombre||'Subestación')+(x.tension_kv?' · '+x.tension_kv+' kV':'')).addTo(subLayer));
    }else{
      LINES=j.troncales.map(x=>x.coords);
      LINES.forEach(l=>L.polyline(l,{color:'#e11d48',weight:2.5,dashArray:'6 5',opacity:.85}).bindTooltip('Troncal 500 kV (esquema)').addTo(lineLayer));
    }
    REAL=real.length>0;
    fetch('/api/localidades').then(x=>x.json()).then(l=>{LOCS=l.map(a=>({nombre:a[0],lat:a[1],lon:a[2],pob:a[3]||0}))}).catch(()=>{});
    data=SAMPLE.slice();sampleNote();render();
  }catch(e){note('<b>No pude leer la base:</b> '+e.message)}
}
render();boot();
