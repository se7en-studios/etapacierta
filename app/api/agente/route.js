// Agente consultor de Shale.ai (ElevenLabs Agents): entrega una URL firmada de corta vida para que el navegador
// hable con el agente sin ver la API key. Requiere ELEVENLABS_API_KEY y ELEVENLABS_AGENT_ID.
// Sin ellas, la app funciona igual y no muestra la nube del consultor.
// Si la clave no tiene el permiso de Agents (convai_write), ElevenLabs rechaza la URL firmada: en ese caso se
// entrega el ID del agente, que no es un secreto, y el navegador se conecta directo. Eso solo funciona mientras
// el agente sea público. Con el permiso cargado en la clave vuelve a usarse la URL firmada sin tocar nada.
import { sameSite, overLimit } from "../_lib/freno.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PER_IP = 20; // conversaciones por IP cada 10 minutos (ver ../_lib/freno.js)

export async function GET() {
  return Response.json({
    enabled: Boolean(
      process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_AGENT_ID,
    ),
  });
}

export async function POST(req) {
  const key = process.env.ELEVENLABS_API_KEY;
  const agent = process.env.ELEVENLABS_AGENT_ID;
  if (!key || !agent)
    return Response.json(
      { error: "Consultor no configurado" },
      { status: 501 },
    );
  if (!sameSite(req))
    return Response.json({ error: "Pedido no permitido" }, { status: 403 });
  if (overLimit(req, "agente", MAX_PER_IP))
    return Response.json(
      { error: "Demasiados pedidos. Probá de nuevo en unos minutos." },
      { status: 429 },
    );

  const res = await fetch(
    `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agent)}`,
    { headers: { "xi-api-key": key } },
  );
  if (!res.ok) {
    console.error(
      "Agente: no se pudo pedir la URL firmada",
      res.status,
      (await res.text()).slice(0, 200),
    );
    // 401 o 403: la clave no puede pedir la URL firmada. Se sigue con el ID del agente (ver arriba).
    if (res.status === 401 || res.status === 403)
      return Response.json({ agentId: agent });
    return Response.json(
      { error: "No se pudo iniciar el consultor" },
      { status: 502 },
    );
  }
  const { signed_url: signedUrl } = await res.json();
  return Response.json({ signedUrl });
}
