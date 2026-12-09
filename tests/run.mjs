// Pruebas de las reglas de Shale.ai: corren el script de public/index.html en Node, sin navegador.
// Uso: npm test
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
const expose='\n;globalThis.__T={S,loadSamples,ensure,stagesSorted,offRows,offQ,offPlan,durm,classify,claimItems,allItems,numbersOut,mgmtRows,companies,dayOf,lostTime,acceptDoubts,norm,PERM,ACT_PERM,dtFind,causeFrom,DT_TREE,RESP_DEF,CAUSAS,RAIZ,RAIZ_GESTION,dayOf,timelineSvg,sampleSur,sampleNorte,newPad,ingest,ticketRows};';
vm.createContext(ctx);const end=body.lastIndexOf('}');vm.runInContext(body.slice(0,end)+expose+body.slice(end),ctx,{filename:'index.html'});
const T=ctx.__T;let ok=0,fail=0;const t=(name,fn)=>{try{fn();ok++;console.log('  ✓',name)}catch(e){fail++;console.log('  ✗',name,'\n    ',e.message)}};
T.loadSamples();const pad=id=>T.S.pads.find(p=>p.id===id);for(const p of T.S.pads){T.acceptDoubts(p);T.ensure(p)}
const N=pad('demo-norte');
console.log('Formato y clasificación');
t('duraciones sin "60 min"',()=>{assert.equal(T.durm(240),'4 h 00 min');assert.equal(T.durm(119.7),'2 h 00 min');assert.equal(T.durm(45.4),'45 min')});
t('maniobras del vecino se reconocen',()=>assert.equal(T.classify('Maniobras_pozo_vecino_N-0.csv',['fecha y hora','pozo','maniobra']),'vecman'));
t('monitoreo del vecino se reconoce',()=>assert.equal(T.classify('Monitoreo_pozo_vecino_N-0.csv',['fecha y hora','pozo vecino','presion (psi)']),'vecino'));
console.log('Pad Norte (ejemplo)');
t('12 etapas revisadas',()=>assert.equal(T.stagesSorted(N).length,12));
const R=T.offRows(N),v=k=>R.find(r=>r.s.key===k)?.v;
t('N-3 etapa 25: investigar',()=>assert.equal(v('N-3|25'),'investigar'));
t('N-2 etapa 21: hay otra explicación (cierre del vecino)',()=>{assert.equal(v('N-2|21'),'dudosa');assert.ok(R.find(r=>r.s.key==='N-2|21').alt.some(a=>a.k==='man'))});
t('N-1 etapa 22: respuesta leve',()=>assert.equal(v('N-1|22'),'leve'));
t('el wireline no alcanza para descartar una respuesta',()=>assert.ok(R.filter(r=>r.v==='investigar').every(r=>r.alt.every(a=>a.k==='wl'))));
t('el dato del vecino alcanza (30 s, sin huecos)',()=>{const q=T.offQ(N);assert.equal(q.step,30);assert.equal(q.gaps.length,0);assert.equal(q.uncovered.length,0)});
t('plan por pozo: N-3 en rojo',()=>assert.equal(T.offPlan(N).find(x=>x.w==='N-3').lvl,'bad'));
t('la alerta de etapa no dice "frac hit"',()=>{for(const s of T.stagesSorted(N))for(const i of s.ex?.items||[])assert.ok(!/frac hit/i.test(i.t))});
console.log('Reclamos y gerencia');
const npt=T.allItems().filter(i=>i.min);
t('cada reclamo de tiempo perdido trae respaldo',()=>{assert.ok(npt.length>0);for(const i of npt){assert.match(i.text,/Respaldo:/);assert.ok(i.ev.includes('registro de bombeo'))}});
t('gerencia: montos y horas no negativos',()=>{for(const r of T.mgmtRows(T.companies())){assert.ok(r.usd>=0);assert.ok(r.nptMin>=0)}});
t('wireline aparece en gerencia aunque no mande bombeo',()=>assert.ok(T.mgmtRows(T.companies()).some(r=>r.c.name==='Wireline')));
t('ticket de pago: a pagar = certificado menos descuentos',()=>{const R=T.ticketRows();assert.ok(R.length>0);for(const r of R){assert.ok(r.pagar>=0);if(r.bruto)assert.equal(r.pagar,Math.max(0,r.bruto-r.dSand-r.dNpt))}assert.ok(R.some(r=>r.dNpt>0))});
console.log('Permisos');
t('company man carga bitácora pero no cambia reclamos',()=>{assert.ok(T.PERM.companyman.includes('bitacora'));assert.ok(!T.PERM.companyman.includes('reclamo'))});
t('gerencia solo mira',()=>assert.equal(T.PERM.gerencia.length,0));
t('cambiar un reclamo exige permiso',()=>assert.equal(T.ACT_PERM.st,'reclamo'));
console.log('Tiempos muertos');
t('8 sistemas en el inventario',()=>assert.equal(T.DT_TREE.length,8));
t('cada causa del catálogo tiene responsable',()=>{for(const c of T.CAUSAS)assert.ok(T.RESP_DEF[c],c)});
t('reconoce la subcausa en el parte',()=>{assert.equal(T.dtFind('Cavitación del blender. Se paró el bombeo').sub,'Cavitación del blender');assert.equal(T.dtFind('Falla de bomba 7 (fluid end)').sys,'Bombas de fractura');assert.equal(T.dtFind('Cambio de empaquetaduras en bomba 3').sub,'Empaquetaduras')});
t('las causas viejas siguen igual',()=>{assert.equal(T.causeFrom('El tapón no asentó'),'Tapón o bola que no asienta');assert.equal(T.causeFrom('Espera por arena: demora del camión'),'Falta de arena')});
t('reconoce causas nuevas',()=>{assert.equal(T.causeFrom('Fuga en el manifold'),'Manifold, líneas o conexiones');assert.equal(T.causeFrom('Apelmazamiento en el DST'),'DST o dosificación de químicos')});
t('separa lo que se baja con gestión',()=>{for(const r of ['Falta de comunicación','Falta de criterio o decisión','Operario sin capacitación'])assert.ok(T.RAIZ_GESTION.includes(r));assert.ok(!T.RAIZ_GESTION.includes('Falla del equipo'))});
console.log('Archivos de días distintos');
{const m=T.newPad('Mezcla','mix');for(const[n,x]of T.sampleNorte())T.ingest(m,n,x);for(const[n,x]of T.sampleSur())T.ingest(m,n,x);T.acceptDoubts(m);T.ensure(m);const d=T.dayOf(m,'all');
t('los días sin operación no son tiempo muerto',()=>{assert.ok(d.idle.length>=1);assert.ok(d.dead.every(g=>g.min<=12*60))});
t('la eficiencia no cuenta los días sin operación',()=>assert.ok(d.eff>40));
if(process.env.MIX_SVG)fs.writeFileSync(process.env.MIX_SVG,T.timelineSvg(m,d));}
console.log('IA');
t('detecta un número que la IA inventó',()=>{const x=T.numbersOut('Subió 1.613 psi y se perdieron 999 min','subió 1.613 psi');assert.ok(x.includes('999'))});
t('no marca números que están en los datos',()=>assert.equal(T.numbersOut('Subió 1.613 psi','subió 1.613 psi').length,0));
console.log(`\n${ok} pruebas bien, ${fail} con error`);process.exit(fail?1:0);
