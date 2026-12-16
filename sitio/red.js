// ---- Capa: red de distribución (13,2 kV y menores), dibujada por celdas de ~1 km
(function(){
const ref=document.getElementById('chMT');
const lab=document.createElement('label');lab.className='row';
lab.innerHTML='<input type="checkbox" id="chRD" checked><span class="n">Red de distribución 13,2 kV (zonas con red) <small id="rdn" style="color:var(--mut)"></small></span>';
if(ref)ref.closest('label').insertAdjacentElement('afterend',lab);
const rend=L.canvas({padding:.3}),grp=L.layerGroup().addTo(map),vistas=new Set(),C=0.01;
const nota=t=>{const n=document.getElementById('rdn');if(n)n.textContent=t};
let tk=0;
async function cargar(){
  const ch=document.getElementById('chRD');if(!ch||!ch.checked)return;
  if(map.getZoom()<10){nota('(acercate para verla)');return}
  const b=map.getBounds(),id=++tk;
  try{
    const r=await fetch('/api/celdas?s='+b.getSouth().toFixed(3)+'&w='+b.getWest().toFixed(3)+'&n='+b.getNorth().toFixed(3)+'&e='+b.getEast().toFixed(3));
    const j=await r.json();if(!Array.isArray(j)||id!==tk)return;
    j.forEach(([i,jj,kv])=>{const k=i+','+jj;if(vistas.has(k))return;vistas.add(k);
      L.rectangle([[i*C,jj*C],[(i+1)*C,(jj+1)*C]],{stroke:false,fillColor:kv>=30?'#22c55e':'#f59e0b',fillOpacity:.38,renderer:rend,interactive:false}).addTo(grp)});
    nota(j.length?'':'(sin datos en esta zona)');
  }catch(e){nota('(error al cargar)')}
}
document.getElementById('chRD').onchange=function(){if(this.checked){grp.addTo(map);cargar()}else{map.removeLayer(grp);nota('')}};
map.on('moveend',cargar);setTimeout(cargar,1500);
})();
