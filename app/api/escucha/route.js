// Oído de Shale.ai (API de ElevenLabs, speech-to-text): pasa a texto una nota de voz, por ejemplo un audio de
// WhatsApp con lo que pasó en locación. El texto vuelve a la app, que se lo da a la IA para ordenarlo como filas
// de la bitácora; nada se guarda hasta que la persona lo confirma.
// Usa la misma ELEVENLABS_API_KEY que /api/voz (la clave necesita permiso de speech-to-text).
// Opcional: ELEVENLABS_STT_MODEL. Sin la clave, la app funciona igual y no muestra el botón de subir un audio.
import { sameSite, overLimit } from '../_lib/freno.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const API = 'https://api.elevenlabs.io/v1/speech-to-text';
// Se prueban en orden: el modelo configurado, el recomendado y los anteriores, por si la cuenta no tiene el más nuevo.
const MODELS = [...new Set([process.env.ELEVENLABS_STT_MODEL, 'scribe_v3', 'scribe_v2', 'scribe_v1'].filter(Boolean))];
const MAX_BYTES = 4 * 1024 * 1024; // Vercel corta los pedidos de más de 4,5 MB
const MAX_PER_IP = 12; // audios por IP cada 10 minutos (ver ../_lib/freno.js)
const TYPES = /^(audio\/|video\/(mp4|webm|3gpp|ogg)$|application\/(ogg|octet-stream)$)/i;
const EXT = { 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/ogg': 'ogg', 'audio/opus': 'opus', 'application/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/webm': 'webm', 'audio/amr': 'amr', 'video/mp4': 'mp4', 'video/webm': 'webm' };

// El modelo y la forma de pedirlo que ya funcionaron en esta instancia (evita repetir intentos fallidos).
let good = null;

const fail = (error, status, code) => Response.json({ error, ...(code ? { code } : {}) }, { status });

// GET /api/escucha -> si la transcripción está activa.
export async function GET() {
  return Response.json({ enabled: Boolean(process.env.ELEVENLABS_API_KEY) });
}

// POST con el audio como cuerpo del pedido (Content-Type: el tipo del audio) -> { text }.
export async function POST(req) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return fail('Transcripción no configurada', 501);
  if (!sameSite(req)) return fail('Pedido no permitido', 403);
  if (overLimit(req, 'escucha', MAX_PER_IP)) return fail('Demasiados pedidos. Probá de nuevo en unos minutos.', 429, 'rate_limited');

  const type = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!TYPES.test(type)) return fail('Eso no es un audio', 415, 'tipo');
  if (Number(req.headers.get('content-length') || 0) > MAX_BYTES) return fail('El audio pesa más de 4 MB', 413, 'big');
  let buf;
  try {
    buf = await req.arrayBuffer();
  } catch {
    return fail('Pedido inválido', 400);
  }
  if (!buf.byteLength) return fail('Pedido inválido', 400);
  if (buf.byteLength > MAX_BYTES) return fail('El audio pesa más de 4 MB', 413, 'big');

  // Cada modelo se pide primero con las opciones (idioma español, sin etiquetas de ruidos) y, si las rechaza, sin ellas.
  const tries = good ? [good] : MODELS.flatMap((model) => [{ model, full: true }, { model, full: false }]);
  const t0 = Date.now();
  let out = null;
  let used = null;
  for (const t of tries) {
    const form = new FormData();
    form.append('file', new Blob([buf], { type }), `nota.${EXT[type] || 'audio'}`);
    form.append('model_id', t.model);
    if (t.full) {
      form.append('language_code', 'es');
      form.append('tag_audio_events', 'false');
    }
    let res;
    try {
      res = await fetch(API, { method: 'POST', headers: { 'xi-api-key': key }, body: form });
    } catch (e) {
      console.error('Escucha: no se pudo llamar a ElevenLabs', String(e?.message || e).slice(0, 200));
      return fail('No se pudo transcribir el audio', 502, 'falla');
    }
    if (res.ok) {
      out = await res.json().catch(() => null);
      used = t;
      break;
    }
    const detail = (await res.text()).slice(0, 300);
    console.error('Escucha: ElevenLabs respondió', res.status, t.model, t.full ? 'con opciones' : 'sin opciones', detail);
    if (res.status === 401 || res.status === 403) return fail('La clave de ElevenLabs no tiene permiso para transcribir audios', 502, 'permiso');
    if (res.status === 429) return fail('La transcripción está ocupada. Probá de nuevo en un minuto.', 429, 'rate_limited');
    // 400, 404 o 422: puede ser el modelo o una opción que esta cuenta no acepta; se prueba la siguiente forma.
    if (![400, 404, 422].includes(res.status)) return fail('No se pudo transcribir el audio', 502, 'falla');
  }
  if (!out) {
    good = null;
    return fail('No se pudo transcribir el audio', 502, 'falla');
  }
  good = used;

  const text = String(out.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 4000);
  console.log('Escucha: ok', { ms: Date.now() - t0, modelo: used.model, bytes: buf.byteLength, caracteres: text.length, idioma: out.language_code });
  if (!text) return fail('No se escuchó ninguna palabra en el audio', 422, 'vacio');
  return Response.json({ text });
}
