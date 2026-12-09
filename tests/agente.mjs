// Pruebas de las herramientas de edición por voz del consultor (public/agente.js): deshacer, novedades, corregir demora, reescribir y leer el parte.
// Corren index.html y agente.js en Node, sin micrófono. Uso: npm test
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
const expose='\n;globalThis.__T={S,loadSamples,ensure,acceptDoubts,dayOf,dayKey,dayFacts,wn,setIA:f=>{sampleFn=f}};';
vm.createContext(ctx);const end=body.lastIndexOf('}');vm.runInContext(body.slice(0,end)+expose+body.slice(end),ctx,{filename:'index.html'});
const T=ctx.__T;let ok=0,fail=0;const t=(name,fn)=>{try{fn();ok++;console.log('  ✓',name)}catch(e){fail++;console.log('  ✗',name,'\n    ',e.message)}};
// agente.js dibuja una nube: cualquier elemento del DOM se reemplaza por un comodín que acepta todo.
const U=new Proxy(function(){},{get:(_,k)=>k===Symbol.toPrimitive?()=>'':k==='length'?0:U,apply:()=>U,construct:()=>U,set:()=>true});
ctx.document.querySelector=()=>U;ctx.document.querySelectorAll=()=>[];ctx.document.createElement=()=>U;ctx.document.body=U;
vm.runInContext(fs.readFileSync(new URL('../public/agente.js',import.meta.url),'utf8'),ctx,{filename:'agente.js'});
const tools=ctx.ECAG.clientTools;
const ta=async(name,fn)=>{try{await fn();ok++;console.log('  ✓',name)}catch(e){fail++;console.log('  ✗',name,'\n    ',e.message)}};
T.loadSamples();for(const p of T.S.pads){T.acceptDoubts(p);T.ensure(p)}
const N=T.S.pads.find(p=>p.id==='demo-norte');T.S.cur=N.id;
const key=()=>T.dayKey(N),facts=()=>T.dayFacts(N,T.dayOf(N));
const parte=()=>({titulo:'Parte de prueba',resumen:'Resumen de prueba.',novedades:['Primera novedad','Segunda novedad'],pendientes:['Pendiente uno'],whatsapp:'Parte de prueba\nPrimera novedad',extra:[],facts:facts(),ev:[]});
const nEv=()=>(N.events||[]).length;

console.log('Deshacer y registrar demora');
t('registrar_demora acepta «Pozo N°1» y también solo el número',()=>{const a=nEv();assert.match(tools.registrar_demora({pozo:'Pozo N°1',etapa:22,causa:'falla de bomba',minutos:10}),/Registrado/);assert.match(tools.registrar_demora({pozo:'Pozo 1',etapa:22,causa:'falla de bomba',minutos:5}),/Registrado/);assert.equal(nEv(),a+2)});
t('deshacer revierte los dos registros, uno por uno',()=>{const a=nEv();tools.deshacer();assert.equal(nEv(),a-1);tools.deshacer();assert.equal(nEv(),a-2)});
t('una etapa que no existe no escribe nada',()=>{const a=nEv();assert.match(tools.registrar_demora({pozo:'N-1',etapa:999,causa:'x',minutos:1}),/No encontré/);assert.equal(nEv(),a)});
t('sin nada para deshacer lo dice',()=>assert.match(tools.deshacer(),/nada para deshacer/));

console.log('Novedades del parte');
t('sin parte escrito, las herramientas lo avisan y no rompen',()=>{for(const [n,a] of [['agregar_novedad',{texto:'x'}],['quitar_novedad',{numero:1}],['leer_parte',{}]])assert.match(tools[n](a),/Todavía no hay un parte/)});
t('agregar_novedad suma la frase a las novedades y al WhatsApp y marca el parte como editado',()=>{T.S.ai[key()]=parte();assert.match(tools.agregar_novedad({texto:'Se coordinó el relevo con la empresa'}),/Agregada/);const r=T.S.ai[key()];assert.equal(r.novedades.at(-1),'Se coordinó el relevo con la empresa');assert.match(r.whatsapp,/• Se coordinó el relevo/);assert.equal(r.editado,true)});
t('rechaza una novedad con números que no están en los datos',()=>{const r=T.S.ai[key()],n=r.novedades.length;assert.match(tools.agregar_novedad({texto:'La presión llegó a 98765 psi'}),/No la agregué/);assert.equal(r.novedades.length,n)});
t('quitar_novedad la saca de la lista y del WhatsApp',()=>{assert.match(tools.quitar_novedad({numero:3}),/Quité/);const r=T.S.ai[key()];assert.equal(r.novedades.length,2);assert.ok(!/relevo/.test(r.whatsapp))});
t('quitar una novedad que no existe no cambia nada',()=>{assert.match(tools.quitar_novedad({numero:9}),/No existe/);assert.equal(T.S.ai[key()].novedades.length,2)});
t('deshacer devuelve la novedad quitada y la agregada',()=>{tools.deshacer();assert.equal(T.S.ai[key()].novedades.length,3);tools.deshacer();assert.equal(T.S.ai[key()].novedades.length,2);assert.ok(!T.S.ai[key()].editado)});
t('leer_parte devuelve el parte completo para leerlo en voz alta',()=>{const s=tools.leer_parte();assert.match(s,/Resumen de prueba/);assert.match(s,/Novedad 2: Segunda novedad/);assert.match(s,/Para hoy 1: Pendiente uno/)});

console.log('Corregir una demora');
t('corregir_demora cambia la causa y los minutos, y descarta el parte viejo',()=>{const g=N.events.find(e=>e.pozo==='N-1'&&e.etapa==='23');assert.ok(g);const k=key();assert.ok(T.S.ai[k]);assert.match(tools.corregir_demora({pozo:'N-1',etapa:23,causa:'falla de bomba',minutos:40}),/Corregida/);assert.equal(g.causa,'Falla de bomba');assert.equal(g.min,'40');assert.equal(T.S.ai[k],undefined)});
t('deshacer restaura la causa, los minutos y el parte',()=>{tools.deshacer();const g=N.events.find(e=>e.pozo==='N-1'&&e.etapa==='23');assert.notEqual(g.min,'40');assert.notEqual(g.causa,'Falla de bomba');assert.ok(T.S.ai[key()])});
t('una etapa sin demora cargada manda a registrar_demora',()=>assert.match(tools.corregir_demora({pozo:'N-2',etapa:19,causa:'x'}),/registrala con registrar_demora/));
t('pedir una corrección sin decir qué cambiar no escribe',()=>assert.match(tools.corregir_demora({pozo:'N-1',etapa:23}),/qué corregir/));

console.log('Reescribir el parte');
await ta('reescribir_parte usa la IA con el pedido, deja el parte nuevo y lo marca como editado',async()=>{let visto='';T.setIA({json:async prompt=>{visto=prompt;return{titulo:'Parte corto',resumen:'Resumen corto.',novedades:['Una'],pendientes:[],whatsapp:'Parte corto',evidencia:[]}}});const r=await tools.reescribir_parte({instruccion:'más corto, para gerencia'});assert.match(r,/Parte corto/);assert.match(visto,/Ajuste pedido por quien lo lee.*más corto, para gerencia/);assert.equal(T.S.ai[key()].titulo,'Parte corto');assert.equal(T.S.ai[key()].editado,true)});
t('deshacer vuelve al parte anterior',()=>{tools.deshacer();assert.equal(T.S.ai[key()].titulo,'Parte de prueba')});
await ta('si la IA falla, el parte queda como estaba',async()=>{T.setIA({json:async()=>{throw Object.assign(new Error('x'),{code:'rate_limited'})}});assert.match(await tools.reescribir_parte({instruccion:'más corto'}),/Quedó como estaba/);assert.equal(T.S.ai[key()].titulo,'Parte de prueba');assert.match(tools.deshacer(),/nada para deshacer/)});
await ta('sin decir qué cambiar no llama a la IA',async()=>{let n=0;T.setIA({json:async()=>{n++;return{}}});assert.match(await tools.reescribir_parte({instruccion:'  '}),/qué cambiar/);assert.equal(n,0)});

console.log(fail?`\n${ok} bien, ${fail} con error`:`\n${ok} pruebas bien, 0 con error`);process.exit(fail?1:0);
