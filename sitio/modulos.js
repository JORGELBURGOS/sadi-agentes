// carga de módulos extra, en orden
['/calidad.js','/ui.js','/extra2.js','/ficha.js','/red.js','/inicio.js'].forEach(u=>{const s=document.createElement('script');s.src=u;s.async=false;document.body.appendChild(s)});
