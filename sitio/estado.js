// ---- Mejora 5: frescura de los datos y estado de los agentes
(function(){
const NOM={osm:'Red y centrales (OpenStreetMap)',demanda_rt:'Demanda en tiempo real (CAMMESA)',localidades:'Pueblos (GeoNames)',lineas_mt:'Líneas de 66 kV (OpenStreetMap)',cammesa:'Datos CAMMESA'};
const hace=ms=>{const m=Math.round(ms/60000);if(m<2)return 'hace un momento';if(m<90)return 'hace '+m+' min';const h=Math.round(m/60);if(h<48)return 'hace '+h+' h';return 'hace '+Math.round(h/24)+' días'};
const chip=()=>document.getElementById('demreal');
let ULT=null;
function pintarChip(mw,fecha,vivo){
  const c=chip();if(!c)return;ULT=[mw,fecha,vivo];
  const t=new Date(fecha.length<=16?fecha+':00-03:00':fecha),ms=Date.now()-t.getTime();
  const viejo=ms>3*3600e3;
  c.innerHTML='⚡ Demanda del país: <b>'+fmt(mw)+' MW</b> <span>CAMMESA · '+(vivo?'en vivo, ':'')+hace(ms)+'</span>'+(viejo?' <span style="color:#b45309">⚠ dato viejo</span>':'');
}
// main.js escribe el chip después de cargar los datos: si pisa el nuestro, lo repintamos
if(chip())new MutationObserver(()=>{const c=chip();if(ULT&&c.textContent.indexOf('hace')<0)pintarChip(ULT[0],ULT[1],ULT[2])}).observe(chip(),{childList:true,characterData:true,subtree:true});
// demanda en vivo desde el servidor (no depende de la tarea horaria)
fetch('/api/demanda').then(r=>r.json()).then(j=>{
  if(!j||!j.mw)throw 0;
  NAT=j.mw;NATNOTE='CAMMESA tiempo real '+j.fecha.slice(0,16)+' (prom. del dia '+j.prom_dia+' MW)';
  pintarChip(j.mw,j.fecha.slice(0,16),true);
}).catch(()=>{
  let n=0;const t=setInterval(()=>{n++;if(NATNOTE.indexOf('CAMMESA')===0){clearInterval(t);pintarChip(NAT,NATNOTE.slice(20,36))}else if(n>40)clearInterval(t)},500);
});
// estado de agentes dentro de "Datos y fuentes"
const sec=[...document.querySelectorAll('details.sec')].find(d=>/Datos y fuentes/.test(d.textContent));
if(sec){
  const box=document.createElement('div');box.id='estado';box.className='note';box.style.marginTop='10px';box.textContent='Estado de los datos: consultando…';
  sec.appendChild(box);
  fetch('/api/estado').then(r=>r.json()).then(j=>{
    const ok={};(j.ultima_ok||[]).forEach(x=>ok[x.agente]=x);
    const rows=(j.ultima||[]).map(u=>{
      const o=ok[u.agente],f=o&&o.fin?hace(Date.now()-new Date(o.fin).getTime()):'nunca';
      let est=u.estado,col='#15803d';
      if(u.estado==='en_curso'){if(Date.now()-new Date(u.inicio).getTime()>3*3600e3){est='interrumpida';col='#b91c1c'}else{est='corriendo';col='#b45309'}}
      else if(u.estado==='error'){col='#b91c1c'}else if(u.estado==='parcial'){col='#b45309'}
      const d=u.detalle||{};const ex=u.agente==='lineas_mt'&&d.progreso?' · '+d.progreso+'/'+d.de+' zonas':'';
      return '<tr><td>'+(NOM[u.agente]||u.agente)+'</td><td>'+f+'</td><td style="color:'+col+'">'+est+ex+'</td></tr>';
    }).join('');
    const c=j.conteos||{};
    box.innerHTML='<b>Estado de los datos</b><table style="width:100%;font-size:12px;margin-top:4px"><tr><td></td><td>Última OK</td><td>Ahora</td></tr>'+rows+'</table><div style="margin-top:6px">En la base: '+fmt(+c.centrales)+' centrales, '+fmt(+c.lineas)+' líneas (≥132 kV), '+fmt(+c.lineas_mt)+' tramos de 66 kV, '+fmt(+c.subestaciones)+' subestaciones, '+fmt(+c.localidades)+' pueblos.</div>';
  }).catch(()=>{box.textContent='No pude consultar el estado de los datos.'});
}
})();
