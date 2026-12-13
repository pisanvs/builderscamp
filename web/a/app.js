import { S, initScene } from "./scene.js?__V__";
const $ = id => document.getElementById(id);
const cfg = JSON.parse($("v").textContent), vars = cfg.vars;
const store = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch {} } };
let ok = false; try { ok = initScene($("gl"), "/a/"); } catch (e) { console.error(e); }
if (!ok) document.body.classList.add("nogl");
window.bcScene = S;

// ---- once the interview is finished: a quieter page that asks for the profile photo ----
if (cfg.done) {
  document.body.classList.add("finished"); $("rest").textContent = "gracias por contar tu historia."; $("lead").textContent = "El equipo está escribiendo tu bio y te la va a mostrar antes de publicarla. Solo falta tu foto.";
  const more = $("more"); more.hidden = false; more.onclick = () => { document.body.classList.add("again"); more.hidden = true; };
  const box = $("foto"), url = location.pathname.replace(/\/$/, "") + "/foto";
  // a small preview of where the photo goes: one page of the presentation, with their own name and photo
  box.innerHTML = `<p class="why">Tu foto va en una pequeña presentación que vamos a compartir con los charlistas e invitados del bootcamp, para que te puedan conocer incluso antes de llegar.</p>
<figure class="slide" aria-label="Ejemplo de cómo se va a ver tu página en la presentación">
<div class="pf"><img id="pfimg" alt="Tu foto de perfil" hidden></div>
<div class="sl"><span class="slname"></span><i></i><i></i><i class="short"></i></div>
<figcaption>Así se va a ver tu página. El texto es tu bio, cuando esté lista.</figcaption></figure>
<p class="rule">La única regla: si alguien te conoce la próxima semana, tiene que reconocerte por la foto.</p>
<input type="file" id="pfin" accept="image/*" hidden>
<button id="pfbtn" class="main-btn">Subir mi foto</button>
<p class="fine">Súbela solo si tu mamá, papá o adulto responsable está de acuerdo.</p>
<p id="pfmsg" class="fine" role="status"></p>`;
  box.querySelector(".slname").textContent = vars.nombre;
  const img = $("pfimg"), inp = $("pfin"), btn = $("pfbtn"), msg = $("pfmsg");
  const show = src => { img.src = src; img.hidden = false; img.parentElement.classList.add("has"); btn.textContent = "Cambiar foto"; };
  box.hidden = false; if (cfg.foto) show(url + "?" + Date.now());
  btn.onclick = () => inp.click();
  inp.onchange = async () => { const f = inp.files?.[0]; if (!f) return; msg.textContent = "Subiendo…"; btn.disabled = true;
    try { // shrink in the browser: smaller upload, and it drops the location data phones embed in photos
      let bmp; try { bmp = await createImageBitmap(f, { imageOrientation: "from-image" }); } catch { bmp = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(f); }); }
      const k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height)), cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
      cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
      const blob = await new Promise(ok => cv.toBlob(ok, "image/jpeg", .88));
      const r = await fetch(url, { method: "POST", headers: { "content-type": "image/jpeg" }, body: blob }); if (!r.ok) throw new Error(r.status);
      show(URL.createObjectURL(blob)); msg.textContent = "Guardada. La puedes cambiar cuando quieras.";
    } catch (e) { console.error(e); msg.textContent = "No se pudo subir. Prueba con otra foto."; }
    btn.disabled = false; inp.value = ""; };
}

const c1 = $("c1"), c2 = $("c2"), go = $("go"), start = $("start"), stop = $("stop"), done = $("done");
const upd = () => go.disabled = !(c1.checked && c2.checked); c1.onchange = upd; c2.onchange = upd;
const setState = (s, sub = "") => { $("status").textContent = s; $("sub").textContent = sub; };
const addLine = (src, text) => { const l = $("log"), p = document.createElement("p"); p.className = src; p.textContent = text; l.append(p); l.scrollTop = l.scrollHeight; };
let conv = null, raf = 0, mode = "", sdk = null;
// ---- audio: several independent sources for each voice; the stone follows whichever is alive ----
let actx = null, micStream = null, anIn = null, anEl = null, elStream = null, anTr = null, trTrack = null, lastVoice = 0, vad = 0, vadAt = 0;
const fIn = new Uint8Array(512), fA = new Uint8Array(512), fB = new Uint8Array(512), keep = [];
const mkAn = stream => { const a = actx.createAnalyser(); a.fftSize = 1024; a.smoothingTimeConstant = .5; const src = actx.createMediaStreamSource(stream); src.connect(a); keep.push(src); return a; };
const hook = () => { if (!actx) return; if (actx.state !== "running") actx.resume().catch(() => {});
  try { const room = conv?.connection?.room; if (room) for (const p of room.remoteParticipants.values()) for (const pub of p.audioTrackPublications.values()) { const mt = pub.track?.mediaStreamTrack; if (mt && mt !== trTrack) { anTr = mkAn(new MediaStream([mt])); trTrack = mt; } } } catch (e) { console.warn(e); }
  try { if (!anTr) for (const el of document.querySelectorAll("audio")) { const st = el.srcObject; if (st && st !== elStream && st.getAudioTracks?.().length) { anEl = mkAn(st); elStream = st; } } } catch (e) { console.warn(e); } };
const lk = () => { let o = 0, i = 0; try { const room = conv?.connection?.room; if (room) { for (const p of room.remoteParticipants.values()) o = Math.max(o, p.audioLevel || 0); i = room.localParticipant?.audioLevel || 0; } } catch {} return [o, i]; };
const band = (d, hz0, hz1) => { const hz = (actx?.sampleRate || 48000) / 1024, a = Math.max(1, hz0 / hz | 0), b = Math.min(d.length, Math.max(a + 1, hz1 / hz | 0)); let s = 0; for (let i = a; i < b; i++) s += d[i]; return s / ((b - a) * 255); };
const bands = d => [band(d, 90, 4000), band(d, 90, 320), band(d, 320, 2200), band(d, 2200, 8000)];
// Text timing: the agent's audio arrives with per-character timings; used to shape the motion when no analyser has signal.
let q = [], qEnd = 0, qw = [], qOpen = null, alignAt = 0, voiceStart = 0;
const CPS = 15.5; // spoken characters per second, for the estimate when no timings arrive
const askFromText = text => { const now = performance.now(); if (now - alignAt < 4000) return; const t0 = now - voiceStart < 1500 ? voiceStart : now; let open = null;
  for (let n = 0; n < text.length; n++) { const at = t0 + n / CPS * 1000; if (text[n] === "¿") open = at; else if (text[n] === "?") { qw.push([open ?? at - 1400, at + 500, 1]); open = null; } } };
const onAlign = al => { try { const c = al.chars || [], st = al.char_start_times_ms || [], du = al.char_durations_ms || [], base = Math.max(performance.now(), qEnd); alignAt = performance.now(); qw = qw.filter(w => !w[2]); for (let n = 0; n < c.length; n++) { const at = base + st[n]; q.push([at, du[n] || 60, c[n]]); if (c[n] === "¿") qOpen = at; else if (c[n] === "?") { qw.push([qOpen ?? at - 1400, at + 500]); qOpen = null; } } if (c.length) qEnd = base + st[c.length - 1] + (du[c.length - 1] || 60); if (q.length > 4000) q = q.slice(-2000); } catch {} };
const textEnv = now => { while (q.length && q[0][0] + q[0][1] < now) q.shift(); const e = q[0]; if (!e || e[0] > now) return null; const ph = Math.sin(Math.min(1, (now - e[0]) / e[1]) * Math.PI), ch = e[2].toLowerCase();
  if ("aeiouáéíóúü".includes(ch)) return [.85 * ph, .8 * ph, .9 * ph, .1 * ph]; if ("szfjxch".includes(ch)) return [.55 * ph, .05, .3 * ph, ph]; if ("ptkbdgq".includes(ch)) return [.6 * ph, .2 * ph, .5 * ph, .6 * ph]; if (/[a-zñ]/.test(ch)) return [.5 * ph, .4 * ph, .55 * ph, .15 * ph]; return [0, 0, 0, 0]; };
// Auto-gain: each signal is scaled against its own recent peak, so quiet voices still move the stone.
const pk = {}; const gain = (key, v, floor) => { pk[key] = Math.max((pk[key] || floor) * .998, v, floor); return v < floor * .5 ? 0 : Math.pow(Math.min(1, v / pk[key]), 1.2); };
const dbg = new URLSearchParams(location.search).has("debug") ? document.body.appendChild(Object.assign(document.createElement("pre"), { style: "position:fixed;top:60px;right:8px;z-index:9;font:11px monospace;color:#9f9;background:#000a;padding:6px;margin:0" })) : null;
let tick = 0, listening = false, connectedAt = 0; const SILENCE_MS = 1400;
const meter = () => { if (!conv) return; raf = requestAnimationFrame(meter); if (!(tick++ % 30)) hook();
  const now = performance.now(); let b = [0, 0, 0, 0], src = "none";
  if (anEl) { anEl.getByteFrequencyData(fA); const x = bands(fA); if (x[0] > b[0]) { b = x; src = "element"; } }
  if (anTr) { anTr.getByteFrequencyData(fB); const x = bands(fB); if (x[0] > b[0]) { b = x; src = "track"; } }
  let sdk = 0; if (b[0] < .004) { try { const f = conv.getOutputByteFrequencyData?.(); if (f && f.length) { const n = f.length, m = (a, e) => { let s = 0; for (let k = a; k < e; k++) s += f[k]; return s / ((e - a) * 255); }; const x = [m(0, n), m(0, n * .08 | 0 || 1), m(n * .08 | 0, n * .45 | 0), m(n * .45 | 0, n)]; sdk = x[0]; if (x[0] > .004) { b = x; src = "sdk"; } } } catch {} }
  const [lo_, li] = lk(), te = textEnv(now);
  let O, L, M, H;
  if (b[0] > .004) { O = gain("o", b[0], .02); L = gain("l", b[1], .03); M = gain("m", b[2], .02); H = gain("h", b[3], .008); }
  else if (te) { const g = lo_ > .01 ? .6 + .4 * gain("k", lo_, .05) : 1; [O, L, M, H] = te.map(v => v * g); src = "text"; }
  else if (lo_ > .02) { O = gain("k", lo_, .05); L = O * .8; M = O; H = O * O * .6; src = "livekit"; }
  else O = L = M = H = 0;
  if (O > .12) { if (now - lastVoice > 1300) { S.kick = 1; voiceStart = now; } lastVoice = now; }
  while (qw.length && qw[0][1] < now) qw.shift(); S.curious = qw.some(w => now >= w[0] && now <= w[1]) ? 1 : 0;
  const agent = now - lastVoice < 350;
  // "Te escucho" only after she has been quiet for a moment, so pauses between her phrases don't flash it
  const quiet = now - lastVoice > SILENCE_MS && now - connectedAt > 1500; if (quiet !== listening) { listening = quiet; setState(quiet ? "Te escucho" : "", quiet ? "Tómate tu tiempo, no hay apuro." : ""); }
  let i = 0; if (anIn) { anIn.getByteFrequencyData(fIn); i = band(fIn, 90, 4000); }
  const I = Math.max(gain("i", i, .03), li > .02 ? gain("j", li, .05) : 0, now - vadAt < 400 ? vad * .8 : 0);
  S.out = O; S.lo = L; S.mid = M; S.hi = H; S.inn = agent ? 0 : I; S.lean = agent ? 0 : Math.min(1, .55 + S.inn * .8);
  if (dbg) dbg.textContent = `src ${src}  mode ${mode}\nctx ${actx?.state}  audioEls ${document.querySelectorAll("audio").length}  el ${anEl ? 1 : 0} tr ${anTr ? 1 : 0}\nown ${b[0].toFixed(3)} sdk ${sdk.toFixed(3)} livekit ${lo_.toFixed(2)} text ${te ? te[0].toFixed(2) : "-"} q${q.length}\nask ${S.curious} windows ${qw.length}\nOUT ${O.toFixed(2)} lo ${L.toFixed(2)} mid ${M.toFixed(2)} hi ${H.toFixed(2)}\nmic ${i.toFixed(3)} lk ${li.toFixed(2)} vad ${vad.toFixed(2)} -> IN ${S.inn.toFixed(2)}`;
};

async function begin() {
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume().catch(() => {}); } catch (e) { console.warn(e); }
  start.style.display = "none"; done.style.display = "none"; setState("Conectando…"); S.on = .6;
  try {
    try { micStream = micStream || await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { e.mic = true; throw e; }
    try { if (actx && !anIn) anIn = mkAn(micStream); } catch (e) { console.warn(e); }
    sdk = sdk || await import("https://cdn.jsdelivr.net/npm/@elevenlabs/client/+esm");
    conv = await sdk.Conversation.startSession({
      agentId: cfg.agent, dynamicVariables: vars, ...(new URLSearchParams(location.search).has("ws") ? { connectionType: "websocket" } : {}),
      onConnect: () => { stop.hidden = false; stop.disabled = false; S.on = 1; setState(""); },
      onDisconnect: () => { cancelAnimationFrame(raf); conv = null; mode = ""; anEl = anTr = null; elStream = trTrack = null; q = []; qEnd = 0; qw = []; qOpen = null; S.curious = 0; S.out = S.inn = S.lean = S.lo = S.mid = S.hi = 0; S.on = .4;
        stop.hidden = true; start.style.display = "block"; start.dataset.reload = "1"; setState("La entrevista terminó"); done.style.display = "block"; },
      onModeChange: ({ mode: m }) => { mode = m; },
      onAudioAlignment: onAlign, onVadScore: ({ vadScore }) => { vad = vadScore || 0; vadAt = performance.now(); },
      onMessage: ({ source, message }) => { if (!message) return; addLine(source === "user" ? "me" : "ai", message); if (source !== "user") askFromText(message); },
      onError: e => { console.error(e); setState("Se cayó la conexión", "Revisa tu internet y vuelve a intentar."); }
    });
    cancelAnimationFrame(raf); connectedAt = lastVoice = performance.now(); listening = false; meter();
  } catch (e) { console.error(e); S.on = .4; start.style.display = "block"; start.textContent = "Intentar de nuevo";
    if (e.mic) setState("No pudimos usar tu micrófono", "Dale permiso al navegador para usar el micrófono."); else setState("No pudimos conectar", "Revisa tu internet y vuelve a intentar."); }
}
const enterCall = () => { document.body.classList.add("incall"); window.scrollTo(0, 0); S.call = 1; S.on = .4; };
go.onclick = () => { fetch(location.pathname + "/consent", { method: "POST" }).catch(() => {}); store.set("bc_ok", "1"); enterCall(); begin(); };
// After a call ends, reload so the server can hand over the earlier conversation; consent is remembered for this tab.
start.onclick = () => { if (start.dataset.reload) { store.set("bc_again", "1"); location.reload(); } else begin(); };
stop.onclick = async () => { stop.disabled = true; try { await conv?.endSession(); } catch {} };
if (store.get("bc_ok") && store.get("bc_again")) { store.set("bc_again", ""); enterCall(); start.style.display = "block"; setState("Lista cuando tú quieras"); }
