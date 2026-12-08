# Shale.ai

**El parte de fractura de cada mañana, armado y verificado por la IA.**
Copiloto para ingenieros de completación en Vaca Muerta: junta lo que exporta el data van, el programa de fractura, el parte, el certificado y la presión del pozo vecino, y dice qué pasó en el día, qué etapa no salió como se diseñó, qué dato no es confiable y qué arena no hay que pagar.

Demo: https://shaleai.vercel.app · Hecho por Se7en Studio para Vaca Muerta Build (9/12/2026).

## Qué resuelve

| Para quién | Qué obtiene |
| --- | --- |
| Ingeniero de completación | Parte del día listo: horas de bombeo efectivo, tiempos muertos y su causa, programa contra real, arenamientos, frac hits, ISIP |
| Company man / supervisor | Bitácora de campo con cronómetro de demoras y causa en un toque, sin señal, compartida con el equipo |
| Control de costos | Certificado contra bombeo: detecta cuando se cobra la arena programada en una etapa que no la recibió y lo pasa a dólares (toneladas de más por un precio de referencia de la arena puesta en pozo, editable en Ajustes) |
| Gerencia | Tablero "Cómo vienen los sets" e informe de un párrafo escrito por la IA |

## Funciones

**Parte del día** (pestaña por pad)
- Horas de bombeo efectivo, eficiencia, tiempo muerto y cambio típico entre etapas, con línea de tiempo por pozo.
- Programa contra real por etapa: arena colocada, fluido, caudal sostenido, presión máxima contra el admisible, ISIP.
- Detección de arenamiento (screenout), pausas de bombeo, caudal limitado y frac hits en el pozo vecino (aviso > 500 psi, acción > 1.500 psi).
- Tiempo perdido por causa (del parte o la bitácora) y exceso recuperable en los cambios entre etapas.
- ISIP por etapa y pozo (sombra de esfuerzos o depleción).
- Informe del pozo imprimible a PDF.
- Wireline y plug and perf (ficha E11): duración de cada bajada, reintentos y cuánto esperó el set al wireline (camino crítico).
- Responsables del tiempo perdido según contrato (empresa de fractura, wireline, logística, operadora): las horas imputables a una empresa se suman a Reclamos.

**Calidad del dato**: 11 controles (reloj, huso horario, unidad del caudal, volumen contra parte, huecos, presión en cero, presión congelada, registro cortado, horas repetidas, valores imposibles, arena certificada contra bombeada).

**IA** (las reglas calculan, la IA explica, la app verifica cada número)
- Entiende cualquier archivo: qué es, de qué pozo y empresa, y qué mide cada columna.
- Escribe el parte del día (listo para WhatsApp o mail), explica cada etapa, responde preguntas, redacta reclamos y el informe para gerencia.
- Evidencia citada: cada respuesta lleva chips que abren el hallazgo en la curva.
- Las preguntas al pad y el resumen reciben también la operación del período (tiempos, programa contra real, demoras y wireline), igual que el parte del día.
- Audio del parte: una voz de ElevenLabs lee el parte "Listo para mandar", para escucharlo o compartirlo como audio (por ejemplo, por WhatsApp).
- Charla de 5 minutos: con las demoras del turno (qué falló y por qué duraron de más), la IA arma el borrador de la charla de arranque para la cuadrilla: qué pasó, qué se hace distinto hoy y una pregunta para que hablen. Sin nombres ni culpables, con cada número verificado y con audio. Es un borrador: la ajusta y la da el supervisor.
- ¿De dónde sale este número?: cada número de un texto de la IA (el parte y la charla) se puede tocar para ver el dato del que sale y abrir la etapa. Un número que no está en los datos queda marcado.
- Respaldo sin red: guarda cada respuesta real y la reusa si falla la conexión ("Preparar la demo" en Ajustes, con el Modo técnico activado).

**Equipo en la nube (Firebase)**: ingreso con Google, equipos por operadora con roles, invitaciones por mail, bitácora, cronómetro, reclamos y resumen sincronizados en tiempo real y sin señal. Los archivos del data van no salen del equipo.

**Toma de datos con IA**: en la bitácora de campo, el company man escribe o dicta qué pasó, o pega los mensajes del grupo, y la IA lo deja como filas (pozo, etapa, hora, causa, qué falló, por qué duró de más y minutos). La app marca la hora o los minutos que no figuran en el texto, descarta lo que no está en el inventario de tiempos muertos y nada se guarda sin confirmar. También recibe una nota de voz, por ejemplo un audio de WhatsApp: ElevenLabs la pasa a texto, el texto queda a la vista para corregirlo y sigue el mismo camino. El Pad Sur de ejemplo trae una nota de voz para probarlo.

**Inventario de tiempos muertos**: ocho sistemas del set (DST, bombas de fractura, arena, blender, manifold y líneas, pozo y cambio de etapa, logística, seguridad y clima) con sus causas, armado con un operador de campo. Cada demora del parte o de la bitácora se ubica ahí con reglas fijas, y la bitácora anota además por qué duró de más: falla del equipo, falta de comunicación, falta de criterio, operario sin capacitación, falta de insumo, espera de otro o condición externa. El parte del día, el resumen de gerencia y el Excel muestran cuánto tiempo se baja con gestión, sin cambiar equipos. El inventario completo se ve en Ajustes.

**Documentos en PDF o en foto**: si el certificado, el parte o el programa llegó escaneado o como una foto del papel, se sube igual (en el celular, directo desde la cámara). La IA lee la tabla y la devuelve en el formato que entienden las reglas. La app la muestra al lado del original y controla tres cosas por su cuenta: que la suma de arena de las filas coincida con el total impreso en el documento, que cada fila corresponda a una etapa del pad y que no haya etapas repetidas. Nada entra al pad hasta que la persona lo confirma. En el pad de ejemplo Norte 14, la pestaña Archivos trae una foto de prueba.

**Exportar**: cada pad se baja ordenado desde el botón «Exportar»: Excel completo (una hoja por tema: resumen, etapas, tiempos, arena, calidad del dato, wireline, pozo vecino y reclamos), el parte del día en Word, el informe del pozo en PDF, todas las mediciones en un CSV, todo en JSON o un ZIP con todo. Las hojas siguen el orden de un informe posterior al trabajo.

**Modo campo**: pantalla para el celular del company man: "Se paró el set", causa en un toque, reloj grande y aviso al pasar el umbral. Funciona sin señal y se comparte con el equipo.

**Modo presentación**: 4 pasos con un clic cada uno, para la demo de 2 minutos: la carpeta desordenada, el parte del día, el pozo vecino sin falsas alarmas y el resumen para gerencia. Termina en una pantalla de cierre con el pedido (un piloto de 30 días en un set) y los números del resumen. Al entrar baja a memoria los audios guardados del parte, así la demo sigue aunque se corte la red. El guion está en [docs/guion-demo.md](docs/guion-demo.md). El arenamiento en la curva, el reclamo redactado, wireline y modo campo siguen en la app, fuera de los pasos.

**Precio de referencia de la arena**: USD 145 por tonelada puesta en pozo, una estimación publicada para Vaca Muerta ([+e, LM Neuquén](https://mase.lmneuquen.com/vaca-muerta/vaca-muerta-la-arena-pasa-22-cantera-145-dolares-el-pozo-n1256592/amp)). Se cambia en Ajustes; en 0, la app no muestra montos.

## Arquitectura

- `public/index.html`: la app completa (HTML + JS sin framework). Funciona también como artefacto de Claude.
- `app/api/ia/route.js`: proxy a la API de Anthropic (`ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`). `GET` informa si está activa. Solo acepta pedidos de páginas del mismo sitio y tiene un tope de 150 pedidos por IP cada 10 minutos; el límite de gasto real se pone en la consola de Anthropic.
- `app/api/voz/route.js`: audio del parte del día con ElevenLabs (`ELEVENLABS_API_KEY`; opcionales `ELEVENLABS_VOICE_ID` y `ELEVENLABS_MODEL`). Mismo freno, con tope de 30 audios por IP cada 10 minutos. Sin la clave, el botón "Audio del parte" no aparece.
- `app/api/escucha/route.js`: pasa a texto una nota de voz con ElevenLabs (speech to text), para llevar un audio de WhatsApp a la bitácora. Usa la misma `ELEVENLABS_API_KEY`, que necesita el permiso de speech to text (opcional: `ELEVENLABS_STT_MODEL`). Mismo freno, con tope de 12 audios por IP cada 10 minutos y de 4 MB por audio.
- `app/api/_lib/`: código compartido por las dos rutas (el freno y el texto para voz, que expande unidades y abreviaturas sin IA).
- `public/voces.html`: página interna para escuchar las voces de la cuenta de ElevenLabs con un texto del parte y elegir cuál usar (la elegida se carga en `ELEVENLABS_VOICE_ID`).
- `public/demo-docs/`: la foto de un certificado de ejemplo, para probar la lectura de documentos con IA.
- `public/demo-audio/`: audios guardados del parte de los pads de ejemplo, para cuando no hay red (`index.json` lista las claves). `mesa.json` lista los audios de la charla de 5 minutos y `nota-de-voz-pad-sur.mp3` es la nota de voz de ejemplo.
- `firestore.rules`: reglas de seguridad de Firestore (cada operadora ve solo lo suyo).
- Firebase: proyecto `etapacierta`, Firestore en `southamerica-east1`, Auth con Google, dominio `shaleai.vercel.app` autorizado.
- Datos locales en IndexedDB; ejemplos generados a escala real (≈250 t y ≈1.400 m³ por etapa, 95–100 bpm, 9.000–10.500 psi).

## Puesta en marcha

1. Vercel → Settings → Environment Variables: `ANTHROPIC_API_KEY` (y opcional `ANTHROPIC_MODEL`). Redeploy.
2. Abrir la app, Ajustes → activar el Modo técnico → "Preparar la demo" (dos veces, para cubrir también el pad de la carpeta desordenada) y descargar `demo-ia.json`; copiarlo a `public/` para tener respaldo sin red. Hay que repetirlo cada vez que cambian los pedidos a la IA o los datos de ejemplo.
3. Ajustes → "Ingresar con Google" → crear el equipo e invitar.

## Archivos de ejemplo

- **Pad Norte 14** (Servicios Beta, 3 pozos en zipper, con eventos de wireline): arenamiento con certificado de lo programado, tapón que no asentó, falla de bomba, caudal limitado, frac hit en el pozo vecino N-0, pérdida de señal de presión y registro cortado.
- **Pad Sur 3** (Servicios Gamma): reloj del pozo S-2 en UTC, presión congelada, certificado con arena de más.
- **Pad Oeste 2** (carpeta desordenada, Servicios Alfa): nombres genéricos que la IA clasifica.

## Próximos pasos

Ver el plan de ejecución: fase 0 (hackatón), validación con 10 entrevistas, piloto con una operadora, producto vendible, referente de la cuenca.
