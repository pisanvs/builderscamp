const $ = id => document.getElementById(id);

const f = $("f"), q = $("q"), err = $("err"), btn = $("in"), ask = $("ask");
const slot = document.createElement("div");
slot.className = "doorway";
slot.setAttribute("aria-hidden", "true");
slot.innerHTML = '<div class="door-leaf"><span class="door-handle"></span></div>';
ask.after(slot, f);
ask.querySelector(".lead").textContent = "Esta puerta se abre ingresando el teléfono o el correo con el que postulaste al camp.";
btn.textContent = "Abrir";
const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
const T = { fade: [.85, 1.4], swing: [.1, 1.35], name: 1.45, swap: 2.35 };

// Allow the frame capture script to inspect the transition at a fixed time.
const progress = (time, [start, end]) => Math.max(0, Math.min(1, (time - start) / (end - start)));
window.bcDoor = {
  T,
  seek(time) {
    slot.classList.add("scrubbing");
    slot.style.setProperty("--door-angle", (-88 * progress(time, T.swing)) + "deg");
    slot.style.setProperty("--door-opacity", 1 - progress(time, T.fade));
  },
};

const fail = (t, knock) => { err.textContent = t; btn.disabled = false; btn.textContent = "Abrir"; if (knock) { slot.classList.remove("nope"); void slot.offsetWidth; slot.classList.add("nope"); } q.focus(); };
f.onsubmit = async e => {
  e.preventDefault(); const v = q.value.trim(); err.textContent = "";
  if (v.replace(/\D/g, "").length < 8 && !v.includes("@")) return fail("Escribe tu número completo o tu correo.");
  btn.disabled = true; btn.textContent = "Abriendo…";
  try {
    const r = await fetch("/entrar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q: v }) });
    if (r.status === 429) return fail("Demasiados intentos. Espera unos minutos y prueba de nuevo.");
    if (!r.ok) return fail("La puerta no abre con ese teléfono o correo. Prueba con el otro, o pídele tu link al equipo del camp.", true);
    const d = await r.json(); q.blur(); $("who").textContent = d.nombre + ",";
    const k = still ? .3 : 1;
    document.body.classList.add("found");
    setTimeout(() => document.body.classList.add("named"), T.name * 1000 * k);
    // Fetch the interview while the door opens so the greeting stays in place during the swap.
    const next = fetch(d.url).then(r => r.ok ? r.text() : Promise.reject(r.status));
    setTimeout(async () => {
      try {
        const doc = new DOMParser().parseFromString(await next, "text/html"), neu = doc.querySelector("main"), data = doc.getElementById("v");
        if (!neu || !data) throw 0;
        const hello = $("hello"), hr = hello.getBoundingClientRect();
        Object.assign(hello.style, { position: "fixed", left: hr.left + "px", top: hr.top + "px", width: hr.width + "px", right: "auto", opacity: 1, transition: "opacity .9s" });
        document.body.append(hello); document.querySelector("main").replaceWith(document.adoptNode(neu)); document.body.append(document.adoptNode(data));
        history.replaceState(null, "", d.url); document.body.classList.remove("door", "found", "named");
        requestAnimationFrame(() => requestAnimationFrame(() => { hello.style.opacity = 0; })); setTimeout(() => hello.remove(), 1000);
        await import("./app.js?__V__");
      } catch (e) { console.error(e); location.href = d.url; }
    }, T.swap * 1000 * k);
  } catch { fail("No pudimos conectar. Revisa tu internet y prueba de nuevo."); }
};
