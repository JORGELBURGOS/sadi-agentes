let GEO={type:'FeatureCollection',features:[]};
const TYPES={H:{n:'Hidroeléctrica',c:'#2a78c2'},T:{n:'Térmica',c:'#d9622b'},N:{n:'Nuclear',c:'#8b5cc7'},E:{n:'Eólica',c:'#1aa39a'},S:{n:'Solar',c:'#c99a0a'}};
let LOCS=[], SUBS=[], LREAL=[], DEM=[], NAT=16000, NATNOTE='', supProv={};
const FIRM={H:.5,T:.85,N:.9,E:.3,S:.25};
let SAMPLE=[], LINES=[], data=[], active=new Set(Object.keys(TYPES)), query='', provMW={};
const $=id=>document.getElementById(id);
const fmt=n=>Math.round(n).toLocaleString('es-AR');
const rad=mw=>3.5+Math.sqrt(Math.max(mw,1))*0.42;
const norm=s=>(s||'').toString().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');

const map=L.map('map',{zoomSnap:.25,minZoom:3,maxZoom:18}).setView([-38,-65],4);
map.fitBounds([[-55.5,-74],[-21.5,-53]]);
map.createPane('shade');map.getPane('shade').style.zIndex=250;
map.createPane('grid');map.getPane('grid').style.zIndex=380;

// ---- mapas base y capas de fondo
const tl=(u,o)=>L.tileLayer(u,o);
const BASES={
  calles:tl('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}),
  topo:tl('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',{maxZoom:17,attribution:'© OpenStreetMap, SRTM · OpenTopoMap'}),
  sat:tl('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:18,attribution:'Tiles © Esri'}),
  claro:tl('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',{maxZoom:19,attribution:'© OpenStreetMap © CARTO'}),
  oscuro:tl('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',{maxZoom:19,attribution:'© OpenStreetMap © CARTO'})
};
const shade=tl('https://services.arcgisonline.com/arcgis/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}',{pane:'shade',opacity:.45,maxNativeZoom:15,maxZoom:18,attribution:'Relieve © Esri'});
const red=tl('https://tiles-{s}.openinframap.org/power/{z}/{x}/{y}.png',{subdomains:'abc',maxZoom:18,attribution:'Red © OpenInfraMap'});
let curBase=null,tileErrs=0;
[...Object.values(BASES),shade,red].forEach(l=>l.on('tileerror',()=>{tileErrs++;if(tileErrs===12){const t=$('tilenote');t.style.display='block';t.textContent='Algunas capas de mapa no están cargando (puede ser una capa caída o sin conexión). Probá cambiar de mapa base.'}}));
function setBase(k){if(curBase)map.removeLayer(curBase);curBase=BASES[k]||null;if(curBase){curBase.addTo(map);curBase.bringToBack()}styleProv()}

// ---- provincias, troncales, centrales, celdas
const provLayer=L.geoJSON(null,{style:{color:'#8a98a5',weight:.8,fillColor:'#fff',fillOpacity:0},
  onEachFeature:(f,l)=>l.bindTooltip(()=>{const p=provMW[f.properties.name]||0;return '<b>'+f.properties.name+'</b>'+(p?'<br>'+fmt(p)+' MW visibles':'')},{sticky:true})}).addTo(map);
const lineLayer=L.layerGroup().addTo(map);
const gridLayer=L.layerGroup();
const subLayer=L.layerGroup();let REAL=false;
const plantLayer=L.layerGroup().addTo(map);

function inRing(x,y,r){let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const xi=r[i][0],yi=r[i][1],xj=r[j][0],yj=r[j][1];if((yi>y)!=(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c}
function provOf(lat,lon){for(const f of GEO.features){const g=f.geometry,polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;for(const p of polys){if(inRing(lon,lat,p[0])&&!p.slice(1).some(h=>inRing(lon,lat,h)))return f.properties.name}}return null}
const visible=()=>data.filter(d=>active.has(d.t)&&(!query||norm(d.n+' '+d.prov).includes(query)));

function render(){
  plantLayer.clearLayers();
  const vis=visible();
  vis.slice().sort((a,b)=>b.mw-a.mw).forEach(d=>{
    L.circleMarker([d.lat,d.lon],d.mw?{radius:rad(d.mw),color:'#fff',weight:1.5,fillColor:TYPES[d.t].c,fillOpacity:.85}:{radius:5,color:TYPES[d.t].c,weight:1.5,dashArray:'2 2',fillColor:TYPES[d.t].c,fillOpacity:.25})
     .bindPopup(()=>popCentral(d))
     .bindTooltip(d.n).addTo(plantLayer);
  });
  const tot=vis.reduce((s,d)=>s+d.mw,0);
  $('tot').textContent=fmt(tot);
  $('totsub').textContent='MW visibles · '+vis.length+' centrales';
  const box=$('types');box.innerHTML='';
  for(const k in TYPES){
    const items=data.filter(d=>d.t===k),mw=items.reduce((s,d)=>s+d.mw,0);
    const r=document.createElement('label');r.className='row';
    r.innerHTML='<input type="checkbox" '+(active.has(k)?'checked':'')+'><span class="dot" style="background:'+TYPES[k].c+'"></span><span class="n">'+TYPES[k].n+'</span><span class="v">'+items.length+' · '+fmt(mw)+' MW</span>';
    r.querySelector('input').onchange=e=>{e.target.checked?active.add(k):active.delete(k);render()};
    box.appendChild(r);
  }
  provMW={};supProv={};vis.forEach(d=>{const p=d.prov&&GEO.features.find(f=>norm(f.properties.name)===norm(d.prov))?d.prov:provOf(d.lat,d.lon);if(p){provMW[p]=(provMW[p]||0)+d.mw;const k=norm(p).replace('ciudad de buenos aires','caba');const o=supProv[k]=supProv[k]||{mw:0,firm:0};o.mw+=d.mw;o.firm+=d.mw*FIRM[d.t]}});
  styleProv();drawGrid();
}
const ramp=t=>{const a=[238,244,250],b=[24,86,150];return 'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',')+')'};
function styleProv(){
  const on=$('chProv').checked,max=Math.max(1,...Object.values(provMW)),sinBase=!curBase;
  provLayer.eachLayer(l=>{const n=norm(l.feature.properties.name);
    const key=Object.keys(provMW).find(k=>norm(k)===n||(n==='ciudad de buenos aires'&&norm(k)==='caba'));
    const v=key?provMW[key]:0;
    l.setStyle({fillColor:on&&v?ramp(Math.sqrt(v/max)):'#fff',fillOpacity:on?.6:(sinBase?.9:0),color:curBase===BASES.sat||curBase===BASES.oscuro?'#cbd5e1':'#6b7885',weight:curBase?1.1:.8})});
  const lg=$('legprov');
  const parts=[];
  if(on)parts.push('Provincias: '+[0,.25,.5,.75,1].map(t=>'<i style="background:'+ramp(t)+'"></i>').join('')+' (0 → '+fmt(max)+' MW)');
  lg.style.display=parts.length?'block':'none';lg.innerHTML=parts.join('<br>');
}
function drawGrid(){
  gridLayer.clearLayers();
  if(!$('chGrid').checked)return;
  const s=Number($('cell').value),cells={};
  visible().forEach(d=>{const i=Math.floor(d.lat/s),j=Math.floor(d.lon/s),k=i+'_'+j;(cells[k]=cells[k]||{i,j,mw:0,n:0,t:{}});const c=cells[k];c.mw+=d.mw;c.n++;c.t[d.t]=(c.t[d.t]||0)+d.mw});
  const max=Math.max(1,...Object.values(cells).map(c=>c.mw));
  Object.values(cells).forEach(c=>{
    const det=Object.entries(c.t).sort((a,b)=>b[1]-a[1]).map(([t,v])=>TYPES[t].n+': '+fmt(v)+' MW').join('<br>');
    L.rectangle([[c.i*s,c.j*s],[(c.i+1)*s,(c.j+1)*s]],{pane:'grid',weight:.5,color:'#184a80',fillColor:ramp(Math.sqrt(c.mw/max)),fillOpacity:.55})
      .bindTooltip('<b>'+fmt(c.mw)+' MW</b> en '+c.n+' centrales<br>'+det,{sticky:true}).addTo(gridLayer);
  });
}

