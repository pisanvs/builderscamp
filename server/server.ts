// Builders Camp — per-kid interview links. Each kid's context is only served under their own token.
const AGENT_ID = "agent_0901m9kpfp5ef9w89apqrczze8mf";
const KIDS: Record<string, Record<string, string>> = {};
for (let i = 1; Bun.env[`KIDS_${i}`]; i++) Object.assign(KIDS, JSON.parse(Bun.env[`KIDS_${i}`]!));
for (const t in KIDS) KIDS[t].kid_id = t;

// Opening line. Set the SALUDO variable (with {n} for the name) to change it without touching this code.
const SALUDO = Bun.env.SALUDO || `Hola {n}. Soy una inteligencia artificial del equipo de The Builders Camp. Esta semana vas a estar con gente que está haciendo cosas muy interesantes y que quiere ayudar a personas como tú. Para eso tienen que conocerte, y lo más tuyo que tienes para mostrarles es tu historia: lo que has hecho y cómo llegaste ahí. Es una entrevista de unos quince minutos. Lo que sale de aquí es una bio escrita: corta, fácil de recordar, y que se note que es tuya y de nadie más. Te puedes saltar cualquier pregunta, y nada se publica sin que tú lo apruebes. ¿Partimos?`;
const saludoInicial = (n: string) => SALUDO.replaceAll("{n}", n);
const saludoRetomar = (n: string, done: boolean) => done
  ? `Hola de nuevo, ${n}. Tengo lo que hablamos en la entrevista. ¿Qué quieres agregar o cambiar?`
  : `Hola de nuevo, ${n}. La entrevista anterior se cortó, pero tengo lo que hablamos, así que seguimos desde ahí. ¿Te parece?`;

// To make a link start from zero again, add its token to the RESETS variable with a unix time:
// {"token": 1797048391}. Conversations that started before that time are ignored when resuming.
let RESETS: Record<string, number> = {};
try { RESETS = JSON.parse(Bun.env.RESETS || "{}"); } catch {}

// Previous conversations for this kid, fetched from ElevenLabs if an API key is set.
// done = she reached her goodbye and hung up herself (the end_call tool), so the interview is finished.
const XI = Bun.env.ELEVENLABS_API_KEY;
async function previa(token: string): Promise<{ text: string; done: boolean }> {
  if (!XI) return { text: "", done: false };
  try {
    const q = new URLSearchParams({ agent_id: AGENT_ID, page_size: "8" });
    q.append("dynamic_variable_params", `kid_id:eq:${token}`);
    const r = await fetch(`https://api.elevenlabs.io/v1/convai/conversations?${q}`, { headers: { "xi-api-key": XI } });
    if (!r.ok) return { text: "", done: false };
    const since = RESETS[token] || 0;
    const list = ((await r.json()).conversations ?? []).filter((c: any) => c.status === "done" && (c.call_duration_secs ?? 0) > 45 && (c.start_time_unix_secs ?? 0) > since).reverse();
    const parts: string[] = []; let done = false;
    for (const c of list) {
      const cr = await fetch(`https://api.elevenlabs.io/v1/convai/conversations/${c.conversation_id}`, { headers: { "xi-api-key": XI } });
      if (!cr.ok) continue;
      const d = await cr.json();
      if (d?.conversation_initiation_client_data?.dynamic_variables?.kid_id !== token) continue;
      const tr = d.transcript ?? [];
      if (tr.some((t: any) => (t.tool_calls ?? []).some((k: any) => k.tool_name === "end_call")) || /end_call/i.test(d?.metadata?.termination_reason ?? "")) done = true;
      parts.push(tr.filter((t: any) => t.message).map((t: any) => `${t.role === "agent" ? "IA" : "Estudiante"}: ${t.message}`).join("\n"));
    }
    const all = parts.join("\n---\n");
    return { text: all.length > 9000 ? "…" + all.slice(-9000) : all, done };
  } catch { return { text: "", done: false }; }
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
const headers = {"content-type":"text/html; charset=utf-8","x-robots-tag":"noindex, nofollow","referrer-policy":"no-referrer","cache-control":"no-store"};
const DIR = "/data/", UP = Bun.env.UP_KEY;
const ver = () => { try { return String(Math.round(Bun.file(DIR + "app.js").lastModified / 1000)); } catch { return "0"; } };
const TYPES: Record<string,string> = {css:"text/css; charset=utf-8",js:"text/javascript; charset=utf-8",webp:"image/webp",jpg:"image/jpeg",png:"image/png",svg:"image/svg+xml",ttf:"font/ttf",woff2:"font/woff2"};
const TPL = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#6723a1"><title>The Builders Camp · Tu historia</title>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="preload" href="/a/gebuk.ttf" as="font" type="font/ttf" crossorigin><link rel="stylesheet" href="/a/app.css?__V__"></head><body>
<main>
<section id="intro">
<img class="logo" src="/a/logo.svg" alt="The Builders Camp">
<h1><span class="name">__NOMBRE__,</span><span class="rest" id="rest">queremos contar tu historia.</span></h1>
<p class="lead" id="lead">Esta semana vas a conocer a gente que hace cosas muy interesantes y que quiere ayudar a personas como tú. Para que te conozcan, lo mejor que tienes es tu historia. La sacamos en una entrevista de voz de unos 15 minutos con una inteligencia artificial del equipo.</p>
<div id="foto" class="foto" hidden>
<div class="pf"><img id="pfimg" alt="Tu foto de perfil" hidden></div>
<div class="pfside">
<p>Sube una foto para tu perfil. La única regla: si alguien te conoce la próxima semana, tiene que reconocerte por la foto.</p>
<input type="file" id="pfin" accept="image/*" hidden>
<button id="pfbtn" class="main-btn small">Subir mi foto</button>
<p id="pfmsg" class="fine" role="status"></p>
</div>
</div>
<button id="more" class="end" hidden>Quiero seguir la entrevista</button>
<div class="how" id="how">
<p>Busca un lugar tranquilo y, si puedes, usa audífonos.</p>
<p>No hay respuestas correctas, y puedes saltarte cualquier pregunta.</p>
<p>El equipo escribe un perfil corto y tú lo apruebas o lo cambias antes de que se publique.</p>
<p class="fine">Se graba para poder escribir tu perfil. Este link es solo tuyo: no lo compartas.</p>
<label><input type="checkbox" id="c1"><span>Mi mamá, papá o adulto responsable sabe de esta entrevista y está de acuerdo.</span></label>
<label><input type="checkbox" id="c2"><span>Acepto que se grabe para escribir mi perfil. Nada se publica sin que yo lo apruebe.</span></label>
<button id="go" class="main-btn" disabled>Empezar la entrevista</button>
</div>
</section>
<section id="call">
<div class="top"><img class="logo" src="/a/logo.svg" alt="The Builders Camp"><button id="stop" class="end" hidden>Terminar</button></div>
<div class="blob" aria-hidden="true"></div>
<div id="status" class="state" role="status"></div>
<div id="sub" class="sub"></div>
<div id="log" class="log"></div>
<p id="done" class="done">Si se cortó antes de que se despidiera, sigue la entrevista y retomamos donde quedamos. Si ya se despidió, gracias: el equipo te va a mostrar el borrador de tu perfil antes de publicarlo.</p>
<button id="start" class="main-btn">Seguir la entrevista</button>
</section>
</main>
<script type="application/json" id="v">__JSON__</script>
<script type="module" src="/a/app.js?__V__"></script>
</body></html>
`;
const page = (nombre: string, vars: Record<string,string>, st: object) => TPL.replaceAll("__V__", ver()).replace("__NOMBRE__", esc(nombre)).replace("__JSON__", JSON.stringify({agent: AGENT_ID, vars, ...st}).replace(/</g, "\\u003c"));
const FOTOS = DIR + "fotos/";

// The door: a kid types the phone or email they applied with and is taken to their own page.
// Only salted hashes of those contacts are stored (priv/lookup.json); the contacts themselves never reach this server.
const DOOR = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#6723a1"><title>The Builders Camp · Tu historia</title>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="preload" href="/a/gebuk.ttf" as="font" type="font/ttf" crossorigin><link rel="stylesheet" href="/a/app.css?__V__"></head><body class="door">
<main>
<section id="intro">
<img class="logo" src="/a/logo.svg" alt="The Builders Camp">
<div id="ask">
<h1><span class="rest big">Queremos contar tu historia.</span></h1>
<p class="lead">Escribe el número de teléfono o el correo con el que postulaste al camp, y te llevamos a tu entrevista.</p>
<form id="f" autocomplete="on" novalidate>
<label class="field" for="q">Tu teléfono o tu correo</label>
<input id="q" name="q" type="text" inputmode="email" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="tel" enterkeyhint="go" placeholder="+56 9 1234 5678">
<p id="err" class="fine err" role="alert"></p>
<button id="in" class="main-btn" type="submit">Entrar</button>
</form>
</div>
<div id="hello" aria-live="polite"><span class="name" id="who"></span><span class="rest" id="wsub">te estábamos esperando.</span></div>
</section>
</main>
<script type="module" src="/a/entrar.js?__V__"></script>
</body></html>
`;
const PEPPER = Bun.env.PEPPER || "";
let LOOKUP: Record<string, string> = {};
const loadLookup = async () => { try { LOOKUP = await Bun.file(DIR + "priv/lookup.json").json(); } catch { LOOKUP = {}; } };
await loadLookup();
const hash = (s: string) => new Bun.CryptoHasher("sha256").update(PEPPER + s).digest("hex").slice(0, 24);
const find = (q: string) => { const s = q.trim().toLowerCase(); if (s.includes("@")) return LOOKUP[hash("e:" + s)]; const d = s.replace(/\D/g, ""); return d.length >= 8 ? LOOKUP[hash("t:" + d.slice(-8))] : undefined; };
// at most 8 tries per address every 10 minutes
const tries = new Map<string, number[]>();
const limited = (ip: string) => { const now = Date.now(), a = (tries.get(ip) || []).filter(t => now - t < 600_000); a.push(now); tries.set(ip, a); if (tries.size > 5000) tries.clear(); return a.length > 8; };
const shell = (body: string) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>The Builders Camp</title><style>body{margin:0;background:#6723a1;color:#fff8f1;font-family:system-ui,sans-serif;padding:48px 24px;line-height:1.5}h1{font-size:28px}p{color:#efdcff}</style></head><body>${body}</body></html>`;

const notFound = () => new Response(shell(`<p>The Builders Camp</p><h1>Este link no es válido.</h1><p class="muted">Revisa que lo hayas copiado completo, o pídele tu link personal al equipo del camp.</p>`), {status:404, headers});

Bun.serve({
  port: Number(Bun.env.PORT ?? 3000),
  async fetch(req) {
    const url = new URL(req.url);
    const am = url.pathname.match(/^\/(a|_up)\/([a-z0-9_-]{1,40}\.(css|js|webp|jpg|png|svg|ttf|woff2))$/);
    if (am && am[1] === "a") {
      const f = Bun.file(DIR + am[2]);
      if (!(await f.exists())) return new Response("not found", {status: 404});
      return new Response(f, {headers: {"content-type": TYPES[am[3]], "cache-control": /css|js/.test(am[3]) ? "public, max-age=300" : "public, max-age=604800"}});
    }
    if (url.pathname === "/_up/lookup.json" && req.method === "PUT" && UP && req.headers.get("x-key") === UP) {
      await Bun.write(DIR + "priv/lookup.json", await req.arrayBuffer()); await loadLookup();
      return new Response("ok " + Object.keys(LOOKUP).length);
    }
    if (url.pathname === "/") return new Response(DOOR.replaceAll("__V__", ver()), {headers});
    if (url.pathname === "/entrar" && req.method === "POST") {
      const ip = (req.headers.get("x-forwarded-for") || "?").split(",")[0].trim();
      if (limited(ip)) return new Response("{}", {status: 429});
      let q = ""; try { q = String((await req.json()).q ?? "").slice(0, 120); } catch {}
      const token = find(q), kid = token && KIDS[token];
      console.log(JSON.stringify({event:"door", found: !!kid, kid_id: kid ? token : undefined, at:new Date().toISOString()}));
      if (!kid) return new Response("{}", {status: 404});
      return Response.json({ url: "/k/" + token, nombre: kid.nombre });
    }
    if (am && req.method === "PUT" && UP && req.headers.get("x-key") === UP) {
      const buf = await req.arrayBuffer();
      if (buf.byteLength > 3_000_000) return new Response("too big", {status: 413});
      await Bun.write(DIR + am[2], buf);
      return new Response("ok " + buf.byteLength);
    }
    const m = url.pathname.match(/^\/k\/([A-Za-z0-9_-]{8,32})(\/consent|\/foto)?\/?$/);
    if (!m || !KIDS[m[1]]) return notFound();
    const vars = KIDS[m[1]];
    if (m[2] === "/foto") {
      // Profile photo: private to this link. The page shrinks it to a JPEG before sending.
      const f = Bun.file(FOTOS + m[1] + ".jpg");
      if (req.method === "GET") return (await f.exists()) ? new Response(f, {headers: {"content-type": "image/jpeg", "cache-control": "private, no-store"}}) : new Response("", {status: 404});
      if (req.method !== "POST") return notFound();
      const buf = new Uint8Array(await req.arrayBuffer());
      if (buf.length < 2000 || buf.length > 3_000_000 || buf[0] !== 0xff || buf[1] !== 0xd8) return new Response("bad image", {status: 400});
      await Bun.write(FOTOS + m[1] + ".jpg", buf);
      console.log(JSON.stringify({event:"foto", kid_id:m[1], bytes: buf.length, at:new Date().toISOString()}));
      return new Response("ok");
    }
    if (m[2]) {
      if (req.method !== "POST") return notFound();
      console.log(JSON.stringify({event:"consent", kid_id:m[1], at:new Date().toISOString()}));
      return new Response("ok");
    }
    const p = vars.conversacion_previa ? { text: vars.conversacion_previa, done: vars.estado === "listo" } : await previa(m[1]);
    const prev = p.text;
    const { estado, ...clean } = vars;
    const full = { ...clean, conversacion_previa: prev || "(ninguna: es la primera conversación)", saludo: prev ? saludoRetomar(vars.nombre, p.done) : saludoInicial(vars.nombre) };
    console.log(JSON.stringify({event:"open", kid_id:m[1], resumed: !!prev, at:new Date().toISOString()}));
    return new Response(page(vars.nombre, full, { prev: !!prev, done: p.done, foto: await Bun.file(FOTOS + m[1] + ".jpg").exists() }), {headers});
  },
});
console.log("ready", Object.keys(KIDS).length, "kids");
