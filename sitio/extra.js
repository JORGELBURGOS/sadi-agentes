// ---- Mejora 3: buscador, enlace compartible, mi ubicación, exportar ficha
(function(){
const css=document.createElement('style');
css.textContent='.srch{position:relative;display:flex;gap:6px;margin:8px 0}.srch input{flex:1}#bres{position:absolute;top:100%;left:0;right:0;z-index:2000;background:var(--panel);border:1px solid var(--line);border-radius:8px;margin-top:2px;max-height:300px;overflow:auto;display:none;box-shadow:0 6px 18px #0003}#bres div{padding:7px 10px;cursor:pointer;font-size:13px;border-bottom:1px solid var(--line)}#bres div:last-child{border:0}#bres div:hover,#bres div.on{background:var(--bg)}#bres small{color:var(--mut);margin-left:6px}.acts{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.acts button{font-size:12px;padding:5px 9px}';
document.head.appendChild(css);
const $e=id=>document.getElementById(id);
const bq=$e('bq'),bres=$e('bres');
let hits=[],sel=-1;
function provCentro(f){const g=f.geometry,polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;let best=null,n=0;polys.forEach(p=>{if(p[0].length>n){n=p[0].length;best=p[0]}});let a=1e9,b=-1e9,c=1e9,d=-1e9;best.forEach(([x,y])=>{a=Math.min(a,y);b=Math.max(b,y);c=Math.min(c,x);d=Math.max(d,x)});return [[a,c],[b,d]]}
function buscar(t){
  const q=norm(t).trim();if(q.length<2)return [];
  const out=[];
  GEO.features.forEach(f=>{const n=norm(f.properties.name);if(n.includes(q))out.push({k:'prov',n:f.properties.name,s:'provincia',r:n.startsWith(q)?0:1,f})});
  const ls=[];
  for(const l of LOCS){const n=norm(l.nombre);if(n.startsWith(q))ls.push({k:'loc',n:l.nombre,l,r:2});else if(ls.length<40&&n.includes(q))ls.push({k:'loc',n:l.nombre,l,r:4})}
  ls.sort((a,b)=>a.r-b.r||a.n.length-b.n.length);
  out.push(...ls.slice(0,6));
  (data||[]).forEach(d=>{if(out.length<14&&norm(d.n).includes(q))out.push({k:'cen',n:d.n,d,r:3})});
  out.sort((a,b)=>a.r-b.r);
  return out.slice(0,10).map(h=>{if(h.k==='loc')h.s='localidad'+(provOf(h.l.lat,h.l.lon)?' · '+provOf(h.l.lat,h.l.lon):'');if(h.k==='cen')h.s='central · '+TYPES[h.d.t].n+' · '+fmt(h.d.mw)+' MW';return h});
}
function pintar(){
  if(!hits.length){bres.style.display='none';return}
  bres.innerHTML=hits.map((h,i)=>'<div data-i="'+i+'" class="'+(i===sel?'on':'')+'">'+(h.k==='prov'?'🗺 ':h.k==='cen'?'⚡ ':'📍 ')+h.n+'<small>'+h.s+'</small></div>').join('');
  bres.style.display='block';
}
function ir(h){
  bres.style.display='none';bq.value=h.n;
  if(h.k==='prov'){map.fitBounds(provCentro(h.f));return}
  if(h.k==='cen'){map.setView([h.d.lat,h.d.lon],11);L.popup().setLatLng([h.d.lat,h.d.lon]).setContent(popCentral(h.d)).openOn(map);aqui(h.d.lat,h.d.lon);return}
  map.setView([h.l.lat,h.l.lon],11);aqui(h.l.lat,h.l.lon);
}
bq.addEventListener('input',()=>{hits=buscar(bq.value);sel=-1;pintar()});
bq.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){sel=Math.min(hits.length-1,sel+1);pintar();e.preventDefault()}
  else if(e.key==='ArrowUp'){sel=Math.max(0,sel-1);pintar();e.preventDefault()}
  else if(e.key==='Enter'&&hits.length){ir(hits[sel>=0?sel:0])}
  else if(e.key==='Escape'){bres.style.display='none'}
});
bres.addEventListener('mousedown',e=>{const d=e.target.closest('div[data-i]');if(d){e.preventDefault();ir(hits[+d.dataset.i])}});
document.addEventListener('click',e=>{if(!e.target.closest('.srch'))bres.style.display='none'});
$e('bgeo').onclick=()=>{
  if(!navigator.geolocation){alert('Tu navegador no permite obtener la ubicación.');return}
  navigator.geolocation.getCurrentPosition(p=>{map.setView([p.coords.latitude,p.coords.longitude],11);aqui(p.coords.latitude,p.coords.longitude)},()=>{alert('No pude obtener tu ubicación. Revisá el permiso del navegador.')},{timeout:10000});
};
// ---- enlace compartible
let cur=null;
function setHash(){if(!cur)return;try{history.replaceState(null,'','#p='+cur[0].toFixed(4)+','+cur[1].toFixed(4)+'&mw='+(REQ||0))}catch(e){}}
const _aqui=aqui;
aqui=function(lat,lon){cur=[lat,lon];setHash();return _aqui(lat,lon)};
const _setReq=setReq;
setReq=function(v){_setReq(v);setHash()};
const _panelHTML=panelHTML;
panelHTML=function(c){return _panelHTML(c)+'<div class="acts"><button type="button" id="bshare">🔗 Copiar enlace</button><button type="button" id="bprint">🖨 Exportar ficha</button><span id="bmsg" class="cn"></span></div>'};
document.addEventListener('click',e=>{
  if(e.target.id==='bshare'){
    const u=location.href,m=$e('bmsg');
    (navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(()=>{if(m)m.textContent='Enlace copiado'}).catch(()=>{prompt('Copiá este enlace:',u)});
  }
  if(e.target.id==='bprint'&&CTX){
    const w=window.open('','_blank');if(!w){alert('El navegador bloqueó la ventana. Permitila e intentá de nuevo.');return}
    const body=$e('here').innerHTML.replace(/<details/g,'<details open').replace(/<div class="acts">.*?<\/div>/,'');
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Ficha '+CTX.prov+'</title><style>body{font:13px/1.45 system-ui,sans-serif;max-width:720px;margin:20px auto;color:#1c2630;padding:0 12px}table{width:100%;border-collapse:collapse}td{padding:2px 0}td:last-child{text-align:right}.pt{font-size:20px;font-weight:700}.pt span{font-size:12px;font-weight:400;color:#5d6b78}.fin{border:2px solid;border-radius:8px;padding:8px 12px;margin:10px 0}.ft{font-size:18px;font-weight:700}.cd{border:1px solid #ccd;border-radius:8px;padding:8px 12px;margin:8px 0}.ch{color:#5d6b78;font-size:12px}.cv{font-weight:700;font-size:15px}.cn,.fine,.sub{font-size:12px;color:#5d6b78}.req,.acts,.qb,summary{display:none}.rq input{border:0;font:inherit;font-weight:700}.br{display:grid;grid-template-columns:60px 1fr 80px;gap:6px}.bt{background:#e3e8ec;height:10px}.bt i{display:block;height:100%}.nb{display:inline-block;width:18px;height:18px;border-radius:50%;color:#fff;text-align:center;font-size:11px;margin-right:4px}</style></head><body><h2>Ficha de conexión eléctrica</h2><div class="cn">SADI Generación · '+new Date().toLocaleString('es-AR')+' · Orientación previa, no es un estudio de factibilidad.</div>'+body+'<p class="cn">Quiero conectar: <b>'+REQ+' MW</b> · Punto: '+CTX.lat.toFixed(4)+', '+CTX.lon.toFixed(4)+'<br>'+location.href+'</p><script>setTimeout(()=>print(),400)<\/script></body></html>');
    w.document.close();
  }
});
// ---- restaurar desde el enlace
const m=/#p=(-?[\d.]+),(-?[\d.]+)(?:&mw=([\d.]+))?/.exec(location.hash);
if(m){
  const lat=+m[1],lon=+m[2],mw=m[3]!=null?+m[3]:null;let n=0;
  const t=setInterval(()=>{
    n++;
    if((data.length&&GEO.features.length&&LOCS.length)||n>80){
      clearInterval(t);if(mw!=null)REQ=mw;
      map.setView([lat,lon],10);aqui(lat,lon);
    }
  },300);
}
})();
