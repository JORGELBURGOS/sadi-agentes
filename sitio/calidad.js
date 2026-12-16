// ---- Calidad de datos: centrales sin conexión, potencia faltante y líneas de 66 kV en el veredicto
(function(){
const MED={T:200,H:75,E:50,S:1,N:850};
// 1) central sin potencia informada
const _pc=popCentral;
popCentral=function(d){let h=_pc(d);if(!d.mw)h+='<br><span style="font-size:12px;color:#b45309">Potencia no informada en OpenStreetMap. Una central de este tipo suele tener ~'+MED[d.t]+' MW (estimado, no se suma a los totales).</span>';return h};
// 2) veredicto: usa línea de 66 kV si está más cerca; avisa si faltan potencias
const _ev=evalSim;
evalSim=function(c,X){
  let c2=c,usa=false;
  if(c.mt&&c.inf){
    const dm=Math.min(c.inf.sub?c.inf.sub.km:1e9,c.inf.lin?c.inf.lin.km:1e9);
    if(c.mt.km<dm&&X<=30){usa=true;c2=Object.assign({},c,{inf:Object.assign({},c.inf,{sub:{s:{tension_kv:66,nombre:'línea de 66 kV'},km:c.mt.km}})})}
  }
  if(c.dist&&X<=5&&c.dist.km<=3&&!(c.loc&&c.loc.km<=10)){c2=Object.assign({},c2,{loc:{n:'La zona',km:c.dist.km}})}
  const r=_ev(c2,X);
  if(usa)r.red.det+=' (Según líneas de 66 kV de OpenStreetMap, que todavía no cubren todo el país.)';
  if(c.sinmw>0)r.en.det+=' Ojo: '+c.sinmw+' centrales a menos de 100 km no informan su potencia; la energía local podría ser mayor.';
  return r;
};
const _aq=aqui;
aqui=function(lat,lon){
  const p=_aq(lat,lon);
  if(CTX&&CTX.lat===lat){
    CTX.sinmw=data.filter(d=>!d.mw&&hav(lat,lon,d.lat,d.lon)<=100).length;CTX.mt=null;CTX.dist=null;updateSim();
    fetch('/api/lineas66?s='+(lat-.7)+'&w='+(lon-.7)+'&n='+(lat+.7)+'&e='+(lon+.7)).then(r=>r.json()).then(arr=>{
      if(!CTX||CTX.lat!==lat||!Array.isArray(arr))return;
      let best=null,any=null;arr.forEach(x=>{const c=x.coords;for(let i=0;i<c.length-1;i++){const k=distSeg(lat,lon,c[i],c[i+1]);if(!any||k<any.km)any={km:k,x};if(x.tension_kv>=60&&(!best||k<best.km))best={km:k,x}}});
      CTX.mt=best;CTX.dist=any;updateSim();
    }).catch(()=>{});
  }
  return p;
};
// 3) centrales sin conexión cargada
const grp=L.layerGroup();let lista=[];
const ref=document.getElementById('chPlants');
const lab=document.createElement('label');lab.className='row';
lab.innerHTML='<input type="checkbox" id="chSC" checked><span class="n">Marcar centrales sin conexión cargada <small id="scn" style="color:var(--mut)"></small></span>';
if(ref)ref.closest('label').insertAdjacentElement('afterend',lab);
document.getElementById('chSC').onchange=function(){this.checked?grp.addTo(map):map.removeLayer(grp)};
const sec=[...document.querySelectorAll('details.sec')].find(d=>/Datos y fuentes/.test(d.textContent));
const box=document.createElement('div');box.className='note';box.style.display='none';if(sec)sec.appendChild(box);
function listar(){
  const sinmw=data.filter(d=>!d.mw).length;
  box.style.display='block';
  box.innerHTML='<b>Calidad de los datos</b><br>'+lista.length+' de '+data.length+' centrales no tienen red de 132 kV o más a menos de 25 km en el mapa (probable dato faltante en OpenStreetMap). Mayores: '+lista.slice(0,10).map(x=>x.d.n+' ('+fmt(x.d.mw)+' MW, a '+Math.round(x.km)+' km)').join('; ')+'.<br>'+sinmw+' centrales ('+Math.round(100*sinmw/data.length)+'%) no informan su potencia: no se suman al total.';
}
function chequear(){
  const arr=data.slice();let i=0;lista=[];grp.clearLayers();
  (function paso(){
    for(let n=0;n<5&&i<arr.length;n++,i++){
      const d=arr[i],f=infra(d.lat,d.lon),dm=Math.min(f.sub?f.sub.km:1e9,f.lin?f.lin.km:1e9);
      if(dm>25){lista.push({d,km:dm});L.circleMarker([d.lat,d.lon],{radius:13,color:'#b91c1c',weight:2,dashArray:'3 3',fill:false,interactive:false}).addTo(grp)}
    }
    if(i<arr.length)return setTimeout(paso,0);
    lista.sort((a,b)=>b.d.mw-a.d.mw);
    document.getElementById('scn').textContent='('+lista.length+')';
    if(document.getElementById('chSC').checked)grp.addTo(map);
    listar();
  })();
}
let t=0;const w=setInterval(()=>{t++;if(data.length&&(SUBS.length||LREAL.length)){clearInterval(w);chequear()}else if(t>120)clearInterval(w)},500);
})();
