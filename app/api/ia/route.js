// IA de EtapaCierta (API de Anthropic). La usan dos funciones:
// 1. Entender columnas de cualquier archivo (mapeo).
// 2. Explicar en lenguaje simple por qué una etapa está bien o mal.
// Las reglas de la app hacen todas las cuentas; la IA solo lee esos resultados y los explica.
// Requiere la variable de entorno ANTHROPIC_API_KEY. Sin ella, la app funciona igual y oculta los botones de IA.
export const runtime = 'nodejs';

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';

export async function GET() {
  return Response.json({ enabled: Boolean(process.env.ANTHROPIC_API_KEY) });
}

export async function POST(req) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return Response.json({ error: 'IA no configurada' }, { status: 501 });

  let prompt;
  try {
    ({ prompt } = await req.json());
  } catch {
    return Response.json({ error: 'Pedido inválido' }, { status: 400 });
  }
  if (typeof prompt !== 'string' || prompt.length > 30000) {
    return Response.json({ error: 'Pedido inválido' }, { status: 400 });
  }

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1500,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!res.ok) {
    return Response.json({ error: 'La IA no respondió' }, { status: res.status === 429 ? 429 : 502 });
  }

  const data = await res.json();
  const text = (data.content || []).map((b) => b.text || '').join('');
  // Toma el primer objeto o arreglo JSON de la respuesta.
  const start = text.search(/[\[{]/);
  const open = text[start];
  const end = text.lastIndexOf(open === '[' ? ']' : '}');
  try {
    return Response.json({ result: JSON.parse(start >= 0 && end > start ? text.slice(start, end + 1) : text) });
  } catch {
    return Response.json({ error: 'Respuesta de la IA sin formato válido' }, { status: 502 });
  }
}
