// IA de EtapaCierta (API de Anthropic). La usan dos funciones:
// 1. Entender columnas de cualquier archivo (mapeo).
// 2. Explicar en lenguaje simple por qué una etapa está bien o mal.
// Las reglas de la app hacen todas las cuentas; la IA solo lee esos resultados y los explica.
// Requiere la variable de entorno ANTHROPIC_API_KEY. Sin ella, la app funciona igual y oculta los botones de IA.
export const runtime = 'nodejs';
export const maxDuration = 60;

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';

export async function GET() {
  return Response.json({ enabled: Boolean(process.env.ANTHROPIC_API_KEY) });
}

// Freno básico para que no usen la ruta desde afuera de la app:
// 1. Solo se aceptan pedidos que vienen de una página de este mismo sitio (Origin o Referer).
// 2. Tope de pedidos por IP. Vive en la memoria de cada instancia, así que es aproximado.
// No reemplaza el límite de gasto de la consola de Anthropic: un script puede falsear el Origin.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_IP = 150; // "Preparar la demo" hace unos 60 pedidos seguidos
const hits = new Map();

function sameSite(req) {
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  const from = req.headers.get('origin') || req.headers.get('referer');
  if (!host || !from) return false;
  try {
    return new URL(from).host === host;
  } catch {
    return false;
  }
}

function overLimit(req) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'sin-ip';
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  if (hits.size > 5000) hits.clear();
  hits.set(ip, recent);
  return recent.length > MAX_PER_IP;
}

export async function POST(req) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return Response.json({ error: 'IA no configurada' }, { status: 501 });
  if (!sameSite(req)) return Response.json({ error: 'Pedido no permitido' }, { status: 403 });
  if (overLimit(req)) return Response.json({ error: 'Demasiados pedidos. Probá de nuevo en unos minutos.' }, { status: 429 });

  let prompt;
  try {
    ({ prompt } = await req.json());
  } catch {
    return Response.json({ error: 'Pedido inválido' }, { status: 400 });
  }
  if (typeof prompt !== 'string' || prompt.length > 30000) {
    return Response.json({ error: 'Pedido inválido' }, { status: 400 });
  }

  // Pedido base. max_tokens incluye lo que el modelo "piensa" antes de escribir, por eso va holgado.
  const base = {
    model: MODEL,
    max_tokens: 8000,
    system:
      'Respondés únicamente con JSON válido (RFC 8259): sin texto antes ni después, sin bloques de código markdown, con comillas dobles y las comillas internas escapadas.',
    messages: [{ role: 'user', content: prompt }],
  };
  // Ajustes para respuestas cortas y rápidas:
  // - effort "low": el modelo piensa poco o nada antes de escribir. Con el valor por defecto ("high")
  //   gastaba casi todo max_tokens pensando y el JSON llegaba cortado o vacío.
  // - fallbacks "default": si el modelo rechaza un pedido, la API lo reintenta sola en otro modelo.
  const tuned = { ...base, output_config: { effort: 'low' }, fallbacks: 'default' };
  const headers = { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' };
  const tunedHeaders = { ...headers, 'anthropic-beta': 'server-side-fallback-2026-07-01' };

  // Hasta dos intentos. Si la API rechaza los ajustes (400, por ejemplo con otro modelo en ANTHROPIC_MODEL),
  // el segundo intento va con el pedido base. Si el JSON llega inválido, se vuelve a pedir una vez.
  let last = 'Respuesta de la IA sin formato válido';
  let plain = false;
  for (let attempt = 0; attempt < 2; attempt++) {
    const t0 = Date.now();
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: plain ? headers : tunedHeaders,
      body: JSON.stringify(plain ? base : tuned),
    });

    if (!res.ok) {
      console.error('IA: Anthropic respondió', res.status, (await res.text()).slice(0, 300));
      if (res.status === 429) return Response.json({ error: 'La IA no respondió' }, { status: 429 });
      if (res.status === 400) plain = true;
      last = 'La IA no respondió';
      continue;
    }

    const data = await res.json();
    if (data.stop_reason === 'refusal') {
      console.error('IA: pedido rechazado', data.stop_details);
      return Response.json({ error: 'La IA no pudo responder este pedido' }, { status: 502 });
    }
    // Se lee por tipo de bloque: la respuesta puede empezar con un bloque de "thinking" vacío.
    const text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text || '').join('');
    const result = parseJson(text);
    if (result !== undefined) {
      console.log('IA: ok', { ms: Date.now() - t0, salida: data.usage?.output_tokens, stop: data.stop_reason, base: plain });
      return Response.json({ result });
    }
    console.error('IA: JSON inválido', { stop: data.stop_reason, len: text.length, inicio: text.slice(0, 200), fin: text.slice(-200) });
    last = 'Respuesta de la IA sin formato válido';
  }
  return Response.json({ error: last }, { status: 502 });
}

// Busca el primer objeto o arreglo JSON válido dentro del texto (tolera ```json y texto alrededor).
function parseJson(text) {
  const clean = text.replace(/```(?:json)?/gi, '').trim();
  try {
    return JSON.parse(clean);
  } catch {}
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch !== '{' && ch !== '[') continue;
    let depth = 0, inStr = false, esc = false;
    for (let j = i; j < clean.length; j++) {
      const c = clean[j];
      if (inStr) {
        if (esc) esc = false;
        else if (c === '\\') esc = true;
        else if (c === '"') inStr = false;
        continue;
      }
      if (c === '"') inStr = true;
      else if (c === '{' || c === '[') depth++;
      else if (c === '}' || c === ']') {
        depth--;
        if (depth === 0) {
          try {
            return JSON.parse(clean.slice(i, j + 1));
          } catch {
            break;
          }
        }
      }
    }
  }
  return undefined;
}
