// Pruebas de los días de trabajo: el pad se segmenta en días de 24 h, cada día se mide por separado y nada se pierde ni se cuenta dos veces.
// Corren el script de public/index.html en Node, igual que tiempos.mjs. Uso: npm test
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
const expose='\n;globalThis.__T={S,loadSamples,ensure,acceptDoubts,newPad,ingest,sampleNorte,sampleSur,dayOf,dayList,dayChoice,dayKey,daySel,padSpanH,lostTime};';
vm.createContext(ctx);const end=body.lastIndexOf('}');vm.runInContext(body.slice(0,end)+expose+body.slice(end),ctx,{filename:'index.html'});
const T=ctx.__T;let ok=0,fail=0;const t=(name,fn)=>{try{fn();ok++;console.log('  ✓',name)}catch(e){fail++;console.log('  ✗',name,'\n    ',e.message)}};
T.loadSamples();const pad=id=>T.S.pads.find(p=>p.id===id);for(const p of T.S.pads){T.acceptDoubts(p);T.ensure(p)}
const N=pad('demo-norte');
const mix=T.newPad('Mezcla','mix');for(const[n,x]of T.sampleNorte())T.ingest(mix,n,x);for(const[n,x]of T.sampleSur())T.ingest(mix,n,x);T.acceptDoubts(mix);T.ensure(mix);
const near=(a,b)=>Math.abs(a-b)<.01,sum=(L,f)=>L.reduce((m,x)=>m+f(x),0);

console.log('Un pad de una jornada');
t('un pad de hasta 30 h se muestra entero, como un solo parte',()=>{assert.equal(T.dayChoice(N),'all');assert.ok(T.padSpanH(N)<=30)});
t('igual se puede partir en días, y no se pierde ni se repite nada',()=>{const L=T.dayList(N),all=T.dayOf(N,'all'),ds=L.map(x=>T.dayOf(N,x.k));assert.ok(L.length>=1);assert.equal(sum(ds,d=>d.n),all.n);assert.ok(near(sum(ds,d=>d.deadMin),all.deadMin));assert.ok(near(sum(ds,d=>d.pumpH),all.pumpH))});
t('cambiar la hora de inicio del día mueve las etapas de día',()=>{const a=T.dayList(N).map(x=>x.n).join();T.S.T.dayStartH=0;const b=T.dayList(N).map(x=>x.n).join();T.S.T.dayStartH=6;assert.notEqual(a,b);assert.equal(T.dayList(N).map(x=>x.n).join(),a)});

console.log('Archivos de días distintos en un mismo pad');
t('el pad mezclado tiene varios días de trabajo',()=>assert.ok(T.dayList(mix).length>=2));
t('por defecto muestra el último día, no la suma de todos',()=>{const L=T.dayList(mix),d=T.dayOf(mix);assert.equal(T.dayChoice(mix),L.at(-1).k);assert.equal(d.dayK,L.at(-1).k);assert.equal(d.n,L.at(-1).n);assert.ok(d.n<T.dayOf(mix,'all').n)});
t('cada día tiene sus propias etapas y ninguna se cuenta dos veces',()=>{const L=T.dayList(mix),ds=L.map(x=>T.dayOf(mix,x.k));assert.equal(sum(ds,d=>d.n),T.dayOf(mix,'all').n);assert.equal(new Set(ds.flatMap(d=>d.st.map(x=>x.s.key))).size,T.dayOf(mix,'all').n)});
t('el tiempo muerto de los días suma el del pad (los días sin operación no cuentan)',()=>{const L=T.dayList(mix),all=T.dayOf(mix,'all');assert.ok(near(sum(L.map(x=>T.dayOf(mix,x.k)),d=>d.deadMin),all.deadMin))});
t('un día no trae huecos de más de 12 h: eso es un día sin operación',()=>{for(const x of T.dayList(mix))assert.ok(T.dayOf(mix,x.k).gaps.every(g=>g.min<=12*60))});
t('elegir «Todo el pad» devuelve la suma, con su aviso',()=>{T.S.dsel={mix:'all'};const d=T.dayOf(mix);assert.equal(d.n,T.dayOf(mix,'all').n);assert.match(T.daySel(mix,d),/junta \d+ días de trabajo.*mirá un día a la vez/);delete T.S.dsel});
t('por defecto avisa que lo organizó por día',()=>assert.match(T.daySel(mix,T.dayOf(mix)),/lo organizamos por día/));
t('el selector aparece solo si el pad tiene más de un día',()=>{for(const p of [N,pad('demo-sur'),mix])assert.equal(T.dayList(p).length<2,T.daySel(p,T.dayOf(p))==='',p.id)});
t('el parte y la charla de cada día no se mezclan en la memoria de la IA',()=>{assert.match(T.dayKey(mix),/\d{4}-\d{2}-\d{2}$/);T.S.dsel={mix:T.dayList(mix)[0].k};const a=T.dayKey(mix);delete T.S.dsel;assert.notEqual(a,T.dayKey(mix));assert.doesNotMatch(T.dayKey(N),/\d{4}-\d{2}-\d{2}$/)});

console.log(`\n${ok} pruebas bien, ${fail} con error`);process.exit(fail?1:0);
