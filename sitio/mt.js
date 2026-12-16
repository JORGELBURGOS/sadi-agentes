// ---- Mejora 4: capa de lineas de 66 kV (se carga por zona al acercarse)
(function(){
const sec=[...document.querySelectorAll('details.sec')].find(d=>/Capas del mapa/.test(d.textContent));
const lab=document.createElement('label');lab.className='row';
lab.innerHTML='<input type="checkbox" id="chMT"><span class="n">Redes chicas (66 kV y menores) <small id="mtn" style="color:var(--mut)"></small></span>';
const ref=document.getElementById('chSub');ref&&ref.closest('label').insertAdjacentElement('afterend',lab);
const colDe=k=>!k?'#94a3b8':k>=60?'#14b8a6':k>=30?'#22c55e':'#84cc16',rend=L.canvas({padding:.3});
const grp=L.layerGroup(),vistas=new Map();
const nota=t=>{const n=document.getElementById('mtn');if(n)n.textContent=t};
async function cargar(){
  if(!document.getElementById('chMT').checked)return;
  if(map.getZoom()<9){nota('(acercate para verlas)');return}
  const b=map.getBounds();
  try{
    const r=await fetch('/api/lineas66?s='+b.getSouth().toFixed(3)+'&w='+b.getWest().toFixed(3)+'&n='+b.getNorth().toFixed(3)+'&e='+b.getEast().toFixed(3));
    const j=await r.json();if(!Array.isArray(j))throw 0;
    j.forEach(x=>{if(vistas.has(x.id))return;const pl=L.polyline(x.coords,{color:colDe(x.tension_kv),weight:x.tension_kv>=60?2.2:1.4,opacity:.9,renderer:rend,interactive:false});pl.addTo(grp);vistas.set(x.id,x)});
    nota(j.length?'('+vistas.size+' tramos)':'(sin datos en esta zona)');
  }catch(e){nota('(error al cargar)')}
}
document.getElementById('chMT').onchange=function(){
  if(this.checked){grp.addTo(map);cargar()}else{map.removeLayer(grp);nota('')}
};
map.on('moveend',cargar);
function popMT(x){const kv=x.tension_kv;return '<b>'+(x.nombre||(kv>=60?'Línea de 66 kV sin nombre':'Línea de distribución'))+'</b><br>Tensión: <b>'+(kv?kv+' kV':'no informada (red de distribución)')+'</b><br>Largo de este tramo: '+fmt(kmLinea(x.coords))+' km<br>Capacidad típica: '+(kv>=60?'unos 20–40 MW':kv>=30?'unos 5–15 MW':'unos 1–5 MW')+' por circuito<br><span style="color:#5d6b78;font-size:12px">Fuente: OpenStreetMap. La capacidad es un valor típico, no medido.</span>'}
map.on('click',e=>{
  if(!map.hasLayer(grp))return;
  const lat=e.latlng.lat,lon=e.latlng.lng,tol=14*40075*Math.cos(lat*Math.PI/180)/(256*Math.pow(2,map.getZoom()));
  let best=null;
  vistas.forEach(x=>{const c=x.coords;for(let i=0;i<c.length-1;i++){const k=distSeg(lat,lon,c[i],c[i+1]);if(k<=tol&&(!best||k<best.k))best={k,x}}});
  if(best)setTimeout(()=>L.popup({maxWidth:260}).setLatLng(e.latlng).setContent(popMT(best.x)).openOn(map),0);
});
})();
