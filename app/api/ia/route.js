// IA de Shale.ai (API de Anthropic). La usan dos funciones:
// 1. Entender columnas de cualquier archivo (mapeo).
// 2. Explicar en lenguaje simple por qué una etapa está bien o mal.
// Las reglas de la app hacen todas las cuentas; la IA solo lee esos resultados y los explica.
// Requiere la variable de entorno ANTHROPIC_API_KEY. Sin ella, la app funciona igual y oculta los botones de IA.
import { sameSite, overLimit } from '../_lib/freno.js';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';

export async function GET() {
  return Response.json({ enabled: Boolean(process.env.ANTHROPIC_API_KEY) });
}

// Tope de pedidos por IP cada 10 minutos ("Preparar la demo" hace unos 60 seguidos). Ver ../_lib/freno.js.
const MAX_PER_IP = 150;
// Documentos que la IA puede leer (PDF o foto), su tamaño máximo en base64 (unos 3 MB de archivo) y su tope por IP.
const DOC_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
const MAX_DOC_B64 = 4_200_000;
const MAX_DOCS_PER_IP = 20;

export async function POST(req) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return Response.json({ error: 'IA no configurada' }, { status: 501 });
  if (!sameSite(req)) return Response.json({ error: 'Pedido no permitido' }, { status: 403 });
  if (overLimit(req, 'ia', MAX_PER_IP)) return Response.json({ error: 'Demasiados pedidos. Probá de nuevo en unos minutos.' }, { status: 429 });

  let prompt, file;
  try {
    ({ prompt, file } = await req.json());
  } catch {
    return Response.json({ error: 'Pedido inválido' }, { status: 400 });
  }
  if (typeof prompt !== 'string' || prompt.length > 30000) {
    return Response.json({ error: 'Pedido inválido' }, { status: 400 });
  }

  // Documento adjunto opcional: un PDF o una foto (un certificado o un parte escaneado) para que la IA lo lea.
  // Va en base64. El tope deja el pedido debajo del límite de tamaño de la plataforma.
  let content = prompt;
  if (file !== undefined) {
    const okType = file && DOC_TYPES.includes(file.media_type);
    const okData = okType && typeof file.data === 'string' && file.data.length > 0 && file.data.length <= MAX_DOC_B64 && /^[A-Za-z0-9+/]+=*$/.test(file.data.slice(-400));
    if (!okData) return Response.json({ error: 'Documento inválido o demasiado pesado' }, { status: 400 });
    if (overLimit(req, 'doc', MAX_DOCS_PER_IP)) return Response.json({ error: 'Demasiados documentos seguidos. Probá de nuevo en unos minutos.' }, { status: 429 });
    const source = { type: 'base64', media_type: file.media_type, data: file.data };
    // El documento va antes que el texto del pedido.
    content = [file.media_type === 'application/pdf' ? { type: 'document', source } : { type: 'image', source }, { type: 'text', text: prompt }];
  }

  // Pedido base. max_tokens incluye lo que el modelo "piensa" antes de escribir, por eso va holgado.
  const base = {
    model: MODEL,
    max_tokens: 8000,
    system:
      'Respondés únicamente con JSON válido (RFC 8259): sin texto antes ni después, sin bloques de código markdown, con comillas dobles y las comillas internas escapadas.',
    messages: [{ role: 'user', content }],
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
  // Los pedidos que piden una lista dicen "SOLO un array JSON": ahí solo sirve un arreglo.
  const wantArray = /SOLO un array JSON/i.test(prompt);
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
    const result = parseJson(text, wantArray);
    if (result !== undefined) {
      console.log('IA: ok', { ms: Date.now() - t0, salida: data.usage?.output_tokens, stop: data.stop_reason, base: plain });
      return Response.json({ result });
    }
    console.error('IA: JSON inválido', { stop: data.stop_reason, len: text.length, inicio: text.slice(0, 200), fin: text.slice(-200) });
    last = 'Respuesta de la IA sin formato válido';
  }
  return Response.json({ error: last }, { status: 502 });
}

// Busca JSON válido dentro del texto (tolera ```json y texto alrededor).
// - Pedido de un objeto: devuelve el primer objeto o arreglo válido.
// - Pedido de una lista (wantArray): solo sirve un arreglo. Si la IA listó los objetos sueltos, sin los
//   corchetes, se arma el arreglo con ellos; si mandó otra cosa, no sirve y se vuelve a pedir.
function parseJson(text, wantArray = false) {
  const clean = text.replace(/```(?:json)?/gi, '').trim();
  try {
    const whole = JSON.parse(clean);
    if (!wantArray || Array.isArray(whole)) return whole;
  } catch {}
  const found = [];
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
            found.push(JSON.parse(clean.slice(i, j + 1)));
            i = j; // sigue buscando después de este valor
          } catch {}
          break;
        }
      }
    }
    if (found.length && !wantArray) break;
  }
  if (!wantArray) return found[0];
  const list = found.find(Array.isArray);
  if (list) return list;
  const plain = (v) => v && typeof v === 'object' && !Array.isArray(v);
  return found.length > 1 && found.every(plain) ? found : undefined;
}
