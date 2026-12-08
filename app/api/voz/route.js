// Voz de EtapaCierta (API de ElevenLabs): convierte el parte del día en un audio MP3 para escuchar o mandar.
// Requiere la variable de entorno ELEVENLABS_API_KEY. Sin ella, la app funciona igual y no muestra el botón de audio.
// Opcionales: ELEVENLABS_VOICE_ID (la voz; si falta se elige una en español de la cuenta) y ELEVENLABS_MODEL.
import { sameSite, overLimit } from '../_lib/freno.js';
import { paraVoz } from '../_lib/voz-texto.js';

export const runtime = 'nodejs';
export const maxDuration = 60;

const API = 'https://api.elevenlabs.io';
const MODEL = process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2';
const MAX_CHARS = 1600; // el parte para WhatsApp tiene hasta 1.400 caracteres
const MAX_PER_IP = 30; // audios por IP cada 10 minutos (ver ../_lib/freno.js)

export async function GET() {
  return Response.json({ enabled: Boolean(process.env.ELEVENLABS_API_KEY) });
}

// Si no se configuró una voz, se busca una en la cuenta: primero con acento argentino, después cualquiera
// en español y, si no hay, la primera. Se recuerda mientras viva la instancia.
let cachedVoice = null;
async function pickVoice(key) {
  if (cachedVoice) return cachedVoice;
  const res = await fetch(`${API}/v2/voices?page_size=100`, { headers: { 'xi-api-key': key } });
  if (!res.ok) {
    console.error('Voz: no se pudo listar las voces', res.status, (await res.text()).slice(0, 200));
    return null;
  }
  const { voices = [] } = await res.json();
  const about = (v) => JSON.stringify([v.name, v.description, v.labels, v.verified_languages]).toLowerCase();
  const spanish = (v) =>
    (v.verified_languages || []).some((l) => /^es([-_]|$)/i.test(String(l?.language ?? ''))) || /spanish|español/.test(about(v));
  const argentine = (v) => /argentin/.test(about(v));
  const pick = voices.find((v) => spanish(v) && argentine(v)) || voices.find(spanish) || voices[0];
  cachedVoice = pick?.voice_id || null;
  return cachedVoice;
}

export async function POST(req) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return Response.json({ error: 'Voz no configurada' }, { status: 501 });
  if (!sameSite(req)) return Response.json({ error: 'Pedido no permitido' }, { status: 403 });
  if (overLimit(req, 'voz', MAX_PER_IP)) return Response.json({ error: 'Demasiados pedidos. Probá de nuevo en unos minutos.' }, { status: 429 });

  let text;
  try {
    ({ text } = await req.json());
  } catch {
    return Response.json({ error: 'Pedido inválido' }, { status: 400 });
  }
  if (typeof text !== 'string' || !text.trim() || text.length > MAX_CHARS) {
    return Response.json({ error: 'Pedido inválido' }, { status: 400 });
  }

  const voice = process.env.ELEVENLABS_VOICE_ID || (await pickVoice(key));
  if (!voice) return Response.json({ error: 'No hay una voz disponible' }, { status: 502 });

  const body = { text: paraVoz(text), model_id: MODEL };
  // El modelo por defecto detecta el idioma del texto; a los demás se les indica español.
  if (MODEL !== 'eleven_multilingual_v2') body.language_code = 'es';

  const t0 = Date.now();
  const res = await fetch(`${API}/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    console.error('Voz: ElevenLabs respondió', res.status, (await res.text()).slice(0, 300));
    if (res.status === 429) return Response.json({ error: 'La voz está ocupada. Probá de nuevo en un minuto.' }, { status: 429 });
    return Response.json({ error: 'No se pudo generar el audio' }, { status: 502 });
  }

  const audio = await res.arrayBuffer();
  console.log('Voz: ok', { ms: Date.now() - t0, caracteres: body.text.length, bytes: audio.byteLength });
  return new Response(audio, { status: 200, headers: { 'content-type': 'audio/mpeg', 'cache-control': 'no-store' } });
}
