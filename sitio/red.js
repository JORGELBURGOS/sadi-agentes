// ---- Capa: red de distribución (13,2 kV y menores), dibujada por celdas de ~1 km
(function(){
const ref=document.getElementById('chMT');
const lab=document.createElement('label');lab.className='row';
lab.innerHTML='<input type="checkbox" id="chRD" checked><span class="n">Red de distribución 13,2 kV (naranja: oficial · violeta punteado: inferida, indicativa) <small id="rdn" style="color:var(--mut)"></small></span>';
if(ref)ref.closest('label').insertAdjacentElement('afterend',lab);
const rend=L.canvas({padding:.3}),grp=L.layerGroup().addTo(map),vistas=new Set(),C=0.01;
const nota=t=>{const n=document.getElementById('rdn');if(n)n.textContent=t};
let tk=0;
async function cargar(){
  const ch=document.getElementById('chRD');if(!ch||!ch.checked)return;
  if(map.getZoom()<10){nota('(acercate para verla)');return}
  if(map.getZoom()>=11){nota('');return}
  const b=map.getBounds(),id=++tk;
  try{
    const r=await fetch('/api/celdas?s='+b.getSouth().toFixed(3)+'&w='+b.getWest().toFixed(3)+'&n='+b.getNorth().toFixed(3)+'&e='+b.getEast().toFixed(3));
    const j=await r.json();if(!Array.isArray(j)||id!==tk)return;
    j.forEach(([i,jj,kv])=>{const k=i+','+jj;if(vistas.has(k))return;vistas.add(k);
      L.rectangle([[i*C,jj*C],[(i+1)*C,(jj+1)*C]],{stroke:false,fillColor:kv>=30?'#22c55e':'#f59e0b',fillOpacity:.38,renderer:rend,interactive:false}).addTo(grp)});
    nota(j.length?'':'(sin datos en esta zona)');
  }catch(e){nota('(error al cargar)')}
}
// ---- trazos reales (zoom >= 11)
const rendL=L.canvas({padding:.3}),grpL=L.layerGroup().addTo(map),tejas=new Set();let tk2=0;
function decodificar(i,j,pls){
  const oy=i*0.05,ox=j*0.05,out=[];
  pls.forEach(fl=>{let y=fl[0],x=fl[1];const c=[[oy+y*1e-4,ox+x*1e-4]];for(let q=2;q+1<fl.length;q+=2){y+=fl[q];x+=fl[q+1];c.push([oy+y*1e-4,ox+x*1e-4])}out.push(c)});
  return out;
}
async function cargarL(){
  const ch=document.getElementById('chRD');if(!ch||!ch.checked||map.getZoom()<11)return;
  const b=map.getBounds(),id=++tk2;
  try{
    const r=await fetch('/api/trazos?s='+b.getSouth().toFixed(3)+'&w='+b.getWest().toFixed(3)+'&n='+b.getNorth().toFixed(3)+'&e='+b.getEast().toFixed(3));
    const j=await r.json();if(!Array.isArray(j)||id!==tk2)return;
    j.forEach(([i,jj,pls,inf])=>{const k=i+','+jj+','+pls.length+','+inf;if(tejas.has(k))return;tejas.add(k);
      L.polyline(decodificar(i,jj,pls),inf?{color:'#7c3aed',weight:1.3,opacity:.8,dashArray:'5 5',renderer:rendL,interactive:false}:{color:'#d97706',weight:1.3,opacity:.85,renderer:rendL,interactive:false,smoothFactor:1.2}).addTo(grpL)});
  }catch(e){}
}
map.on('moveend',cargarL);setTimeout(cargarL,1800);
function sync(){const z=map.getZoom(),on=document.getElementById('chRD').checked;if(on&&z>=11){if(map.hasLayer(grp))map.removeLayer(grp)}else if(on&&!map.hasLayer(grp))grp.addTo(map)}
map.on('zoomend',sync);
document.getElementById('chRD').addEventListener('change',function(){if(this.checked){grpL.addTo(map);cargarL();sync()}else map.removeLayer(grpL)});
document.getElementById('chRD').onchange=function(){if(this.checked){grp.addTo(map);cargar();sync()}else{map.removeLayer(grp);nota('')}};
map.on('moveend',cargar);setTimeout(cargar,1500);
})();
