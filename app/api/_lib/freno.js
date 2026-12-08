// Freno básico compartido por las rutas /api/ia y /api/voz, para que no las usen desde afuera de la app:
// 1. Solo se aceptan pedidos que vienen de una página de este mismo sitio (Origin o Referer).
// 2. Tope de pedidos por IP y por ruta. Vive en la memoria de cada instancia, así que es aproximado.
// No reemplaza los límites de gasto de cada proveedor: un script puede falsear el Origin.
// (La carpeta empieza con guion bajo para que Next.js no la tome como una ruta.)
const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map();

export function sameSite(req) {
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  const from = req.headers.get('origin') || req.headers.get('referer');
  if (!host || !from) return false;
  try {
    return new URL(from).host === host;
  } catch {
    return false;
  }
}

// bucket: nombre de la ruta ("ia", "voz"); max: pedidos permitidos por IP cada 10 minutos.
export function overLimit(req, bucket, max) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'sin-ip';
  const k = bucket + '|' + ip;
  const now = Date.now();
  const recent = (hits.get(k) || []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  if (hits.size > 5000) hits.clear();
  hits.set(k, recent);
  return recent.length > max;
}
