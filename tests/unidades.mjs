// Pruebas del control de medidas: todo en las mismas unidades y valores con sentido físico. Uso: npm test
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const body=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).sort((a,b)=>b.length-a.length)[0];
const el=()=>({innerHTML:'',style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},addEventListener(){},setAttribute(){},appendChild(){},querySelector:()=>null,querySelectorAll:()=>[],clientWidth:600,clientHeight:300});
const ctx={console,setTimeout,clearTimeout,setInterval,clearInterval,Date,Math,JSON,Intl,Promise,URL,Blob:class{},TextEncoder,TextDecoder,structuredClone,
  location:{hostname:'test',origin:'http://test',protocol:'http:',hash:'',pathname:'/',search:''},navigator:{onLine:true,clipboard:{writeText(){}}},
  document:{documentElement:{classList:{add(){},toggle(){},remove(){}}},getElementById:()=>el(),querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>el(),addEventListener(){},head:{appendChild(){}},body:{appendChild(){},classList:{toggle(){},add(){},remove(){}}}},
  localStorage:{_:{},getItem(k){return this._[k]??null},setItem(k,v){this._[k]=String(v)},removeItem(k){delete this._[k]},key(){return null},length:0},
  indexedDB:{open(){throw new Error('sin idb')}},ResizeObserver:class{observe(){}disconnect(){}},matchMedia:()=>({matches:false,addEventListener(){}}),fetch:async()=>({ok:false,json:async()=>({})}),
  addEventListener(){},removeEventListener(){},history:{replaceState(){}},scrollTo(){},requestAnimationFrame:f=>setTimeout(f,0)};
ctx.window=ctx;ctx.globalThis=ctx;ctx.self=ctx;
const expose='\n;globalThis.__T={S,loadSamples,ensure,acceptDoubts,newPad,ingest,sampleNorte,sampleSur,unitReport,unitCard,STD,RANGO,CONV};';
vm.createContext(ctx);const end=body.lastIndexOf('}');vm.runInContext(body.slice(0,end)+expose+body.slice(end),ctx,{filename:'index.html'});
const T=ctx.__T;let ok=0,fail=0;const t=(name,fn)=>{try{fn();ok++;console.log('  ✓',name)}catch(e){fail++;console.log('  ✗',name,'\n    ',e.message)}};
T.loadSamples();for(const p of T.S.pads){T.acceptDoubts(p);T.ensure(p)}
const N=T.S.pads.find(p=>p.id==='demo-norte');
const med=R=>R.filter(r=>r.field!=='time');

console.log('Medidas de los archivos de ejemplo');
t('cada columna de medida figura con su unidad estándar',()=>{const R=med(T.unitReport(N));assert.ok(R.length>=3);for(const r of R)assert.equal(r.std,T.STD[r.field])});
t('hay una fila de la hora por archivo, leída sin error',()=>{const R=T.unitReport(N).filter(r=>r.field==='time');assert.equal(R.length,N.files.length);assert.ok(R.every(r=>r.state==='ok'&&r.to))});
t('los datos de ejemplo no dan errores graves de medida',()=>assert.ok(T.unitReport(N).every(r=>r.state!=='bad')));
t('la tarjeta se arma y dice qué unidades usa',()=>{const h=T.unitCard(N);assert.match(h,/Medidas y formatos/);assert.match(h,/psi/);assert.match(h,/bbl\/min/)});

console.log('Unidad mal declarada');
const mk=()=>{const q=T.newPad('Prueba','u');for(const[n,x]of T.sampleNorte())T.ingest(q,n,x);T.acceptDoubts(q);T.ensure(q);return q};
t('si el caudal figura en m³/min pero son bbl/min, lo marca grave y sugiere la unidad correcta',()=>{const q=mk(),f=q.files[0],k=f.map.findIndex(m=>m.field==='q');const antes=f.map[k].unit;f.map[k].unit=antes==='bbl/min'?'m³/min':'bbl/min';const r=T.unitReport(q).find(x=>x.file===f.name&&x.field==='q');assert.equal(r.state,'bad');assert.match(r.msg,/fuera de lo posible/);assert.match(r.msg,new RegExp('¿Será '+antes.replace(/[/³]/g,'.')))});
t('una presión que viene en kPa se convierte a psi y queda sin error',()=>{const q=mk(),f=q.files[0],k=f.map.findIndex(m=>m.field==='p');assert.ok(k>=0);for(const r of f.rows){const v=parseFloat(String(r[k]).replace(',','.'));if(isFinite(v))r[k]=String(v*6.894757)}f.map[k].unit='kPa';const r=T.unitReport(q).find(x=>x.file===f.name&&x.field==='p');assert.equal(r.fac,T.CONV.kPa);assert.equal(r.state,'ok');assert.match(r.msg,/Se convierte a psi/)});
t('un valor suelto fuera de rango solo avisa, no es grave',()=>{const q=mk(),f=q.files[0],k=f.map.findIndex(m=>m.field==='p');assert.ok(k>=0);f.rows[0][k]='999999';const r=T.unitReport(q).find(x=>x.file===f.name&&x.field==='p');assert.equal(r.state,'warn');assert.match(r.msg,/fuera de rango/)});
t('una fecha ilegible se marca grave',()=>{const q=mk(),f=q.files[0],k=f.map.findIndex(m=>m.field==='time');for(const r of f.rows)r[k]='no es fecha';assert.equal(T.unitReport(q).find(x=>x.file===f.name&&x.field==='time').state,'bad')});

console.log(`\n${ok} pruebas bien, ${fail} con error`);process.exit(fail?1:0);
