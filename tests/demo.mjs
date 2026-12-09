// Pruebas de lo que se agregó para la demo: nombre de pozo en pantalla, demoras sin causa simuladas y referencia de la empresa.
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
const expose='\n;globalThis.__T={S,loadSamples,ensure,acceptDoubts,dayOf,lostTime,wn,label,refOf,refCmp};';
vm.createContext(ctx);const end=body.lastIndexOf('}');vm.runInContext(body.slice(0,end)+expose+body.slice(end),ctx,{filename:'index.html'});
const T=ctx.__T;let ok=0,fail=0;const t=(name,fn)=>{try{fn();ok++;console.log('  ✓',name)}catch(e){fail++;console.log('  ✗',name,'\n    ',e.message)}};
T.loadSamples();const pad=id=>T.S.pads.find(p=>p.id===id);for(const p of T.S.pads){T.acceptDoubts(p);T.ensure(p)}
const N=pad('demo-norte'),Sur=pad('demo-sur'),SIN='Sin causa registrada';

console.log('Nombre del pozo en pantalla');
t('N-1 se ve como «Pozo N°1» y S-12 como «Pozo N°12»',()=>{assert.equal(T.wn('N-1'),'Pozo N°1');assert.equal(T.wn('S-12'),'Pozo N°12')});
t('un nombre sin número se conserva con «Pozo» adelante, sin repetirlo',()=>{assert.equal(T.wn('Alfa'),'Pozo Alfa');assert.equal(T.wn('Pozo N°3'),'Pozo N°3')});
t('la etapa de un pad con varios pozos se nombra con el pozo en pantalla',()=>assert.match(T.label(N,N.res['N-2|20']),/^Pozo N°2, etapa 20$/));
t('los archivos conservan el nombre original',()=>assert.equal(N.res['N-2|20'].well,'N-2'));

console.log('Demoras sin causa simuladas');
const dN=T.dayOf(N),dS=T.dayOf(Sur),base=T.lostTime(N,dN);
t('sin simular, las demoras del ejemplo tienen causa',()=>assert.ok(base.items.every(x=>x.cause!==SIN)));
t('al simular, las mismas demoras pasan a «sin causa» y el tiempo no cambia',()=>{N.simSin=true;const x=T.lostTime(N,dN);assert.equal(x.items.length,base.items.length);assert.ok(x.items.every(i=>i.cause===SIN&&!i.src));assert.equal(Math.round(x.total),Math.round(base.total))});
t('lo mismo en el Pad Sur, cuya causa sale del parte',()=>{Sur.simSin=true;const x=T.lostTime(Sur,dS);assert.ok(x.items.length>0&&x.items.every(i=>i.cause===SIN));Sur.simSin=false;assert.ok(T.lostTime(Sur,dS).items.every(i=>i.cause!==SIN))});
t('una causa cargada en la bitácora cierra la demora simulada',()=>{const g=T.lostTime(N,dN).items[0];N.events=[...N.events,{id:'e-nueva',pozo:g.pozo,etapa:String(g.etapa),causa:'Falla de bomba',min:'10',nota:'prueba'}];const x=T.lostTime(N,dN).items.find(i=>i.key===g.key);assert.equal(x.cause,'Falla de bomba');assert.equal(x.src,'bitácora')});
t('restaurar devuelve las causas del ejemplo',()=>{N.events=N.events.filter(e=>e.id!=='e-nueva');N.simSin=false;assert.equal(Math.round(T.lostTime(N,dN).items.filter(i=>i.cause===SIN).length),0)});
t('en un pad que no es de ejemplo la simulación no hace nada',()=>{const q={...N,demo:false,simSin:true};assert.ok(T.lostTime(q,dN).items.every(i=>i.cause!==SIN))});

console.log('Referencia de la empresa');
t('los pads de ejemplo traen una referencia demo por empresa',()=>{for(const pv of ['Servicios Beta','Servicios Gamma']){const R=T.refOf(N,pv)||T.refOf(Sur,pv);assert.ok(R?.demo&&R.name==='Referencia demo',pv)}});
t('la referencia lleva las cinco medidas',()=>{const R=T.refOf(N,'Servicios Beta');assert.deepEqual(Object.keys(R.v).sort(),['dur','pmax','q','sand','vol'])});
t('la etapa con arenamiento se aparta de la referencia en la arena',()=>{const c=T.refCmp(N,N.res['N-2|20']);assert.ok(c.off.some(x=>x.k==='sand'));assert.ok(c.off.find(x=>x.k==='sand').pct<-5)});
t('una etapa normal queda dentro de la referencia',()=>{const c=T.refCmp(N,N.res['N-1|21']);assert.equal(c.off.length,0)});
t('un pad que no es de ejemplo y sin referencia propia no se compara',()=>assert.equal(T.refCmp({...N,demo:false},N.res['N-1|21']),null));
t('la referencia que sube una empresa gana sobre la demo',()=>{T.S.refs={'Servicios Beta':{name:'Referencia de Beta',v:{dur:90,q:100,pmax:9000,sand:250,vol:1400}}};const c=T.refCmp({...N,demo:false},N.res['N-1|21']);assert.equal(c.R.name,'Referencia de Beta');delete T.S.refs});

console.log(`\n${ok} pruebas bien, ${fail} con error`);process.exit(fail?1:0);
