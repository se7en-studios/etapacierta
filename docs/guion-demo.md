# Guion de la demo (2 minutos)

Vaca Muerta Build · 9/12/2026 · Se presenta con el **Modo presentación** de la app (5 pasos, un clic cada uno).

La idea en una frase: **Shale.ai es el auditor de la operadora: lee los archivos de fractura y dice qué pasó, qué dato no sirve y qué no hay que pagar.**

## Antes de empezar

- Abrir https://shaleai.vercel.app en la computadora, con el sonido activado.
- Hacer una pasada completa del Modo presentación para confirmar que la IA responde.
- Tener el celular con la app abierta en **Campo**, por si se usa el cierre opcional.
- Si se cae la red, la app sigue: usa las respuestas y los audios guardados y lo indica con el rótulo "Respuesta guardada".

## El guion

| Tiempo | Qué hacer | Qué decir |
| --- | --- | --- |
| 0:00 a 0:12 | Nada: la portada en pantalla. | "En Vaca Muerta se hicieron 26.771 etapas de fractura entre enero y noviembre. Cada una deja archivos que alguien cruza a mano a las seis de la mañana. Shale.ai los lee y te dice qué pasó en el día, qué dato no sirve y qué no hay que pagar." |
| 0:12 a 0:27 | **Modo presentación → Empezar.** Paso 1: la carpeta desordenada. | "Así llegan los archivos: con nombres genéricos y columnas distintas en cada empresa. La IA dice qué es cada uno, de qué pozo y de qué empresa. Nadie renombra nada." |
| 0:27 a 0:50 | **Siguiente.** Paso 2: el parte del día. | "En segundos está el parte: 8 etapas, 1.747 de 1.840 toneladas de arena, dónde se perdió tiempo y por qué. La IA lo escribe listo para mandar. Y la app revisa cada número: si la IA menciona uno que no está en los datos, lo marca." |
| 0:50 a 1:15 | **Siguiente.** Paso 3: el arenamiento y la plata. | "Etapa 15 del pozo O-2. La presión se disparó y se cortó la arena: entraron 138 toneladas de 230. Pero el certificado cobra las 230. Son 92 toneladas de más: **13.372 dólares en una sola etapa**." Hacer una pausa. |
| 1:15 a 1:35 | **Siguiente.** Paso 4: el pozo vecino, sin falsas alarmas. La app pasa al Pad Norte 14. | "El pozo vecino respondió tres veces mientras se bombeaba. Shale.ai no grita 'frac hit': separa. La subida de 612 psi coincide con un cierre del pozo vecino para un ensayo, así que tiene otra explicación. La de 1.613 psi no la tiene: esa es la que hay que investigar primero. Y la IA dice qué pedirle al responsable del vecino." |
| 1:35 a 1:50 | **Siguiente.** Paso 5: el reclamo, redactado. Vuelve al Pad Oeste 2. | "La IA redacta el reclamo a la empresa de servicio, con la evidencia y el monto. El ingeniero lo revisa y lo manda. Lo que hoy lleva una tarde lleva un minuto." |
| 1:50 a 2:00 | Cierre, mirando al jurado. | "Las empresas de servicio ya están automatizando el bombeo. La operadora necesita su propio control, independiente. Eso es Shale.ai. En los tres pads de ejemplo encontró 32.459 dólares de arena cobrada de más." |

### Dos agregados opcionales

- **Audio del parte** (en el paso 2, suma unos 10 segundos): tocar "Audio del parte" y después "Escuchar el parte". Decir: "Y si vas manejando a la locación, lo escuchás." Cortar a los pocos segundos: el audio completo dura más de un minuto.
- **Modo campo en el celular** (después del cierre): mostrar el teléfono. Decir: "Y el company man registra una demora en un toque, aunque no tenga señal."

## De dónde sale cada número

| Número | De dónde sale |
| --- | --- |
| 26.771 etapas | Es el dato de la portada (enero a noviembre de 2026, fuente: Mejor Energía). |
| 8 etapas; 1.747 de 1.840 t | Parte del día del Pad Oeste 2, el pad de la carpeta desordenada. |
| 138 de 230 t; 92,2 t de más | Etapa 15 del pozo O-2: registro de bombeo contra certificado. |
| USD 13.372 | 92,2 t por USD 145, el precio de referencia de la arena puesta en pozo. |
| 1.613 psi y 612 psi | Pad Norte 14, pozo vecino N-0: la primera durante la etapa 25 del N-3; la segunda durante la etapa 21 del N-2, después de un cierre del vecino para ensayo de presión a las 22:11. |
| USD 32.459 | Suma de los tres pads de ejemplo: Oeste 2 (13.372), Norte 14 (16.203) y Sur 3 (2.884). |

Los datos de los pads son de ejemplo, generados a escala real. El precio de USD 145 por tonelada es una estimación publicada para arena en boca de pozo en Vaca Muerta ([+e, LM Neuquén](https://mase.lmneuquen.com/vaca-muerta/vaca-muerta-la-arena-pasa-22-cantera-145-dolares-el-pozo-n1256592/amp)). Se cambia en Ajustes y, si se pone en 0, la app deja de mostrar montos.

## Si preguntan

- **"¿La IA inventa?"** Las reglas hacen todas las cuentas, la IA las explica y la app verifica cada número del texto contra los datos.
- **"¿Los datos salen de la empresa?"** Los archivos completos no salen del navegador. A la IA le llegan las primeras filas de cada archivo, para entender qué es, y los resultados ya calculados. Si se pide el audio, el texto del parte va al servicio de voz.
- **"¿Cuánto ahorra en toda la cuenca?"** Todavía no lo sabemos: es lo que queremos medir en un piloto con una operadora. Como orden de magnitud, y solo como supuesto: si pasara en 1 de cada 100 etapas, serían unas 270 etapas al año, del orden de 4 millones de dólares.
- **"¿Y si el precio de la arena es otro?"** Cada operadora carga el suyo en Ajustes. Las toneladas de diferencia no cambian.
- **"¿Qué más hace?"** Wireline y tiempos de espera del set, modo campo para el company man, informe para gerencia y equipos en la nube. Están en la app, fuera de los cinco pasos, para mostrar si alguien quiere verlos.
