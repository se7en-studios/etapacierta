// Revisión del mapeo de columnas con Claude (API de Anthropic).
// Requiere la variable de entorno ANTHROPIC_API_KEY. Sin ella, la app funciona igual pero sin el botón "Revisar con IA".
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
  if (typeof prompt !== 'string' || prompt.length > 20000) {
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
  const match = text.match(/\[[\s\S]*\]/);
  try {
    return Response.json({ result: JSON.parse(match ? match[0] : text) });
  } catch {
    return Response.json({ error: 'Respuesta de la IA sin formato válido' }, { status: 502 });
  }
}
