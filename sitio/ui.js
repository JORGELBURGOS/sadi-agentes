// ---- Rediseño: comportamiento de barra, cajones, ficha y monto de MW
(function(){
const $q=id=>document.getElementById(id);
const card=$q('result');
function cerrarTodo(){['layers','datos'].forEach(i=>{$q(i).classList.remove('open')});['bLay','bDat'].forEach(i=>$q(i).setAttribute('aria-expanded','false'));$q('ayuda').classList.remove('open')}
function alternar(btn,id){
  const d=$q(id),abre=!d.classList.contains('open');
  d.classList.remove('open');['bLay','bDat'].forEach(b=>$q(b).setAttribute('aria-expanded','false'));
  if(abre){d.classList.add('open');$q(btn).setAttribute('aria-expanded','true');const f=d.querySelector('summary,input,button');if(f)f.focus({preventScroll:true})}
}
$q('bLay').onclick=()=>alternar('bLay','layers');
$q('bDat').onclick=()=>alternar('bDat','datos');
$q('bHelp').onclick=()=>{$q('ayuda').classList.add('open');$q('ayclose').focus()};
$q('ayclose').onclick=()=>{$q('ayuda').classList.remove('open');$q('bHelp').focus()};
$q('ayuda').addEventListener('click',e=>{if(e.target===$q('ayuda'))$q('ayuda').classList.remove('open')});
document.addEventListener('keydown',e=>{if(e.key==='Escape')cerrarTodo()});
document.querySelectorAll('.dclose').forEach(b=>b.onclick=cerrarTodo);
$q('sheetH').onclick=()=>card.classList.toggle('min');
// zoom abajo a la derecha
map.zoomControl.setPosition('bottomright');
// leyenda cerrada en celular
if(innerWidth<=760){const d=document.querySelector('#legend details');if(d)d.removeAttribute('open')}
// monto de MW arriba, sincronizado con el estado
const top=$q('reqtop'),eq=$q('eqtop');
const casas=()=>{eq.textContent=REQ>0?'≈ '+fmt(REQ*1000)+' casas':''};
top.value=REQ;casas();
top.oninput=()=>setReq(top.value);
document.querySelectorAll('.mw .qb').forEach(b=>b.onclick=()=>setReq(b.dataset.v));
const _sr=setReq;
setReq=function(v){_sr(v);if(Number(top.value)!==REQ)top.value=REQ;casas()};
// al elegir un punto: mostrar ficha, cerrar cajones y llevarla arriba
const _aq=aqui;
aqui=function(lat,lon){
  const p=_aq(lat,lon);
  top.value=REQ;casas();
  card.classList.add('has');card.classList.remove('min');card.scrollTop=0;
  const t=$q('tip');if(t)t.remove();
  if(innerWidth<=760)cerrarTodo();
  return p;
};
// el mapa se redimensiona si cambia la ventana
addEventListener('resize',()=>map.invalidateSize());
setTimeout(()=>map.invalidateSize(),200);
})();
