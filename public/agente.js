/* Consultor de voz de Shale.ai: una nube flotante que habla con el agente de ElevenLabs en tiempo real.
   Es un script aparte de index.html: usa S, cur, dayOf, dayFacts, lostTime, causeFrom, savePads y render de la app.
   Solo aparece si /api/agente dice que hay un agente configurado. El SDK se carga recién al tocar la nube. */
(() => {
  const ls = {
    get(k, d) {
      try {
        return JSON.parse(localStorage.getItem(k)) ?? d;
      } catch {
        return d;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, JSON.stringify(v));
      } catch {}
    },
  };

  /* ---------- Lo que el consultor sabe ---------- */
  const nombre = () =>
    ls.get("ec-nombre", "") ||
    String(window.ECA?.C?.user?.displayName || "").split(" ")[0] ||
    "";
  const memoria = () => ls.get("ec-mem", []).join("; ") || "nada todavía";

  // El parte de cada pad y el tiempo perdido con su causa (o "SIN CAUSA"), para que responda "por qué se paró".
  function contexto() {
    const { S, cur, dayOf, dayFacts, lostTime, label, refCmp } = window.ECA; // puente de index.html
    // Primero lo que responde "por qué se paró" (nunca se corta); el detalle por etapa va después y usa lo que sobre.
    const heads = [],
      detail = [];
    for (const p of S.pads) {
      const d = dayOf(p);
      if (!d) continue;
      let t = `== ${p.name} ==`;
      const items = lostTime(p, d).items;
      t += items.length
        ? "\nTiempo perdido:\n" +
          items
            .map(
              (x) =>
                `- ${Math.round(x.min)} min · ${x.cause} · ${x.where}${x.src ? ` (fuente: ${x.src})` : ` (SIN CAUSA; pozo "${x.pozo}", etapa ${x.etapa})`}`,
            )
            .join("\n")
        : "\nSin tiempo perdido registrado.";
      // Etapas que se apartan de la referencia de su empresa de servicio.
      const off = d.st
        .map(({ s }) => [s, refCmp(p, s)])
        .filter(([, c]) => c?.off.length);
      if (off.length)
        t +=
          `\nFuera de la referencia (${off[0][1].R.name}):\n` +
          off
            .map(
              ([s, c]) =>
                `- ${label(p, s)}: ` +
                c.off
                  .map(
                    (x) =>
                      `${x.l.toLowerCase()} ${x.pct >= 0 ? "+" : ""}${Math.round(x.pct)}%`,
                  )
                  .join(", "),
            )
            .join("\n");
      if (d.flatAvg)
        t += `\nCambio entre etapas: ${Math.round(d.flatAvg)} min en promedio. Más de ${S.T.nptMin} min cuenta como tiempo muerto.`;
      heads.push(t);
      detail.push(`== ${p.name} ==\n${dayFacts(p, d)}`);
    }
    if (!heads.length) return "Todavía no hay ningún pad con parte cargado.";
    return (
      `Pad abierto en pantalla: ${cur()?.name || "ninguno"}\n\n` +
      heads.join("\n\n") +
      "\n\nDetalle del parte:\n" +
      detail.join("\n\n")
    ).slice(0, 14000);
  }

  /* ---------- Herramientas que el agente puede usar en la app ---------- */
  const clientTools = {
    // Guarda algo de la persona para la próxima charla. "nombre: Ana" fija cómo la trata.
    recordar({ dato }) {
      const d = String(dato || "")
        .trim()
        .slice(0, 200);
      if (!d) return "No había nada para anotar";
      const n = /^nombre\s*:\s*(.+)$/i.exec(d);
      if (n) {
        ls.set("ec-nombre", n[1].trim().slice(0, 40));
        return "Nombre anotado";
      }
      const m = ls.get("ec-mem", []);
      if (!m.includes(d)) ls.set("ec-mem", [...m, d].slice(-20));
      return "Anotado";
    },
    // Cierra una causa pendiente: queda en la bitácora del pad y el parte se actualiza.
    registrar_demora({ pozo, etapa, causa, minutos }) {
      const { S, cur, dayOf, causeFrom, savePads, render, wn } = window.ECA;
      const p = cur() || S.pads[0],
        d = p && dayOf(p);
      if (!d) return "No hay un pad con parte abierto";
      const s = d.st
        .map((x) => x.s)
        // Acepta el nombre original ("N-1") o el que se ve en pantalla ("Pozo 1").
        .find(
          (x) =>
            (x.well === String(pozo) ||
              wn(x.well).toLowerCase() === String(pozo).trim().toLowerCase()) &&
            x.n === +etapa,
        );
      if (!s)
        return `No encontré la etapa ${etapa} del pozo ${pozo}. Pedile a la persona que la confirme.`;
      const texto = String(causa || "").slice(0, 200);
      p.events = [
        ...(p.events || []),
        {
          id: "e" + Date.now().toString(36),
          t: Date.now() - new Date().getTimezoneOffset() * 6e4,
          pozo: s.well,
          etapa: String(s.n),
          causa: causeFrom(texto) || "Otro",
          min: String(Math.max(1, Math.round(+minutos || 0))),
          nota: `Dicho al consultor por voz: ${texto}`,
        },
      ];
      savePads();
      render();
      return `Registrado en la bitácora: ${s.well}, etapa ${s.n}`;
    },
  };

  /* ---------- La nube ---------- */
  const css = document.createElement("style");
  css.textContent = `
  .ag{position:fixed;right:clamp(14px,3vw,28px);bottom:clamp(14px,3vw,28px);z-index:60;display:flex;flex-direction:column;align-items:flex-end;gap:.7rem;pointer-events:none;--lvl:0}
  .ag>*{pointer-events:auto}.pres .ag{display:none}
  .ag-orb{position:relative;width:68px;height:68px;border:0;padding:0;cursor:pointer;background:none;transition:width .5s var(--ease),height .5s var(--ease),transform .2s;transform:scale(calc(1 + var(--lvl)*.32));filter:drop-shadow(0 14px 22px rgba(255,77,46,.35))}
  .ag.on .ag-orb{width:96px;height:96px}
  .ag-orb:hover{transform:scale(1.06)}.ag-orb:focus-visible{outline:3px solid var(--ink);outline-offset:6px;border-radius:50%}
  .ag-orb i{position:absolute;inset:0;border-radius:58% 42% 55% 45%/48% 58% 42% 52%;mix-blend-mode:multiply;animation:ag-morph 9s ease-in-out infinite,ag-spin 14s linear infinite}
  .ag-orb i:nth-child(1){background:radial-gradient(circle at 32% 28%,#fff 0,#ffd9c9 30%,#ff7a4d 70%,#ff4d2e 100%);mix-blend-mode:normal}
  .ag-orb i:nth-child(2){inset:6%;background:radial-gradient(circle at 70% 70%,#ffb347,transparent 62%);animation-duration:7s,10s;animation-direction:normal,reverse;opacity:.85}
  .ag-orb i:nth-child(3){inset:14%;background:radial-gradient(circle at 30% 75%,#fff7,transparent 60%);mix-blend-mode:screen;animation-duration:6s,18s}
  .ag-orb::after{content:"";position:absolute;inset:-9px;border-radius:50%;border:2px solid var(--accent);opacity:0;transform:scale(.85)}
  .ag.conn .ag-orb i{animation-duration:2.4s,3.2s}
  .ag.listen .ag-orb::after{opacity:calc(.25 + var(--lvl)*.9);transform:scale(calc(.95 + var(--lvl)*.25));transition:opacity .15s,transform .15s}
  .ag.speak .ag-orb i{animation-duration:3.4s,6s}
  .ag.speak .ag-orb::after{opacity:.55;border-color:#ffb347;animation:ag-ring 1.4s ease-out infinite}
  .ag-cap{max-width:min(320px,calc(100vw - 40px));background:rgba(10,10,11,.92);color:#f5f5f4;border-radius:16px;padding:.7rem .9rem;font-size:.9rem;line-height:1.4;box-shadow:0 12px 32px -12px rgba(10,10,11,.5);animation:ag-in .35s var(--ease)}
  .ag-cap small{display:block;color:#a1a1a6;margin-bottom:.15rem;font-size:.76rem}
  .ag-cap b{font-weight:600;color:#ffb347}
  .ag-x{width:34px;height:34px;border-radius:50%;border:1px solid var(--line2);background:var(--s1);color:var(--ink);cursor:pointer;font-size:1rem;box-shadow:var(--shadow)}
  .ag-x[hidden],.ag-cap[hidden]{display:none}
  @keyframes ag-morph{0%,100%{border-radius:58% 42% 55% 45%/48% 58% 42% 52%}33%{border-radius:42% 58% 40% 60%/58% 42% 58% 42%}66%{border-radius:52% 48% 62% 38%/40% 56% 44% 60%}}
  @keyframes ag-spin{to{transform:rotate(360deg)}}
  @keyframes ag-ring{to{opacity:0;transform:scale(1.45)}}
  @keyframes ag-in{from{opacity:0;transform:translateY(8px)}}
  @media (max-width:900px){.ag{bottom:calc(4.7rem + env(safe-area-inset-bottom))}.ag-orb{width:56px;height:56px}.ag.on .ag-orb{width:80px;height:80px}}
  @media (prefers-reduced-motion:reduce){.ag-orb i,.ag.speak .ag-orb::after{animation:none!important}.ag-orb{transition:none}}`;
  document.head.appendChild(css);

  const root = document.createElement("div");
  root.className = "ag";
  root.hidden = true;
  root.innerHTML =
    '<div class="ag-cap" hidden role="status"></div><button class="ag-orb" aria-label="Hablar con el consultor"><i></i><i></i><i></i></button><button class="ag-x" hidden aria-label="Terminar la charla" title="Terminar">✕</button>';
  document.body.appendChild(root);
  const cap = root.querySelector(".ag-cap"),
    orb = root.querySelector(".ag-orb"),
    stop = root.querySelector(".ag-x");

  let conv = null,
    busy = false,
    mode = "",
    raf = 0,
    lvl = 0,
    hide = 0;
  const setMode = (m) => {
    mode = m;
    root.classList.remove("conn", "listen", "speak");
    if (m) root.classList.add(m);
    root.classList.toggle("on", !!m);
    stop.hidden = !m;
    orb.setAttribute(
      "aria-label",
      m ? "Charla en curso" : "Hablar con el consultor",
    );
  };
  const say = (quien, texto) => {
    clearTimeout(hide);
    cap.hidden = false;
    cap.innerHTML = "";
    const s = document.createElement("small");
    s.textContent = quien;
    cap.appendChild(s);
    cap.appendChild(document.createTextNode(texto)); // textContent: lo dicho nunca se interpreta como HTML
    if (!conv)
      hide = setTimeout(() => {
        cap.hidden = true;
      }, 6000);
  };
  const loop = () => {
    if (!conv) return;
    let v = 0;
    try {
      v = mode === "speak" ? conv.getOutputVolume() : conv.getInputVolume();
    } catch {}
    lvl = lvl * 0.7 + Math.min(1, v * 1.6) * 0.3;
    root.style.setProperty("--lvl", lvl.toFixed(3));
    raf = requestAnimationFrame(loop);
  };
  async function end(msg) {
    cancelAnimationFrame(raf);
    lvl = 0;
    root.style.setProperty("--lvl", "0");
    const c = conv;
    conv = null;
    busy = false;
    setMode("");
    if (msg) say("Consultor", msg);
    else cap.hidden = true;
    try {
      await c?.endSession();
    } catch {}
  }
  async function start() {
    if (conv || busy) return;
    busy = true;
    setMode("conn");
    say("Consultor", "Conectando…");
    try {
      await navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((s) => s.getTracks().forEach((t) => t.stop()));
      const r = await fetch("/api/agente", { method: "POST" }),
        j = await r.json().catch(() => ({}));
      if (!r.ok || !(j.signedUrl || j.agentId))
        throw new Error(j.error || "No se pudo iniciar");
      const { Conversation } = await import("/vendor/elevenlabs-client.js");
      conv = await Conversation.startSession({
        // Con URL firmada o, si la clave no puede pedirla, con el ID del agente (misma conexión por websocket).
        ...(j.signedUrl
          ? { signedUrl: j.signedUrl }
          : { agentId: j.agentId, connectionType: "websocket" }),
        dynamicVariables: {
          nombre: nombre() || "colega",
          nombre_conocido: nombre() ? "si" : "no",
          memoria: memoria(),
          contexto: contexto(),
        },
        clientTools,
        onModeChange: ({ mode: m }) =>
          setMode(m === "speaking" ? "speak" : "listen"),
        onMessage: (m) =>
          say((m.role || m.source) === "user" ? "Vos" : "Consultor", m.message),
        onDisconnect: () => {
          if (conv) end();
        },
        onError: (e) => end("Se cortó la conexión. Probá de nuevo."),
      });
      busy = false;
      setMode("listen");
      loop();
    } catch (e) {
      end(
        e?.name === "NotAllowedError"
          ? "Necesito permiso para usar el micrófono."
          : "No pude conectar con el consultor.",
      );
    }
  }
  orb.addEventListener("click", () => (conv || busy ? end() : start()));
  stop.addEventListener("click", () => end());
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && (conv || busy)) end();
  });

  window.ECAG = { contexto, clientTools }; // para probar sin micrófono
  fetch("/api/agente")
    .then((r) => r.json())
    .then((j) => {
      root.hidden = !j.enabled;
    })
    .catch(() => {});
})();
