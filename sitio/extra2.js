// ---- Demanda del día (gráfico), comparar dos puntos y aviso de redes chicas
(function(){
// 1) gráfico de demanda del día, al tocar el chip
const chip=document.getElementById('demreal');
const pop=document.createElement('div');pop.id='demchart';pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Demanda del día');
pop.style.cssText='position:fixed;top:48px;left:12px;width:380px;max-width:calc(100vw - 24px);background:var(--panel);color:var(--ink);border:1px solid var(--line);border-radius:12px;padding:10px 12px;z-index:2500;box-shadow:0 8px 24px #0004;display:none;font-size:12px';
document.body.appendChild(pop);
let SERIE=null;
function svg(serie){
  const W=356,H=170,pl=36,pr=8,pt=10,pb=22,rv=reservaNacional();
  const vals=[];serie.forEach(p=>{[p.hoy,p.ayer,p.prev].forEach(v=>{if(v)vals.push(v)})});
  const mx=Math.max(PICO_RECORD,rv.firm,...vals)*1.04,mn=Math.min(...vals)*0.85;
  const X=i=>pl+(W-pl-pr)*i/(serie.length-1),Y=v=>pt+(H-pt-pb)*(1-(v-mn)/(mx-mn));
  const path=k=>{let d='',on=false;serie.forEach((p,i)=>{const v=p[k];if(v){d+=(on?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1);on=true}else on=false});return d};
  const ticks=[0,6,12,18,24].map(h=>{const i=Math.min(serie.length-1,Math.round(h/24*(serie.length-1)));return '<text x="'+X(i)+'" y="'+(H-6)+'" text-anchor="middle" font-size="10" fill="#5d6b78">'+h+'h</text>'}).join('');
  const yl=[Math.round(mn/5000)*5000,Math.round((mn+mx)/2/5000)*5000,Math.floor(mx/5000)*5000].filter(v=>v>mn&&v<mx).map(v=>'<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+Y(v)+'" y2="'+Y(v)+'" stroke="#dde3e8" stroke-width="1"/><text x="'+(pl-4)+'" y="'+(Y(v)+3)+'" text-anchor="end" font-size="10" fill="#5d6b78">'+fmt(v/1000)+' GW</text>').join('');
  const hl=(v,col,t)=>'<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+Y(v)+'" y2="'+Y(v)+'" stroke="'+col+'" stroke-width="1.2" stroke-dasharray="4 3"/><text x="'+(W-pr)+'" y="'+(Y(v)-3)+'" text-anchor="end" font-size="10" fill="'+col+'">'+t+'</text>';
  return '<svg viewBox="0 0 '+W+' '+H+'" width="100%" role="img" aria-label="Demanda de hoy, ayer y prevista, con el récord y la generación firme">'+yl+ticks
    +hl(PICO_RECORD,'#b91c1c','récord '+fmt(PICO_RECORD)+' MW')+hl(rv.firm,'#15803d','generación firme ~'+fmt(rv.firm)+' MW')
    +'<path d="'+path('ayer')+'" fill="none" stroke="#94a3b8" stroke-width="1.5"/><path d="'+path('prev')+'" fill="none" stroke="#2a78c2" stroke-width="1.5" stroke-dasharray="3 3"/><path d="'+path('hoy')+'" fill="none" stroke="#1c2630" stroke-width="2.4"/></svg>';
}
async function abrir(){
  pop.innerHTML='<b>Demanda eléctrica del país</b> <button type="button" id="dcx" style="float:right;border:0;background:none;cursor:pointer;font-size:15px" aria-label="Cerrar">✕</button><div id="dcb">Cargando…</div>';
  pop.style.display='block';document.getElementById('dcx').onclick=()=>pop.style.display='none';
  try{
    const r=await fetch('/api/demanda');const j=await r.json();if(!j.serie)throw 0;SERIE=j.serie;
    const rv=reservaNacional();
    document.getElementById('dcb').innerHTML=svg(j.serie)+'<div style="display:flex;gap:10px;flex-wrap:wrap;margin:4px 0"><span><b style="color:#1c2630">▬</b> hoy</span><span><b style="color:#94a3b8">▬</b> ayer</span><span><b style="color:#2a78c2">┅</b> prevista</span></div><div style="color:var(--mut)">Ahora: <b>'+fmt(j.mw)+' MW</b> · promedio de hoy '+fmt(j.prom_dia)+' MW. Reserva estimada ahora: ~'+fmt(rv.firm-j.mw)+' MW; '+(rv.pico>=0?'en el pico récord, ~'+fmt(rv.pico)+' MW.':'en el pico récord faltarían ~'+fmt(-rv.pico)+' MW.')+' Fuente: CAMMESA, en vivo.</div>';
  }catch(e){document.getElementById('dcb').textContent='No pude cargar la curva de demanda ahora.'}
}
if(chip){chip.style.cursor='pointer';chip.setAttribute('role','button');chip.setAttribute('tabindex','0');chip.title='Ver la demanda del día';
  chip.onclick=()=>pop.style.display==='block'?pop.style.display='none':abrir();
  chip.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();chip.click()}}}
document.addEventListener('keydown',e=>{if(e.key==='Escape')pop.style.display='none'});
// 2) comparar dos puntos
let A=null;
const _ph=panelHTML;
panelHTML=function(c){return _ph(c)+'<div class="acts"><button type="button" id="bcmp">📌 Guardar para comparar</button></div><div id="cmp"></div>'};
function snap(){const e=evalSim(CTX,REQ>0?REQ:0.001);return {n:(CTX.loc&&CTX.loc.km<=15?CTX.loc.n+' · ':'')+CTX.prov,xy:CTX.lat.toFixed(2)+', '+CTX.lon.toFixed(2),mw:REQ,f:e.f,red:e.red,en:e.en}}
function tabla(){
  const el=document.getElementById('cmp');if(!el)return;
  if(!A||!CTX||REQ<=0){el.innerHTML='';return}
  const B=snap();
  const col=(s,t)=>'<td style="vertical-align:top;padding:4px;width:50%"><div style="font-size:11px;color:var(--mut)">'+t+'</div><b style="font-size:12px">'+s.n+'</b><div style="color:'+s.f.col+';font-weight:700;margin:3px 0">'+ICO(s.f.col)+s.f.t+'</div><div style="font-size:11px"><b>Red:</b> '+s.red.tit+'</div><div style="font-size:11px"><b>Energía:</b> '+s.en.tit+'</div></td>';
  el.innerHTML='<div style="border:1px solid var(--line);border-radius:8px;margin-top:8px;padding:4px"><table style="width:100%;border-collapse:collapse"><tr>'+col(A,'Punto A (guardado)')+col(B,'Punto B (este)')+'</tr></table><button type="button" id="cmpx" style="margin:2px 4px;font-size:11px">Quitar comparación</button></div>';
  document.getElementById('cmpx').onclick=()=>{A=null;tabla()};
}
document.addEventListener('click',e=>{
  if(e.target.id==='bcmp'&&CTX){A=snap();tabla();const m=document.getElementById('bcmp');m.textContent='✔ Guardado: tocá otro punto';}
});
const _us=updateSim;
updateSim=function(){_us();tabla()};
const _aq=aqui;
aqui=function(lat,lon){const p=_aq(lat,lon);return p};
// 3) aviso sobre redes chicas
const n=document.getElementById('mtn');
if(n){const lab=n.closest('label');if(lab)lab.title='OpenStreetMap casi no tiene mapeadas las redes chicas de Argentina: la capa muestra lo poco que hay.'}
})();
