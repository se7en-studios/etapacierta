# Plan: asistente de voz con ElevenLabs

Una burbuja animada, como la de ChatGPT, que vive en una esquina de Shale.ai. La tocás, le hablás y te contesta con voz: "Buen día, Martina. Ayer cerraste el Pad Norte 14 con dos horas perdidas por el tapón; ¿querés el parte de hoy?". Sabe quién sos porque entraste con tu cuenta, aprende cómo usás la app y además **hace cosas**: abre un pad, arma el parte, registra una demora y exporta el Excel.

## 1. Qué se apoya en lo que ya existe

| Pieza | Hoy | Qué se agrega |
| --- | --- | --- |
| Cuenta | Ingreso con Google (Firebase Auth), `users/{uid}` en Firestore | Perfil del asistente: nombre preferido, rol y consentimiento de memoria |
| Voz | `/api/voz` (TTS) y `/api/escucha` (STT) con `ELEVENLABS_API_KEY` | Un **Agente de ElevenLabs** (Agents Platform) que hace las dos cosas en tiempo real, con turnos e interrupciones |
| IA | `/api/ia` con Claude; las reglas calculan y la IA explica | El agente usa Claude como LLM y le pide los números a la app mediante herramientas, así no inventa ninguno |
| Navegación | `go(pantalla)` y los botones `data-act` | Las mismas acciones quedan disponibles como herramientas del agente |
| Permisos | `ACT_PERM` y roles por equipo | El agente pasa por el mismo control: si tu rol no permite algo, te lo dice |

## 2. Arquitectura

```
Navegador (index.html)                          Servidor (Next.js en Vercel)            ElevenLabs
┌──────────────────────────┐  1. ID token de    ┌──────────────────────────┐ 2. signed   ┌──────────────┐
│ Burbuja + @elevenlabs/    │──── Firebase ─────▶│ /api/agente               │──── URL ───▶│ Agente        │
│ client (WebRTC)           │◀─ URL firmada + ───│  verifica el token        │             │  (Claude +    │
│  · clientTools: ir_a,     │   variables        │  lee perfil y memoria     │             │   voz elegida)│
│    abrir_pad, registrar…  │                    └──────────────────────────┘             └──────┬───────┘
│  · registro de actividad  │══ 3. audio en tiempo real ══════════════════════════════════════════╡
└─────────────┬────────────┘                     ┌──────────────────────────┐ 4. webhook        │
              │ actividad (resumida)             │ /api/agente/fin          │◀── fin de charla ─┘
              ▼                                  │  Claude resume → memoria │
         Firestore users/{uid}/…  ◀──────────────┴──────────────────────────┘
```

1. La app pide la sesión a `/api/agente` con el ID token de Firebase del usuario.
2. El servidor verifica el token, arma las **variables dinámicas** (`nombre`, `rol`, `equipo`, `memoria`, `habitos`, `pantalla_actual`) y pide a ElevenLabs una URL firmada (`GET /v1/convai/conversation/get-signed-url?agent_id=…`). La clave nunca llega al navegador y el agente se configura como privado, con autenticación obligatoria.
3. El navegador abre la conversación con `Conversation.startSession({ signedUrl, dynamicVariables, clientTools })` del SDK `@elevenlabs/client`, cargado como módulo ESM, sin build ni React, igual que el resto de la app.
4. Al terminar, ElevenLabs llama al webhook de fin de conversación. El servidor verifica la firma HMAC, Claude resume la charla en hechos cortos y estos se guardan como memoria del usuario.

### Variables de entorno nuevas

| Variable | Para qué |
| --- | --- |
| `ELEVENLABS_AGENT_ID` | El agente. Sin ella, la burbuja no aparece, igual que hoy con el audio. |
| `ELEVENLABS_WEBHOOK_SECRET` | Para verificar la firma del webhook de fin de conversación |
| `FIREBASE_SERVICE_ACCOUNT` | Para que el servidor verifique tokens y escriba la memoria (`firebase-admin`) |

`ELEVENLABS_API_KEY` es la misma de siempre: necesita el permiso de Agents.

## 3. El agente en ElevenLabs

Se crea una vez, desde el panel o con un script `scripts/crear-agente.mjs` (`POST /v1/convai/agents/create`) para versionarlo en el repo.

- **Voz**: la misma `ELEVENLABS_VOICE_ID` del parte, para que el producto tenga una sola voz. Modelo de baja latencia (`eleven_flash_v2_5` o el turbo vigente).
- **Idioma**: español; transcripción con el modelo Scribe en tiempo real.
- **LLM**: Claude, configurado como LLM del agente. Hay que comparar la latencia en el panel contra un modelo más chico; la meta es menos de un segundo hasta la primera palabra.
- **Primer mensaje**: `"Hola, {{nombre}}. {{saludo_contextual}}"`. El servidor arma el saludo con los hábitos. Por ejemplo: "¿Seguimos con el Pad Norte 14?".
- **Prompt de sistema** (resumen):
  - Sos el asistente de Shale.ai. Hablás en castellano rioplatense, corto y concreto: es una voz, no un texto.
  - Llamás al usuario por `{{nombre}}`, sin repetirlo en cada frase.
  - **Nunca decís un número de memoria**: lo pedís con `consultar_dato` y lo leés tal cual.
  - Para cualquier acción que cambie datos (registrar una demora, exportar, borrar) primero confirmás en voz alta y la app muestra el botón "Confirmar".
  - Lo que sabés del usuario: `{{memoria}}`. Cómo usa la app: `{{habitos}}`. Dónde está ahora: `{{pantalla_actual}}`.
- **Herramientas**: son *client tools* que corren en el navegador, porque los datos del pad viven ahí (IndexedDB) y no salen del equipo (ver la sección 5).
- **Guardarraíles**: duración máxima de la llamada (10 min), tiempo sin hablar antes de cortar (30 s), y un tope de minutos por usuario por día en `/api/agente`, además del freno por IP de `_lib/freno.js`.

## 4. Que te conozca y aprenda de vos

Son tres capas, de la más simple a la más rica, y todas se pueden ver y borrar desde **Ajustes → Asistente**.

**a. Perfil** (`users/{uid}`): nombre de Google, o el que el usuario prefiera ("decime Tincho"), rol, equipo y pads. El nombre preferido se puede cambiar diciéndolo; el agente usa la herramienta `recordar`.

**b. Hábitos, aprendidos de tus movimientos** (`users/{uid}/actividad`)
- Un registro liviano en el cliente: cada `go()`, cada `data-act` y cada pad abierto se anota con pantalla, pad, acción y hora. **No se guarda contenido**: ni números, ni archivos, ni texto libre.
- Se resume en el navegador y se sube una vez por sesión como contadores: pads más usados, a qué hora entra, qué hace primero (por ejemplo, "Parte del día → Exportar Word"), qué funciones nunca usó y qué tarea dejó a medias.
- `/api/agente` lo convierte en `{{habitos}}`, un texto de hasta 600 caracteres: "Entra 6:10 a 6:40. Casi siempre abre Pad Norte 14 y exporta el parte en Word. Nunca usó la charla de 5 minutos."
- Con eso el agente se **adelanta** ("¿Te armo el Word del parte como siempre?") y **sugiere** lo que no conoce, una cosa por vez.

**c. Memoria de las charlas** (`users/{uid}/memoria`)
- Después de cada conversación, el webhook manda la transcripción a Claude con la consigna "extraé hasta 5 hechos útiles y duraderos sobre cómo trabaja esta persona; nada de datos de pozos ni de terceros".
- Se guardan como lista con fecha y fuente; los más viejos o repetidos se compactan. A la sesión entran los 15 más recientes en `{{memoria}}`, hasta 1.500 caracteres.
- El usuario puede decir "olvidate de eso" (herramienta `olvidar`) o borrar todo desde Ajustes.

**Privacidad**: la memoria y los hábitos piden consentimiento la primera vez ("¿Querés que recuerde cómo trabajás para ayudarte mejor?"). Sin consentimiento, el asistente funciona igual, pero solo conoce tu nombre. Las reglas de Firestore suman `users/{uid}/{sub=**}`, que solo puede leer y escribir el mismo usuario. La memoria es personal: no la ve el resto del equipo.

## 5. Herramientas: que sea usable para darle instrucciones

Cada herramienta llama a funciones que ya existen en `index.html` y devuelve un texto corto que el agente lee. Todas pasan por `can()` y `ACT_PERM`.

| Herramienta | Parámetros | Qué hace | ¿Confirma? |
| --- | --- | --- | --- |
| `ir_a` | `pantalla` (inicio, pads, reclamos, empresas, campo, ajustes) | `go(pantalla)` | No |
| `abrir_pad` | `nombre` (coincidencia aproximada: "el norte 14") | Abre el pad; si hay dos parecidos, pregunta | No |
| `abrir_pestana` | `pestana` (parte, etapas, calidad, archivos…), `interna` | Cambia de pestaña o de pestaña interna (`dtab`) | No |
| `ver_etapa` | `pozo`, `etapa` | Abre la etapa en la curva | No |
| `consultar_dato` | `que` (horas de bombeo, tiempo perdido, arena de más, frac hits…), `pad`, `pozo?` | Devuelve el número calculado por las reglas, con unidad | No |
| `armar_parte` | `pad` | Dispara "Parte del día" con IA y devuelve el resumen | No |
| `leer_parte` | — | Reproduce el audio del parte que ya existe | No |
| `registrar_demora` | `causa`, `minutos`, `pozo?`, `etapa?`, `que_fallo?` | Carga una fila en la bitácora | **Sí** |
| `cronometro` | `accion` (arrancar/parar), `causa?` | El "Se paró el set" del Modo campo | **Sí** para arrancar |
| `exportar` | `formato` (excel, word, pdf, csv, zip) | Abre la descarga | **Sí** |
| `redactar_reclamo` | `empresa` | Abre Reclamos y redacta con IA | **Sí** |
| `recordar` / `olvidar` | `dato` | Edita la memoria personal | No (lo dice en voz alta) |
| `mostrar` | `texto`, `numeros?` | Muestra en pantalla lo que dice: una tarjeta bajo la burbuja | No |

Lo que hace que darle instrucciones se sienta cómodo:

- **Hace y dice**: cada acción se ve en pantalla mientras ocurre (la app navega sola) y la burbuja dice en una línea qué hizo ("Abrí el Pad Norte 14, pestaña Etapas").
- **Confirmación doble para lo que cambia datos**: la confirmación en voz y el botón "Confirmar" en la tarjeta. Si hay ruido, alcanza con tocar el botón.
- **Interrumpible**: si hablás mientras habla, se calla (barge-in). Tocar la burbuja también lo corta.
- **Texto como alternativa**: un campo "Escribile" que usa `sendUserMessage`, para la oficina o una reunión.
- **Subtítulos**: la última frase tuya y la suya bajo la burbuja (`onMessage`), para el ruido de locación.
- **Contexto de pantalla**: al abrir la sesión, y cuando cambia la pantalla, la app manda `sendContextualUpdate("Está en Pad Sur 3 › Etapas")`. Así, "explicame esta" funciona.
- **Errores honestos**: si falta el permiso, si una etapa no existe o si no hay datos, lo dice y propone qué hacer.

## 6. La burbuja (UI y animación)

La referencia es la imagen: una esfera azul con nubes blancas que se mueven, un degradado de azul intenso arriba a celeste claro abajo.

**Dónde vive**
- Cerrada: un botón circular de 56 px abajo a la derecha, con la esfera en reposo respirando lento. En el Modo campo, en el celular, se ubica arriba para no tapar "Se paró el set".
- Abierta: la esfera crece a unos 220 px, centrada en una hoja inferior en el celular o en un panel lateral en la computadora, con subtítulos, el campo de texto y los botones Silenciar, Pulsar para hablar y Cortar.

**Cómo se dibuja**
- Un `<canvas>` con un shader WebGL corto: ruido fractal (fbm) desplazado en el tiempo y mezclado entre tres tonos (`#5A7BE6`, `#B9C6F5`, `#EEF1FC`), recortado en círculo con borde suave. Si no hay WebGL, la alternativa es CSS: capas de `radial-gradient` con `filter: blur()`, más SVG `feTurbulence` animado.
- No hay librerías: el shader ocupa unas 60 líneas y respeta el estilo de la app.

**Estados**, cada uno con su animación

| Estado | Señal del SDK | Animación |
| --- | --- | --- |
| Reposo | sin sesión | Nubes muy lentas; escala 1 ± 1 % |
| Conectando | `status: connecting` | Giro suave y el brillo pulsa |
| Escuchando | `mode: listening` | Reacciona a tu voz: `getInputVolume()` → las nubes se agitan y el borde se ondula levemente |
| Pensando | entre tu turno y su respuesta, o mientras corre una herramienta | Las nubes se arremolinan hacia el centro |
| Hablando | `mode: speaking` | `getOutputVolume()` y `getOutputByteFrequencyData()` → escala de 1 a 1,12 con suavizado, y la velocidad del ruido sigue la voz |
| Error o sin red | `onError` o `offline` | Se desatura a gris y aparece el mensaje "Sin red: podés dictar a la bitácora" |

- Los valores pasan por un suavizado exponencial (`v += (objetivo - v) * 0,15` por cuadro) para que no tiemble.
- Con `prefers-reduced-motion`, solo cambia el brillo, sin desplazamiento.
- El rAF se pausa con la pestaña oculta; en celulares de gama baja se limita a 30 fps.

## 7. Fases

| Fase | Qué sale | Cuánto lleva | Listo cuando |
| --- | --- | --- | --- |
| **0. Prototipo de la burbuja** | `public/burbuja.html`: shader + estados simulados con el micrófono local | 1–2 días | La animación se ve fluida en un celular de gama media y en la computadora |
| **1. Agente que habla y te nombra** | Agente creado (script), `/api/agente` con verificación del token y URL firmada, la burbuja conectada, subtítulos, texto, interrupción | 3–4 días | Entrás con Google, tocás la burbuja y te saluda por tu nombre en menos de 2 s |
| **2. Herramientas de navegación y consulta** | `ir_a`, `abrir_pad`, `abrir_pestana`, `ver_etapa`, `consultar_dato`, `armar_parte`, `leer_parte`, `mostrar` + contexto de pantalla | 3–4 días | "Abrime el norte 14 y decime cuántas horas se bombearon ayer" funciona y el número coincide con el parte |
| **3. Acciones con confirmación** | `registrar_demora`, `cronometro`, `exportar`, `redactar_reclamo`, con tarjeta de confirmación y control de roles | 3 días | Una demora dictada queda en la bitácora del equipo, y un rol de lectura recibe el "no podés" |
| **4. Memoria y hábitos** | Registro de actividad, resumen de hábitos, webhook de fin de charla, `recordar`/`olvidar`, Ajustes → Asistente, consentimiento, reglas de Firestore | 4–5 días | A la tercera sesión te propone lo que hacés siempre, y al borrar la memoria deja de saberlo |
| **5. Pulido y campo** | Pulsar para hablar por defecto en Modo campo, ruido, latencia, accesibilidad, métricas de uso, topes de minutos | 3 días | Prueba con un company man en locación: 10 instrucciones seguidas sin tocar la pantalla |

Total: unas 3 a 4 semanas para una persona.

## 8. Pruebas

- **Unitarias**, en `tests/`, como las de hoy: el resumen de hábitos a partir de un registro de actividad, la coincidencia aproximada de pads, el armado de las variables dinámicas (largo máximo, sin datos de pozos), la verificación de la firma del webhook y que cada herramienta respete `ACT_PERM`.
- **Del agente**: ElevenLabs permite cargar pruebas y simulaciones de conversación. Se arma un set de 20 instrucciones reales ("cargá 40 minutos por la bomba 3 en la etapa 12") con la herramienta y los parámetros esperados.
- **De punta a punta**: con Playwright y un micrófono falso (`--use-file-for-fake-audio-capture`) que reproduce un audio grabado, verificar que la app navega y que la burbuja pasa por los estados.

## 9. Riesgos y costos

| Riesgo | Qué se hace |
| --- | --- |
| Costo por minuto de los Agentes | Tope diario por usuario en `/api/agente`, corte por silencio, duración máxima. Se mide en la fase 1 con el plan de la cuenta antes de abrirlo a todos. |
| Latencia (Claude + voz) | Modelo de voz flash, prompt corto, herramientas que responden en menos de 100 ms (todo es local). Si no alcanza, se prueba un LLM más chico para el diálogo y se deja Claude para `armar_parte`. |
| Ruido de locación | Pulsar para hablar por defecto en Modo campo, subtítulos y el texto como alternativa |
| Que diga un número inventado | Regla en el prompt, `consultar_dato` como única fuente, y la misma verificación de números que ya usa la app ("¿De dónde sale este número?") aplicada a los subtítulos |
| Privacidad de la memoria | Opt-in, memoria solo personal, sin datos de pozos, visible y borrable, reglas de Firestore por usuario |
| Sin red | La burbuja lo avisa y ofrece "Dictar" a la bitácora, que ya funciona sin red |

## 10. Decisiones pendientes

1. **Nombre y voz del asistente**: ¿se llama "Shale" o tiene nombre propio? ¿Es la misma voz del parte o una distinta?
2. **¿Escucha siempre o solo al pulsar?** La propuesta: siempre en la computadora y pulsar para hablar en el Modo campo.
3. **¿La memoria se comparte con el equipo?** La propuesta: no; solo los hábitos agregados y anónimos para gerencia, más adelante.
4. **Plan de ElevenLabs**: cuántos minutos de agente incluye y cuánto cuesta el minuto extra, para fijar el tope diario.
