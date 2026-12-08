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

  // Hasta dos intentos: si la respuesta no trae JSON válido, se vuelve a pedir una vez.
  let last = 'Respuesta de la IA sin formato válido';
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 4096,
        system:
          'Respondés únicamente con JSON válido (RFC 8259): sin texto antes ni después, sin bloques de código markdown, con comillas dobles y las comillas internas escapadas.',
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!res.ok) {
      console.error('IA: Anthropic respondió', res.status, (await res.text()).slice(0, 300));
      if (res.status === 429) return Response.json({ error: 'La IA no respondió' }, { status: 429 });
      last = 'La IA no respondió';
      continue;
    }

    const data = await res.json();
    const text = (data.content || []).map((b) => b.text || '').join('');
    const result = parseJson(text);
    if (result !== undefined) return Response.json({ result });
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
