/* Consultor de voz de Shale.ai: una nube que habla con el agente de ElevenLabs en tiempo real.
   La nube vive guardada en el botón "Consultor de voz" de la barra de arriba (lo dibuja index.html, con data-ag).
   Al tocarlo baja a la esquina de abajo a la derecha y empieza la charla; el botón queda gris y dice "Colgar".
   Al colgar, la nube vuelve a su lugar. Mientras no se activa no hay nada flotando sobre la pantalla.
   Al lado de la nube hay un botón rojo para colgar y, debajo, otro para silenciar el micrófono (ruido de fondo,
   o hablar con otra persona).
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
    const { S, cur, dayOf, dayFacts, lostTime, label, refCmp, wn } = window.ECA; // puente de index.html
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
                `- ${Math.round(x.min)} min · ${x.cause} · ${x.where}${x.src ? ` (fuente: ${x.src})` : ` (SIN CAUSA; pozo "${wn(x.pozo)}", etapa ${x.etapa})`}`,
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
      const sts = d.st.map((x) => x.s),
        q = String(pozo).trim().toLowerCase(),
        num = q.replace(/\D/g, "");
      // Acepta el nombre original ("N-1") o el de pantalla; si no, solo el número ("Pozo 1" ~ "Pozo N°1").
      const s =
        sts.find(
          (x) =>
            (x.well === String(pozo) || wn(x.well).toLowerCase() === q) &&
            x.n === +etapa,
        ) ||
        sts.find(
          (x) => num && x.well.replace(/\D/g, "") === num && x.n === +etapa,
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
  .ag>*{pointer-events:auto}.ag:not(.on) .ag-orb,.ag:not(.on) .ag-col,.ag .ag-x{display:none}
  .ag-row{display:flex;align-items:center;gap:.7rem}
  .ag-col{display:flex;flex-direction:column;align-items:stretch;gap:.5rem}
  .ag-col button{justify-content:center}
  .ag-end{display:inline-flex;align-items:center;gap:.4rem;min-height:2.75rem;padding:0 .95rem 0 .8rem;border-radius:999px;border:1px solid var(--accent-ink);background:var(--accent-ink);color:#fff;font:inherit;font-size:.88rem;font-weight:600;cursor:pointer;box-shadow:0 10px 24px -14px rgba(10,10,11,.45);white-space:nowrap}
  .ag-end svg{width:1.15rem;height:1.15rem;flex:none}
  .ag-end:hover{filter:brightness(1.08)}.ag-end:focus-visible{outline:3px solid var(--ink);outline-offset:3px}
  .ag-mic{display:inline-flex;align-items:center;gap:.4rem;min-height:2.75rem;padding:0 .95rem 0 .8rem;border-radius:999px;border:1px solid var(--line2);background:var(--s1);color:var(--ink);font:inherit;font-size:.88rem;font-weight:600;cursor:pointer;box-shadow:0 10px 24px -14px rgba(10,10,11,.45);white-space:nowrap}
  .ag-mic svg{width:1.15rem;height:1.15rem;flex:none}.ag-mic .sl{display:none}
  .ag-mic:focus-visible{outline:3px solid var(--ink);outline-offset:3px}
  .ag.muted .ag-mic{background:var(--ink);border-color:var(--ink);color:#f5f5f4}.ag.muted .ag-mic .sl{display:inline}
  .ag.muted .ag-orb{filter:grayscale(1) drop-shadow(0 10px 18px rgba(10,10,11,.25))}.ag.muted.listen .ag-orb::after{opacity:0}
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
  .ag-cap{max-width:min(320px,calc(100vw - 40px));background:#17171a;border:1px solid rgba(255,255,255,.3);color:#f5f5f4;border-radius:16px;padding:.7rem .9rem;font-size:.9rem;line-height:1.4;box-shadow:0 14px 36px -10px rgba(0,0,0,.65);animation:ag-in .35s var(--ease)}
  .ag-cap small{display:block;color:#a1a1a6;margin-bottom:.15rem;font-size:.76rem}
  .ag-cap b{font-weight:600;color:#ffb347}
  .ag-x{width:34px;height:34px;border-radius:50%;border:1px solid var(--line2);background:var(--s1);color:var(--ink);cursor:pointer;font-size:1rem;box-shadow:var(--shadow)}
  .ag-x[hidden],.ag-cap[hidden]{display:none}
  @keyframes ag-morph{0%,100%{border-radius:58% 42% 55% 45%/48% 58% 42% 52%}33%{border-radius:42% 58% 40% 60%/58% 42% 58% 42%}66%{border-radius:52% 48% 62% 38%/40% 56% 44% 60%}}
  @keyframes ag-spin{to{transform:rotate(360deg)}}
  @keyframes ag-ring{to{opacity:0;transform:scale(1.45)}}
  @keyframes ag-in{from{opacity:0;transform:translateY(8px)}}
  @media (max-width:900px){.ag{bottom:calc(4.7rem + env(safe-area-inset-bottom))}.ag-orb{width:56px;height:56px}.ag.on .ag-orb{width:80px;height:80px}}
  /* En Modo presentación la nube queda arriba de la barra negra cuando no entran una al lado de la otra. */
  @media (max-width:1460px){body.pres .ag{bottom:calc(var(--agpres,6rem) + .8rem)}}
  /* El botón de la barra de arriba: guarda la nube; con la charla activa queda gris y dice "Colgar". */
  body.ag-ok .agbtn{display:flex!important}
  .agbtn{position:relative;align-items:center;gap:.6rem;width:100%;min-height:2.75rem;padding:.35rem .9rem .35rem .5rem;border:1px solid var(--line2);border-radius:999px;background:var(--s1);color:var(--ink);font:inherit;font-size:.93rem;font-weight:500;cursor:pointer;text-align:left;transition:background .25s,color .25s,border-color .25s}
  .agbtn:hover{border-color:var(--accent)}.agbtn:focus-visible{outline:3px solid var(--ink);outline-offset:3px}
  .agb-orb{flex:none;width:1.85rem;height:1.85rem;border-radius:58% 42% 55% 45%/48% 58% 42% 52%;background:radial-gradient(circle at 32% 28%,#fff 0,#ffd9c9 30%,#ff7a4d 70%,#ff4d2e 100%);box-shadow:0 4px 10px -3px rgba(255,77,46,.55);animation:ag-morph 9s ease-in-out infinite,ag-spin 14s linear infinite}
  .agb-b{display:none}
  body.ag-live .agbtn{background:var(--s3);border-color:transparent;color:var(--soft);font-weight:600}
  body.ag-live .agb-a{display:none}body.ag-live .agb-b{display:inline}
  body.ag-live .agb-orb{background:none;box-shadow:none;animation:none;border:2px dashed var(--line2);border-radius:50%}
  @media (max-width:900px){
    .agbtn{order:1;width:auto;min-height:0;margin-left:auto;margin-right:-.4rem;padding:.3rem;gap:0}
    .side .newbtn{order:2;white-space:nowrap}
    .agb-orb{width:2.15rem;height:2.15rem}
    .agb-a{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
    body.ag-live .agbtn{padding:.55rem .85rem;font-size:.86rem}
    body.ag-live .agb-orb{display:none}
  }
  /* En pantallas muy angostas, o con Letra grande en el celular, el nombre de la marca deja lugar: queda el símbolo. */
  @media (max-width:350px){body.ag-ok .side .brand b{display:none}}
  @media (max-width:440px){html.big body.ag-ok .side .brand b{display:none}}
  @media (prefers-reduced-motion:reduce){.ag-orb i,.agb-orb,.ag.speak .ag-orb::after{animation:none!important}.ag-orb{transition:none}}`;
  document.head.appendChild(css);

  const root = document.createElement("div");
  root.className = "ag";
  root.hidden = true;
  root.innerHTML =
    '<div class="ag-cap" hidden role="status"></div><div class="ag-row"><div class="ag-col"><button class="ag-end" title="Colgar: terminar la charla"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path transform="rotate(135 12 12)" d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg><span>Colgar</span></button><button class="ag-mic" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/><path class="sl" d="M4 3l16 18"/></svg><span>Silenciar</span></button></div><button class="ag-orb" aria-label="Hablar con el consultor"><i></i><i></i><i></i></button></div><button class="ag-x" hidden aria-label="Terminar la charla" title="Terminar">✕</button>';
  document.body.appendChild(root);
  const cap = root.querySelector(".ag-cap"),
    orb = root.querySelector(".ag-orb"),
    mic = root.querySelector(".ag-mic"),
    stop = root.querySelector(".ag-x");

  let conv = null,
    busy = false,
    closing = false,
    muted = false,
    gen = 0, // cambia con cada inicio y cada corte: lo que llega de una charla ya cortada se descarta
    mode = "",
    raf = 0,
    lvl = 0,
    tick = 0,
    hide = 0;
  // La nube sale del botón de arriba y vuelve a él: se anima entre los dos lugares.
  const center = (el) => {
    const r = el?.getBoundingClientRect();
    return r && r.width
      ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }
      : null;
  };
  function fly(dock, back) {
    const at = center(orb);
    if (
      !dock ||
      !at ||
      !orb.animate ||
      matchMedia("(prefers-reduced-motion:reduce)").matches
    )
      return Promise.resolve();
    const up = `translate(${dock.x - at.x}px,${dock.y - at.y}px) scale(${Math.min(1, Math.max(0.2, dock.w / at.w))})`;
    const k = [
      { transform: up, opacity: 0.75 },
      { transform: "none", opacity: 1 },
    ];
    const a = orb.animate(back ? k.reverse() : k, {
      duration: 520,
      easing: "cubic-bezier(.22,1,.36,1)",
    });
    // Con la pestaña en segundo plano las animaciones se frenan: colgar no puede quedar esperándolas.
    return Promise.race([
      a.finished.catch(() => {}),
      new Promise((r) => setTimeout(r, 700)),
    ]).then(() => {
      try {
        a.cancel();
      } catch {}
    });
  }
  // En Modo presentación la nube va arriba de la barra negra, mida lo que mida.
  const overBar = () => {
    const b = document.querySelector(".presbar");
    if (b)
      root.style.setProperty(
        "--agpres",
        Math.round(innerHeight - b.getBoundingClientRect().top) + "px",
      );
  };
  // Silenciar el micrófono: el consultor sigue conectado pero no escucha (ruido de fondo, hablar con otra persona).
  const setMuted = (v) => {
    muted = !!v;
    root.classList.toggle("muted", muted);
    mic.setAttribute("aria-pressed", String(muted));
    mic.lastElementChild.textContent = muted
      ? "Activar micrófono"
      : "Silenciar";
    mic.title = muted
      ? "El consultor no te escucha. Tocá para volver a hablar."
      : "Silenciar el micrófono";
    try {
      conv?.setMicMuted(muted);
    } catch {}
  };
  const setMode = (m) => {
    mode = m;
    root.classList.remove("conn", "listen", "speak");
    if (m) root.classList.add(m);
    root.classList.toggle("on", !!m);
    document.body.classList.toggle("ag-live", !!m);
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
    if (++tick % 30 === 0) overBar();
    root.style.setProperty("--lvl", lvl.toFixed(3));
    raf = requestAnimationFrame(loop);
  };
  async function end(msg) {
    if (closing) return;
    closing = true;
    gen++;
    cancelAnimationFrame(raf);
    lvl = 0;
    root.style.setProperty("--lvl", "0");
    const c = conv;
    conv = null;
    busy = false;
    try {
      c?.endSession().catch(() => {}); // el micrófono se suelta ya; mientras tanto la nube vuelve a su lugar
    } catch {}
    clearTimeout(hide);
    cap.hidden = true;
    if (root.classList.contains("on")) {
      const d = center(document.querySelector("[data-ag]"));
      await fly(d && { ...d, w: 30 }, true);
    }
    setMode("");
    setMuted(false);
    closing = false;
    if (msg) say("Consultor", msg);
  }
  async function start() {
    if (conv || busy || closing) return;
    busy = true;
    const my = ++gen;
    const dock = center(document.querySelector("[data-ag] .agb-orb"));
    overBar();
    setMode("conn");
    fly(dock);
    say("Consultor", "Conectando…");
    try {
      await navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((s) => s.getTracks().forEach((t) => t.stop()));
      if (my !== gen) return;
      const r = await fetch("/api/agente", { method: "POST" }),
        j = await r.json().catch(() => ({}));
      if (my !== gen) return;
      if (!r.ok || !(j.signedUrl || j.agentId))
        throw new Error(j.error || "No se pudo iniciar");
      const { Conversation } = await import("/vendor/elevenlabs-client.js");
      const c = await Conversation.startSession({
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
        onModeChange: ({ mode: m }) => {
          if (my === gen) setMode(m === "speaking" ? "speak" : "listen");
        },
        onMessage: (m) => {
          if (my === gen)
            say(
              (m.role || m.source) === "user" ? "Vos" : "Consultor",
              m.message,
            );
        },
        onDisconnect: () => {
          if (my === gen && conv) end();
        },
        onError: (e) => {
          if (my === gen) end("Se cortó la conexión. Probá de nuevo.");
        },
      });
      // Si colgaron mientras conectaba, esa charla se cierra y no revive.
      if (my !== gen) {
        try {
          c.endSession().catch(() => {});
        } catch {}
        return;
      }
      conv = c;
      busy = false;
      if (muted) setMuted(true); // lo silenciaron mientras conectaba
      if (!mode || mode === "conn") setMode("listen");
      loop();
    } catch (e) {
      if (my === gen)
        end(
          e?.name === "NotAllowedError"
            ? "Necesito permiso para usar el micrófono."
            : "No pude conectar con el consultor.",
        );
    }
  }
  const toggle = () => (conv || busy ? end() : start());
  orb.addEventListener("click", toggle);
  root.querySelector(".ag-end").addEventListener("click", () => end());
  mic.addEventListener("click", () => {
    setMuted(!muted);
    say(
      "Consultor",
      muted
        ? "Micrófono silenciado: no te escucho. Tocá «Activar micrófono» para seguir."
        : "Te escucho.",
    );
  });
  // El botón de la barra de arriba lo vuelve a dibujar la app en cada cambio de pantalla: se escucha desde el documento.
  document.addEventListener("click", (e) => {
    if (!e.target.closest?.("[data-ag]")) return;
    e.preventDefault();
    toggle();
  });
  addEventListener("resize", () => (conv || busy) && overBar());
  stop.addEventListener("click", () => end());
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && (conv || busy)) end();
  });

  window.ECAG = { contexto, clientTools }; // para probar sin micrófono
  fetch("/api/agente")
    .then((r) => r.json())
    .then((j) => {
      root.hidden = !j.enabled;
      document.body.classList.toggle("ag-ok", !!j.enabled);
    })
    .catch(() => {});
})();
