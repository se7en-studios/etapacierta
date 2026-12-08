// Pruebas del modo presentación (4 pasos y el cierre con el pedido) y de los audios guardados en memoria.
// Corren el script de public/index.html en Node, igual que run.mjs. Uso: npm test
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const body=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).sort((a,b)=>b.length-a.length)[0];
const el=()=>({innerHTML:'',style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},addEventListener(){},setAttribute(){},appendChild(){},querySelector:()=>null,querySelectorAll:()=>[],clientWidth:600,clientHeight:300});
let net=async()=>({ok:false,json:async()=>({})});
const ctx={console,setTimeout,clearTimeout,setInterval,clearInterval,Date,Math,JSON,Intl,Promise,URL,Blob:class{},TextEncoder,TextDecoder,structuredClone,
  location:{hostname:'test',origin:'http://test',protocol:'http:',hash:'',pathname:'/',search:''},navigator:{onLine:true,clipboard:{writeText(){}}},
  document:{documentElement:{classList:{add(){},toggle(){},remove(){}}},getElementById:()=>el(),querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>el(),addEventListener(){},head:{appendChild(){}},body:{appendChild(){},classList:{toggle(){},add(){},remove(){}}}},
  localStorage:{_:{},getItem(k){return this._[k]??null},setItem(k,v){this._[k]=String(v)},removeItem(k){delete this._[k]},key(){return null},length:0},
  indexedDB:{open(){throw new Error('sin idb')}},ResizeObserver:class{observe(){}disconnect(){}},matchMedia:()=>({matches:false,addEventListener(){}}),fetch:(...a)=>net(...a),
  addEventListener(){},removeEventListener(){},history:{replaceState(){}},scrollTo(){},requestAnimationFrame:f=>setTimeout(f,0)};
ctx.window=ctx;ctx.globalThis=ctx;ctx.self=ctx;
const expose='\n;globalThis.__T={S,app,PRES,presStart,presStep,presBar,presEnd,render,mgmtRows,companies,dtGest,dtAll,durm,nf,vozSaved,vozPreload,vozDirect,vozBlob,vozFile,iaGet,iaFile,iaSaved};';
vm.createContext(ctx);const end=body.lastIndexOf('}');vm.runInContext(body.slice(0,end)+expose+body.slice(end),ctx,{filename:'index.html'});
const T=ctx.__T;let ok=0,fail=0;const t=async(name,fn)=>{try{await fn();ok++;console.log('  ✓',name)}catch(e){fail++;console.log('  ✗',name,'\n    ',e.message)}};
await new Promise(r=>setTimeout(r,50));

console.log('Modo presentación');
await t('son 4 pasos: carpeta, parte del día, pozo vecino y gerencia',()=>{assert.equal(T.PRES.length,4);
  [/carpeta/i,/parte del día/i,/pozo vecino/i,/gerencia/i].forEach((re,i)=>assert.match(T.PRES[i][0],re))});
await t('la barra ofrece Empezar, Siguiente y, en el último paso, Cierre',()=>{T.presStart();assert.match(T.presBar(),/Empezar →/);
  T.S.pres.step=1;assert.match(T.presBar(),/Paso 1 de 4/);assert.match(T.presBar(),/Siguiente →/);
  T.S.pres.step=4;assert.match(T.presBar(),/Cierre →/);
  T.S.pres.step=5;assert.doesNotMatch(T.presBar(),/pres-next/);assert.match(T.presBar(),/Fin de la presentación/);assert.match(T.presBar(),/pres-exit/)});
await t('los pasos llevan a la carpeta, al parte, al pozo vecino del Pad Norte y a gerencia',async()=>{T.presStart();
  await T.presStep(0);assert.ok(T.S.pads.some(p=>p.id==='demo-oeste'),'falta el pad de la carpeta desordenada');
  await T.presStep(1);assert.equal(T.S.screen,'dia');assert.equal(T.S.cur,'demo-oeste');
  await T.presStep(2);assert.equal(T.S.screen,'vecino');assert.equal(T.S.cur,'demo-norte');
  await T.presStep(3);assert.equal(T.S.screen,'emp');assert.equal(T.S.pres.step,4)});
await t('el cierre muestra el pedido y los mismos números que gerencia',async()=>{await T.presStep(4);assert.equal(T.S.pres.step,5);T.render();const h=T.app.innerHTML;
  const R=T.mgmtRows(T.companies()),usd=R.reduce((a,r)=>a+r.usd,0),npt=R.reduce((a,r)=>a+r.nptMin,0),g=T.dtGest(T.dtAll()).reduce((a,x)=>a+x.min,0);
  assert.ok(usd>0&&npt>0&&g>0,'los pads de ejemplo deberían tener plata, tiempo perdido y demoras de gestión');
  assert.match(h,/Un piloto de 30 días en un set de fractura/);assert.ok(h.includes(`USD ${T.nf(usd,0)}`));assert.ok(h.includes(T.durm(npt)));assert.ok(h.includes(T.durm(g)));
  assert.match(h,/se7endevv@gmail\.com/);assert.doesNotMatch(h,/class="side/)});
await t('insistir después del cierre no rompe nada',async()=>{await T.presStep(5);await T.presStep(9);assert.equal(T.S.pres.step,5)});
await t('al salir vuelve la pantalla en la que estaba',()=>{T.S.pres=null;T.render();assert.doesNotMatch(T.app.innerHTML,/presend/);assert.equal(T.S.screen,'emp')});

console.log('Audios guardados en memoria');
let calls=0;const blobOf=k=>({size:k.length,k});
await t('un audio guardado se baja una sola vez y después sale de memoria',async()=>{T.vozFile.add('k1');net=async u=>{calls++;return{ok:true,blob:async()=>blobOf(String(u))}};
  const a=await T.vozSaved('k1');assert.equal(calls,1);assert.match(a.k,/demo-audio\/k1\.mp3$/);
  net=async()=>{throw new Error('sin red')};const b=await T.vozSaved('k1');assert.equal(b,a);assert.equal(calls,1)});
await t('sin red y sin copia en memoria no hay audio, y no rompe',async()=>{T.vozFile.add('k9');assert.equal(await T.vozSaved('k9'),null);T.vozFile.delete('k9')});
await t('la precarga baja todo el índice y aguanta que falle uno',async()=>{T.vozFile.add('k2');T.vozFile.add('k3');
  net=async u=>{if(String(u).includes('k3'))throw new Error('se cortó');return{ok:true,blob:async()=>blobOf(String(u))}};
  await T.vozPreload();assert.ok(T.vozBlob.has('k1')&&T.vozBlob.has('k2'));assert.ok(!T.vozBlob.has('k3'))});
await t('en el escenario o sin conexión el audio sale de memoria; en la mesa se genera en vivo',()=>{T.S.pres=null;ctx.navigator.onLine=true;assert.equal(T.vozDirect('k1'),false);
  T.S.pres={step:2};assert.equal(T.vozDirect('k1'),true);assert.equal(T.vozDirect('k3'),false);
  T.S.pres=null;ctx.navigator.onLine=false;assert.equal(T.vozDirect('k1'),true);ctx.navigator.onLine=true});
await t('la barra avisa cuántos audios están listos antes de empezar',()=>{T.S.pres={step:0};assert.match(T.presBar(),/Audios del parte listos: 2 de 3/);T.S.pres=null});

console.log('Respuestas guardadas');
await t('si la IA no responde, gana el respaldo publicado (el que tiene su audio) sobre la última respuesta de este navegador',()=>{
  T.iaSaved.kx={whatsapp:'del navegador'};assert.equal(T.iaGet('kx').whatsapp,'del navegador');
  T.iaFile.kx={whatsapp:'del respaldo'};const r=T.iaGet('kx');assert.equal(r.whatsapp,'del respaldo');assert.equal(r.__saved,true);
  delete T.iaFile.kx;delete T.iaSaved.kx;assert.equal(T.iaGet('kx'),null)});

console.log(`\n${ok} pruebas bien, ${fail} con error`);process.exit(fail?1:0);
