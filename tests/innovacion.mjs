// Pruebas de la charla de 5 minutos, del origen de cada número y del audio de WhatsApp a la bitácora.
// Corren el script de public/index.html en Node, igual que run.mjs. La IA y la red están simuladas. Uso: npm test
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const body=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).sort((a,b)=>b.length-a.length)[0];
const el=()=>({innerHTML:'',style:{},dataset:{},value:'',classList:{add(){},remove(){},toggle(){}},addEventListener(){},setAttribute(){},appendChild(){},click(){},querySelector:()=>null,querySelectorAll:()=>[],clientWidth:600,clientHeight:300});
let net=async()=>({ok:false,json:async()=>({})});
const ctx={console,setTimeout,clearTimeout,setInterval,clearInterval,Date,Math,JSON,Intl,Promise,URL,Blob:class{},TextEncoder,TextDecoder,structuredClone,
  location:{hostname:'test',origin:'http://test',protocol:'http:',hash:'',pathname:'/',search:''},navigator:{onLine:true,clipboard:{writeText(){}}},
  document:{documentElement:{classList:{add(){},toggle(){},remove(){}}},getElementById:()=>el(),querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>el(),addEventListener(){},head:{appendChild(){}},body:{appendChild(){},classList:{toggle(){},add(){},remove(){}}}},
  localStorage:{_:{},getItem(k){return this._[k]??null},setItem(k,v){this._[k]=String(v)},removeItem(k){delete this._[k]},key(){return null},length:0},
  indexedDB:{open(){throw new Error('sin idb')}},ResizeObserver:class{observe(){}disconnect(){}},matchMedia:()=>({matches:false,addEventListener(){}}),fetch:(...a)=>net(...a),
  addEventListener(){},removeEventListener(){},history:{replaceState(){}},scrollTo(){},requestAnimationFrame:f=>setTimeout(f,0)};
ctx.window=ctx;ctx.globalThis=ctx;ctx.self=ctx;
const expose='\n;globalThis.__T={S,loadSamples,acceptDoubts,ensure,dayOf,lostTime,durm,dayFacts,dayKey,aiDay,dayAiCard,charlaFacts,charlaKey,aiCharla,charlaCard,vozRow,numKeys,numFind,numWrap,numBox,numbersOut,aiBitacora,btAudio,btAudioEj,btIASave,btIA,BT_AUDIO_TXT,BT_AUDIO_PAD,setAI:f=>{sampleFn=f},setOido:v=>{oidoLive=v},setVoz:v=>{vozLive=v}};';
vm.createContext(ctx);const end=body.lastIndexOf('}');vm.runInContext(body.slice(0,end)+expose+body.slice(end),ctx,{filename:'index.html'});
const T=ctx.__T;let ok=0,fail=0;const t=async(name,fn)=>{try{await fn();ok++;console.log('  ✓',name)}catch(e){fail++;console.log('  ✗',name,'\n    ',e.message)}};
await new Promise(r=>setTimeout(r,50));
T.loadSamples();const pad=id=>{const p=T.S.pads.find(x=>x.id===id);T.acceptDoubts(p);T.ensure(p);return p};
const norte=pad('demo-norte'),sur=pad('demo-sur'),dN=T.dayOf(norte),dS=T.dayOf(sur);
let asked=[],answer=()=>({});T.setAI({json:async p=>{asked.push(p);return answer(p)}});

console.log('Charla de 5 minutos');
await t('los datos de la charla traen cada demora con su duración, qué falló y por qué duró de más',()=>{const F=T.charlaFacts(norte,dN),lt=T.lostTime(norte,dN);
  assert.equal(lt.items.length,2);for(const x of lt.items){assert.ok(F.includes(T.durm(x.min)),'falta '+T.durm(x.min));assert.ok(F.includes(x.where))}
  assert.ok(F.indexOf('Pozo N°1, etapa 23')<F.indexOf('Pozo N°3, etapa 26'),'la demora más larga va primero');
  assert.match(F,/Por qué duró de más: Falta de comunicación/);assert.match(F,/dependen de comunicación, criterio o capacitación/);assert.doesNotMatch(F,/\(ejemplo\)/)});
await t('si una demora no tiene el porqué registrado, los datos lo dicen',()=>{const F=T.charlaFacts(sur,dS);assert.match(F,/Por qué duró de más: sin registrar/);assert.match(F,/Demoras sin registrar por qué duraron de más: 1 de 1/)});
await t('la tarjeta aparece solo si hay demoras y ofrece armar la charla',()=>{const h=T.charlaCard(norte,dN);assert.match(h,/Charla de 5 minutos/);assert.match(h,/data-act="ai-charla"/);assert.match(h,/las 2 demoras/);
  assert.equal(T.charlaCard(norte,{...dN,dead:[],st:[]}),'')});
await t('la charla se arma con los datos de las demoras, y sus números verificados se pueden tocar',async()=>{asked=[];
  answer=()=>({titulo:'Avisar a tiempo',que_paso:['Antes de N-1, etapa 23, perdimos 2 h 18 min porque el tapón no asentó.'],que_cambia:['Antes de cada bajada, wireline avisa si tiene lista la segunda herramienta.'],pregunta:'¿Qué nos hubiera ayudado?',texto:'Ayer perdimos 2 h 18 min antes de la etapa 23. Hoy avisamos antes de cada bajada.'});
  await T.aiCharla(norte);assert.equal(asked.length,1);assert.ok(asked[0].includes(T.charlaFacts(norte,dN)),'el pedido lleva los datos de las demoras');assert.match(asked[0],/No busques culpables/);
  const r=T.S.ai[T.charlaKey(norte)],h=T.charlaCard(norte,dN);assert.deepEqual([...r.extra],[]);
  assert.match(h,/id="charlatxt"/);assert.match(h,/data-act="num-src" data-ctx="charla" data-n="2 h 18 min"/);assert.match(h,/✓ Verificado/);assert.match(h,/Es un borrador/)});
await t('un número que no está en las demoras queda marcado y avisa',async()=>{
  answer=()=>({titulo:'Charla',que_paso:['Perdimos 97 minutos por el tapón.'],que_cambia:[],pregunta:'',texto:'Perdimos 97 minutos.'});
  await T.aiCharla(norte);const r=T.S.ai[T.charlaKey(norte)],h=T.charlaCard(norte,dN);assert.deepEqual([...r.extra],['97']);
  assert.match(h,/class="numout"[^>]*>97</);assert.match(h,/Atención: menciona 97/);assert.doesNotMatch(h,/data-n="97"/)});
await t('la charla tiene su propio audio, aparte del audio del parte',()=>{T.setVoz(true);const h=T.charlaCard(norte,dN);assert.match(h,/data-act="voz" data-src="charlatxt">Audio de la charla/);
  assert.match(T.vozRow(norte,''),/data-act="voz" data-src="aiwa">Audio del parte/);
  T.S.voz={key:T.charlaKey(norte),src:'charlatxt',url:'blob:x',name:'charla.mp3'};assert.match(T.vozRow(norte,'','charlatxt'),/Escuchar la charla/);assert.doesNotMatch(T.vozRow(norte,''),/voz-play/);T.S.voz=null;T.setVoz(false)});
await t('sin respuesta de la IA, la tarjeta lo dice y deja probar de nuevo',async()=>{answer=()=>{throw{code:'offline'}};await T.aiCharla(sur);const h=T.charlaCard(sur,dS);assert.match(h,/no hay una respuesta guardada/);assert.match(h,/Probar de nuevo/)});

console.log('¿De dónde sale este número?');
const F="Etapas bombeadas: 12. Tiempo muerto total: 2 h 39 min.\n- N-2, etapa 20 [clave N-2|20] 14:30: arena 128 t de 240 t (53%), presión máxima 10.460 psi.\n- O'Higgins & Cía: 39 t <b>.\nArena colocada: 2.890 t (96%).";
await t('se controlan los mismos números que controla la verificación',()=>{assert.deepEqual([...T.numKeys('14:30')],['14','30']);assert.deepEqual([...T.numKeys('10.460')],['10460']);assert.deepEqual([...T.numKeys('2 h 39 min')],['39']);assert.deepEqual([...T.numKeys('7')],[])});
await t('encuentra el renglón de los datos del que sale cada número',()=>{assert.equal(T.numFind('10.460',F).length,1);assert.match(T.numFind('2 h 39 min',F)[0],/Tiempo muerto total/);
  assert.match(T.numFind('10460',F)[0],/etapa 20/,'aunque la IA lo escriba sin el punto de miles');assert.equal(T.numFind('777',F).length,0);assert.equal(T.numFind('46',F).length,0,'no confunde una parte de otro número')});
await t('en el texto, los números con origen son botones, los de una cifra no y los inventados quedan marcados',()=>{const h=T.numWrap('Etapa 20: 128 t, 3 veces, 777 psi y 2 h 39 min <ojo>',F,'dia',['777']);
  assert.match(h,/data-n="20"/);assert.match(h,/data-n="128"/);assert.match(h,/data-n="2 h 39 min"/);assert.doesNotMatch(h,/data-n="3"/);assert.match(h,/class="numout"[^>]*>777</);assert.match(h,/&lt;ojo&gt;/)});
await t('la caja muestra el renglón con el número resaltado y lleva a la etapa',()=>{const h=T.numBox(norte,'dia','128',F,'N-2, etapa 20');assert.match(h,/¿De dónde sale 128\?/);assert.match(h,/<mark>128<\/mark>/);
  assert.match(h,/data-act="open" data-key="N-2\|20"/);assert.doesNotMatch(h,/\[clave/);assert.match(h,/La IA solo los puso en palabras/)});
await t('el resaltado no rompe el texto con comillas o símbolos',()=>{const h=T.numBox(norte,'dia','39',F);assert.match(h,/O&#39;Higgins &amp; Cía: <mark>39<\/mark> t &lt;b&gt;/);assert.doesNotMatch(h,/&#<mark>/)});
await t('si el número está en varios renglones, va primero el de la etapa de la frase que se tocó',()=>{const G='- N-1, etapa 21 [clave N-1|21]: arena 250 t.\n- N-1, etapa 22 [clave N-1|22]: arena 250 t.';
  const h=T.numBox(norte,'dia','250',G,'En N-1, etapa 22 se colocaron 250 t');assert.ok(h.indexOf('etapa 22')<h.indexOf('etapa 21'))});
await t('en el parte del día los números del texto se pueden tocar y el mensaje para mandar queda como texto',async()=>{const d=dN,lt=T.lostTime(norte,d);
  answer=()=>({titulo:'Parte del Pad Norte',resumen:`Se perdieron ${T.durm(lt.total)} en ${lt.items.length} demoras.`,novedades:[`Antes de N-1, etapa 23: ${T.durm(lt.items[0].min)}.`],pendientes:['Revisar con wireline.'],whatsapp:`Parte: ${T.durm(lt.total)} de tiempo muerto.`,evidencia:[]});
  await T.aiDay(norte);const r=T.S.ai[T.dayKey(norte)],h=T.dayAiCard(norte,d);assert.deepEqual([...r.extra],[]);assert.equal(r.facts,T.dayFacts(norte,d));
  assert.ok(h.includes(`data-ctx="dia" data-n="${T.durm(lt.total)}"`));assert.match(h,/Tocá un número subrayado/);
  const ta=h.match(/<textarea id="aiwa"[^>]*>([\s\S]*?)<\/textarea>/)[1];assert.doesNotMatch(ta,/numsrc/)});

console.log('Audio de WhatsApp a la bitácora');
const filas=()=>[{pozo:'S-1',etapa:'34',hora:'10:32',minutos:'81',causa:'Falta de arena',detalle:'Demora de camiones de arena',por_que:'Falta de comunicación',nota:'El camión venía demorado y nadie avisó.'}];
await t('la nota de voz de ejemplo trae su texto guardado',()=>{assert.equal(T.BT_AUDIO_PAD,'demo-sur');assert.ok(T.BT_AUDIO_TXT.length>80);assert.doesNotMatch(T.BT_AUDIO_TXT,/@@/);assert.match(T.BT_AUDIO_TXT,/S[- ]?1/i);assert.match(T.BT_AUDIO_TXT,/34/)});
await t('sin red, el audio de ejemplo usa el texto guardado y la IA lo ordena como filas',async()=>{asked=[];answer=filas;T.setOido(true);net=async()=>{throw new Error('sin red')};
  await T.btAudioEj(sur);const X=T.S.btIA;assert.equal(asked.length,1);assert.ok(asked[0].endsWith(T.BT_AUDIO_TXT));assert.equal(X.txt,T.BT_AUDIO_TXT);assert.equal(X.audio.saved,true);
  assert.equal(X.items.length,1);assert.equal(X.items[0].pozo,'S-1');assert.equal(X.items[0].raiz,'Falta de comunicación');
  const h=T.btIA(sur);assert.match(h,/Nota de voz de ejemplo/);assert.match(h,/Transcripción guardada/);assert.doesNotMatch(h,/pasado a texto por ElevenLabs/);assert.match(h,/bt-ia-ok/)});
await t('un audio subido se pasa a texto y ese texto es el que ordena la IA',async()=>{asked=[];answer=filas;let sent=null;
  net=async(u,o)=>{if(String(u)==='/api/escucha'){sent=o;return{ok:true,status:200,json:async()=>({text:' A las 10:32 se paró el set en el S-1 etapa 34, 81 minutos sin arena. '})}}return{ok:false,json:async()=>({})}};
  const f={name:'PTT-20261208-WA0003.opus',type:'',size:90000};await T.btAudio(sur,f);const X=T.S.btIA;
  assert.equal(sent.method,'POST');assert.equal(sent.headers['Content-Type'],'audio/ogg');assert.equal(sent.body,f);
  assert.equal(X.txt,'A las 10:32 se paró el set en el S-1 etapa 34, 81 minutos sin arena.');assert.ok(!X.audio.saved);assert.equal(X.audio.name,f.name);assert.equal(X.items.length,1);assert.equal(asked.length,1);assert.match(T.btIA(sur),/pasado a texto por ElevenLabs/)});
await t('si no se puede pasar a texto, lo dice y no le pide nada a la IA',async()=>{asked=[];net=async()=>({ok:false,status:502,json:async()=>({error:'x',code:'permiso'})});
  await T.btAudio(sur,{name:'nota.m4a',type:'audio/mp4',size:5000});assert.equal(asked.length,0);assert.match(T.S.btIA.err,/todavía no está habilitado/);const h=T.btIA(sur);assert.match(h,/role="alert"/);assert.doesNotMatch(h,/data-act="bt-audio"/,'no vuelve a ofrecer subir un audio');T.setOido(true)});
await t('un audio de más de 4 MB se rechaza sin mandarlo',async()=>{let n=0;net=async()=>{n++;return{ok:false,json:async()=>({})}};await T.btAudio(sur,{name:'largo.mp3',type:'audio/mpeg',size:5e6});assert.equal(n,0);assert.match(T.S.btIA.err,/más de 4 MB/)});
await t('al guardar, la demora del audio entra a la bitácora y completa el porqué de la demora',async()=>{answer=filas;net=async()=>{throw new Error('sin red')};const n0=(sur.events||[]).length;
  await T.btAudioEj(sur);T.btIASave(sur);assert.equal(T.S.btIA,null);assert.equal(sur.events.length,n0+1);
  const it=T.lostTime(sur,T.dayOf(sur)).items[0];assert.equal(it.raiz,'Falta de comunicación');assert.equal(it.src,'bitácora');
  assert.match(T.charlaFacts(sur,T.dayOf(sur)),/Por qué duró de más: Falta de comunicación/);sur.events=sur.events.slice(0,n0)});
await t('sin la transcripción activada no se ofrece subir audios, pero el ejemplo sigue',()=>{T.setOido(false);T.S.btIA=null;const h=T.btIA(sur);assert.doesNotMatch(h,/data-act="bt-audio"/);assert.match(h,/data-act="bt-audio-ej"/);
  assert.doesNotMatch(T.btIA(norte),/bt-audio-ej/);T.setOido(true);assert.match(T.btIA(norte),/data-act="bt-audio"/)});

console.log(`\n${ok} pruebas bien, ${fail} con error`);process.exit(fail?1:0);
