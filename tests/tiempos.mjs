// Pruebas del inventario de tiempos muertos: lo que la IA puede proponer, lo que llega al parte, a gerencia y al Excel.
// Corren el script de public/index.html en Node, igual que run.mjs. Uso: npm test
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
const expose='\n;globalThis.__T={S,loadSamples,ensure,acceptDoubts,dayOf,lostTime,dayFacts,btEjemplo,dtFind,dtPick,dtSysOf,dtMgmt,dtCatalog,DT_SUB,DT_TREE,DT_TXT,RAIZ,RAIZ_GESTION};';
vm.createContext(ctx);const end=body.lastIndexOf('}');vm.runInContext(body.slice(0,end)+expose+body.slice(end),ctx,{filename:'index.html'});
const T=ctx.__T;let ok=0,fail=0;const t=(name,fn)=>{try{fn();ok++;console.log('  ✓',name)}catch(e){fail++;console.log('  ✗',name,'\n    ',e.message)}};
T.loadSamples();const pad=id=>T.S.pads.find(p=>p.id===id);for(const p of T.S.pads){T.acceptDoubts(p);T.ensure(p)}
const N=pad('demo-norte'),Sur=pad('demo-sur');

console.log('Inventario de tiempos muertos');
t('ninguna subcausa se repite entre sistemas',()=>assert.equal(Object.keys(T.DT_SUB).length,T.DT_TREE.reduce((a,x)=>a+x[2].length,0)));
t('pasar la carga al respaldo no es quedarse sin bombas',()=>{assert.equal(T.dtFind('Falla de bomba 7 (fluid end). Se pasó la carga al respaldo.').sub,'Falla de bomba');assert.equal(T.dtFind('Falla de la bomba 2, no había respaldo').sub,'Sin bombas de reemplazo')});
t('"gel" no se confunde con otra palabra',()=>{assert.equal(T.dtFind('Se cortó el gel en el blender').sub,'Problemas de hidratación');assert.notEqual(T.dtFind('Se congeló la línea de succión')?.sub,'Problemas de hidratación')});
t('el motor del DST se reconoce en cualquier orden',()=>assert.equal(T.dtFind('Se quemó el motor del DST').sub,'Falla de motores o mecanismos'));
t('si hay detalle, el sistema sale del detalle',()=>{assert.equal(T.dtSysOf({sub:'Empaquetaduras',cause:'Otro'}),'Bombas de fractura');assert.equal(T.dtSysOf({cause:'Falta de arena'}),'Logística y abastecimiento');assert.equal(T.dtSysOf({cause:'Sin causa registrada'}),null)});

console.log('Lo que puede proponer la IA');
t('un detalle del inventario define la causa',()=>{const x=T.dtPick('Empaquetaduras','Falta de comunicación','Otro');assert.equal(x.sub,'Empaquetaduras');assert.equal(x.causa,'Falla de bomba');assert.equal(x.raiz,'Falta de comunicación')});
t('acepta el detalle con el sistema adelante o con punto final',()=>{assert.equal(T.dtPick('Bombas de fractura: Cavitación.','','Otro').sub,'Cavitación');assert.equal(T.dtPick('demora de camiones de arena','','Otro').causa,'Falta de arena')});
t('descarta lo que no está en el inventario',()=>{const x=T.dtPick('Se rompió el coso','Mala suerte','Falla de bomba');assert.equal(x.sub,'');assert.equal(x.raiz,'');assert.equal(x.causa,'Falla de bomba')});
t('una causa inventada queda como "Otro"',()=>assert.equal(T.dtPick('','','Marea alta').causa,'Otro'));
t('el pedido a la IA lleva los ocho sistemas',()=>assert.equal(T.DT_TXT.split('\n').length,8));
t('el ejemplo de la bitácora dice por qué tardó de más',()=>assert.match(T.btEjemplo(N),/nadie avisó a tiempo/));

console.log('Por qué duró de más');
t('el parte del Pad Norte sabe cuánto se baja con gestión',()=>assert.match(T.dayFacts(N,T.dayOf(N)),/2 h 18 min dependen de comunicación, criterio o capacitación/));
t('un pad sin bitácora no cambia su parte',()=>assert.doesNotMatch(T.dayFacts(Sur,T.dayOf(Sur)),/se bajan con gestión/));
t('gerencia suma el tiempo perdido de todos los pads',()=>{const h=T.dtMgmt();assert.match(h,/todos los pads · \d+ h \d+ min/);assert.match(h,/2 h 18 min<\/b> se alargaron por comunicación, criterio o capacitación \(falta de comunicación\)/)});
t('el total de gerencia es la suma de los partes',()=>{let m=0;for(const p of T.S.pads){const d=T.dayOf(p);if(d)m+=T.lostTime(p,d).total}const h=T.dtMgmt().match(/todos los pads · ([^<]+)</)[1];assert.ok(m>0);assert.equal(h,m>=60?`${Math.floor(Math.round(m)/60)} h ${String(Math.round(m)%60).padStart(2,'0')} min`:`${Math.round(m)} min`)});
t('el inventario se ve entero en Ajustes',()=>{const h=T.dtCatalog();for(const[sys]of T.DT_TREE)assert.ok(h.includes(sys.split(':')[0]),sys);assert.match(h,/operario sin capacitación/)});

console.log(`\n${ok} pruebas bien, ${fail} con error`);process.exit(fail?1:0);
