# EtapaCierta

Un producto de [Se7en Studio](https://www.se7en.com.ar). Usa la marca de Se7en: Archivo y Chivo Mono, fondo #0a0a0b y el naranja #ff4d2e como señal de atención.

Auditoría de datos de bombeo por etapa de fractura y conciliación contra partes y certificados.
Prototipo para Vaca Muerta Build (vertical Energía).

## Cómo funciona

- `public/index.html`: toda la app (carga, mapeo, reglas, radiografía, investigación y conciliación). Los CSV se procesan en el navegador; no se suben a ningún servidor.
- `app/api/ia/route.js`: la IA de la app (Claude). Hace dos cosas: entiende columnas de cualquier archivo y explica cada etapa en lenguaje simple. Las reglas hacen todas las cuentas; la IA solo lee esos resultados, y la app avisa si el texto menciona un número que no está en los datos. `app/api/mapeo` queda como alias.

## Correr en local

```bash
npm install
cp .env.example .env.local   # y pegá tu ANTHROPIC_API_KEY
npm run dev
```

Sin `ANTHROPIC_API_KEY` la app funciona igual y oculta los botones de IA.

Abrí http://localhost:3000 y tocá "Cargar pad de ejemplo".

## Desplegar en Vercel

1. Subí esta carpeta a un repo de GitHub.
2. En Vercel: Add New → Project → importá el repo (framework: Next.js, sin cambios).
3. En Settings → Environment Variables agregá `ANTHROPIC_API_KEY`.
4. Deploy.

O desde la terminal: `npx vercel` y después `npx vercel env add ANTHROPIC_API_KEY`.

## Cómo es

- **Portada:** qué es, cómo funciona en cuatro pasos, qué gana cada rol del equipo, los once controles, la hoja de ruta para operadoras y preguntas frecuentes.
- **Panel:** indicadores de todos los pads, estado de cada pad, reclamos sin enviar, calidad por empresa y un recorrido guiado de la demo.
- **Pads:** cada pad guarda sus archivos; adentro, Resultado (frase resumen y dibujo del pozo), Etapas (qué pasó, por qué importa, qué hacer), Arena y Archivos (dudas con sí o no).
- **Reclamos:** tablero en columnas (para enviar, enviado, resuelto) con filtros por empresa y pad, y un mensaje listo por empresa.
- **Empresas:** calidad del dato de cada empresa de servicio, etapas con problemas, arena de más y reclamos abiertos.
- **Ajustes:** modo técnico, letra grande, criterios editables y borrado de datos.

## Qué resuelve

- **Archivos de cada empresa en su formato:** lee CSV y Excel, con separador coma, punto y coma o tabulación, decimales con coma, filas de título y fila de unidades. Acepta un archivo por etapa (toma la etapa y el pozo del nombre) o todo el pad junto. El mapeo de columnas confirmado se recuerda.
- **Saber si una etapa se puede usar:** reglas de reloj (incluido huso horario), unidades, huecos y cortes de registro, presión en cero o congelada, horas repetidas, rangos físicos y totales contra el parte. Los umbrales se editan.
- **Varios pozos por pad:** radiografía por pozo.
- **Conciliar antes de certificar:** arena del registro contra parte y certificado, con tolerancia ajustable.
- **Reclamos:** un mensaje por empresa con la evidencia, y seguimiento pendiente / enviado / resuelto.
- **Salidas:** resumen del pad y etapa normalizada en CSV, listos para Excel u otros sistemas.
- **Sin perder el trabajo:** el último pad, los umbrales y los estados quedan guardados en el navegador.

## Datos de ejemplo

El pad de ejemplo es simulado (12 etapas, dos empresas de servicio) y trae errores a propósito:
- **Pad Demo Norte** (pozo A-1, Servicios Alfa y Beta): reloj corrido (E4), unidad de caudal (E7), hueco de presión (E9), presión en cero (E11), registro cortado al final (E12) y arena certificada de más (E8).
- **Pad Demo Sur** (pozos S-1 y S-2, Servicios Gamma): presión fija (S-1 E5), archivo en otro huso horario (S-2 E3) y arena certificada de más (S-2 E6).

Los umbrales de las reglas y el índice de confianza son propuestas a validar con ingenieros de completación.

## IA en el centro

- **Entiende cualquier archivo:** mapea columnas y unidades de cada empresa de servicio.
- **Explica cada etapa:** qué pasó, por qué importa y qué pedir.
- **Resumen del pad:** por dónde empezar y una frase para el jefe.
- **Redacta el reclamo** para cada empresa, con asunto y evidencia.
- **Informe para gerencia:** lee todos los pads y empresas y arma el resumen de la semana.
- **Responde preguntas** sobre el pad en lenguaje común, con atajos a las etapas que menciona.

Las reglas hacen las cuentas, la IA las explica y la app marca cualquier número del texto que no esté en los datos.

## Parte del día (el trabajo diario del ingeniero de completación)

- **Datos de ejemplo a escala de Vaca Muerta:** pad de 3 pozos en zipper, ~250 t de arena y ~1.400 m³ por etapa, 95 a 100 bpm, presiones de 9.000 a 10.500 psi.
- **Programa contra real:** con el programa de fractura cargado, cada etapa compara arena colocada, fluido, caudal sostenido, presión máxima contra el límite e ISIP. Detecta arenamientos (screenout), pausas de bombeo y caudal limitado.
- **Eficiencia del día:** horas de bombeo efectivo, tiempos muertos entre etapas con la causa del parte, línea de tiempo por pozo.
- **Bitácora de campo:** causa y duración de cada demora, cargadas en segundos desde el celular.
- **Tiempo perdido por causa:** suma demoras y pausas por causa (wireline, tapón o bola, bomba, arena, blender...).
- **ISIP por etapa y pozo:** tendencia para ver sombra de esfuerzos o depleción, sin las etapas con arenamiento.
- **Cómo vienen los sets:** tabla en el panel con horas efectivas, tiempo muerto, arena y arenamientos por pad.
- **Parte diario con IA:** listo para WhatsApp o mail, con cada número verificado contra los datos.
- **Certificado contra bombeo:** detecta cuando se certifica la arena programada en una etapa que no la recibió.
