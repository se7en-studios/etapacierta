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

## Datos de ejemplo

El pad de ejemplo es simulado (12 etapas, dos empresas de servicio) y trae errores a propósito:
reloj corrido (E4), unidad de caudal (E7), hueco de presión (E9), presión en cero (E11) y arena certificada de más (E8).

Los umbrales de las reglas y el índice de confianza son propuestas a validar con ingenieros de completación.
