# EtapaCierta

Auditoría de datos de bombeo por etapa de fractura y conciliación contra partes y certificados.
Prototipo para Vaca Muerta Build (vertical Energía).

## Cómo funciona

- `public/index.html`: toda la app (carga, mapeo, reglas, radiografía, investigación y conciliación). Los CSV se procesan en el navegador; no se suben a ningún servidor.
- `app/api/mapeo/route.js`: ruta que le pide a Claude revisar el mapeo de columnas. Es lo único que usa servidor.

## Correr en local

```bash
npm install
cp .env.example .env.local   # y pegá tu ANTHROPIC_API_KEY
npm run dev
```

Abrí http://localhost:3000 y tocá "Cargar pad de ejemplo".

## Desplegar en Vercel

1. Subí esta carpeta a un repo de GitHub.
2. En Vercel: Add New → Project → importá el repo (framework: Next.js, sin cambios).
3. En Settings → Environment Variables agregá `ANTHROPIC_API_KEY`.
4. Deploy.

O desde la terminal: `npx vercel` y después `npx vercel env add ANTHROPIC_API_KEY`.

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
reloj corrido (E4), unidad de caudal (E7), hueco de presión (E9), presión en cero (E11), registro cortado al final (E12) y arena certificada de más (E8).

Los umbrales de las reglas y el índice de confianza son propuestas a validar con ingenieros de completación.
