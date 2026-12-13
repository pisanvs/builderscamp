import { S, initScene } from "./scene.js?__V__";
const $ = id => document.getElementById(id);
let ok = false; try { ok = initScene($("gl"), "/a/"); } catch (e) { console.error(e); }
if (!ok) document.body.classList.add("nogl");
S.look = 1; // behind the door the camera already looks down at the city

// ---- the door in the void ----
// One 2D canvas draws the dark room over the live city: the void, the baked light (sim/door.c for the closed door,
// sim/open.c for twenty angles of it opening), the leaf as a real hinged slab in the simulation's own camera, and
// the hole it leaves, through which Santiago shows. Everything is a function of one clock, so it can be stepped.
const f = $("f"), q = $("q"), err = $("err"), btn = $("in"), ask = $("ask");
const slot = document.createElement("div"); slot.className = "doorway"; slot.setAttribute("aria-hidden", "true"); ask.after(slot, f);
ask.querySelector(".lead").textContent = "Esta puerta se abre ingresando el teléfono o el correo con el que postulaste al camp.";
btn.textContent = "Abrir";
const cv = document.createElement("canvas"); cv.id = "void"; cv.setAttribute("aria-hidden", "true"); document.querySelector(".veil").after(cv);
const g = cv.getContext("2d");
const img = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = "/a/" + src; });
const [glow, leafLight, sheet] = await Promise.all([img("glow.webp"), img("leaf.webp"), img("open.webp")]);

const X0 = -1.109, X1 = 1.109, Y1 = 2.6, FW = X1 - X0, FH = 4.8, EZ = 3.4, EY = 1, DW = .41, DH = 2, NF = 20, SW = 195, SH = 422;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), io = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, seg = (t, a, b) => clamp((t - a) / (b - a));
let t0 = null, manual = null, done = false, still = matchMedia("(prefers-reduced-motion:reduce)").matches;
const T = { fade: [.05, .9], swing: [.3, 2.7], zoom: [1.7, 3.5], name: 3.1, swap: 5.5 };

// The floor: boards running towards the door, laid out in the simulation's camera so their seams meet the light
// correctly. Drawn once per layout as a reflectance map; the room's light is multiplied by it every frame.
const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
let floor = null, floorKey = "";
function boards(vw, vh, d, P, ppm) {
  const c = document.createElement("canvas"); c.width = Math.round(vw * d); c.height = Math.round(vh * d);
  const x = c.getContext("2d"); x.setTransform(d, 0, 0, d, 0, 0);
  const fy = P(0, 0, 0)[1]; if (!(ppm > 1) || !(fy < vh)) return c;
  const zf = EZ * (1 - 1 / (1.2 + (vh - fy) / ppm)), BW = .1, n = Math.min(400, Math.ceil((vw / ppm + 1) / BW));
  const q4 = (xa, xb, za, zb, fill) => { x.beginPath(); [[xa, za], [xb, za], [xb, zb], [xa, zb]].forEach(([X, Z], i) => { const p = P(X, 0, Z); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }); x.closePath(); x.fillStyle = fill; x.fill(); };
  for (let i = -n; i < n; i++) { const xa = i * BW, xb = xa + BW; let z0 = -rnd(i) * 1.8, k = 0;
    while (z0 < zf && k < 40) { const z1 = z0 + 1.1 + rnd(i * 7.3 + k) * 1.2, v = .36 + .3 * rnd(i * 13.7 + k * 3.1), w = rnd(i * 5.1 + k * 9.7), za = Math.max(z0, 0), zb = Math.min(z1, zf);
      if (zb > za) { q4(xa - .002, xb + .002, za, zb, `rgb(${255 * v | 0},${(196 + 28 * w) * v | 0},${(132 + 36 * w) * v | 0})`);
        for (let m = 0; m < 4; m++) { const gx = xa + BW * (.1 + .8 * rnd(i * 3.3 + k * 17.9 + m)), gw = .003 + .006 * rnd(m + i + k * 2.2); q4(gx, gx + gw, za, zb, `rgba(70,38,14,${.1 + .16 * rnd(m * 4.1 + i * 1.7 + k)})`); }
        if (z1 < zf) q4(xa, xb, z1 - .003, z1 + .003, "rgba(26,15,8,.75)"); }
      z0 = z1; k++; }
    q4(xa - .0028, xa + .0028, 0, zf, "rgba(26,15,8,.8)"); }
  return c;
}

function draw(now) {
  if (done || !slot.isConnected) return;
  const t = manual ?? (t0 === null ? -1 : (now - t0) / 1000);
  const d = Math.min(devicePixelRatio || 1, 2), vw = innerWidth, vh = innerHeight;
  if (cv.width !== Math.round(vw * d) || cv.height !== Math.round(vh * d)) { cv.width = Math.round(vw * d); cv.height = Math.round(vh * d); }
  const r = slot.getBoundingClientRect(), ppm = r.width / (2 * DW), left = r.left - (-DW - X0) * ppm, top = r.top - (Y1 - DH) * ppm;
  // the simulation's camera: a point in the room -> the page
  const P = (X, Y, Z) => { const k = EZ / (EZ - Z); return [left + (X * k - X0) * ppm, top + (Y1 - (EY + (Y - EY) * k)) * ppm]; };
  const th = io(seg(t, ...T.swing)) * 86 * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
  // walking through: aim at the open side of the doorway, at eye height, and close in at a steady pace
  const zp = io(seg(t, ...T.zoom)), cx = r.left + r.width * .64, cy = r.top + r.height * .5, zmax = Math.max(vw / r.width, vh / r.height) * 1.9, zoom = Math.pow(zmax, zp);
  const leak = 1 - seg(t, ...T.fade);
  g.setTransform(d, 0, 0, d, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, vw, vh);
  cv.style.opacity = 1 - seg(zp, .6, .96);
  g.translate(cx, cy); g.scale(zoom, zoom); g.translate(-cx, -cy);
  g.fillStyle = "#03050a"; g.fillRect(cx - vw * 3, cy - vh * 3, vw * 6, vh * 6);
  const fk = [vw, vh, d, Math.round(left * 2), Math.round(top * 2), ppm].join(); if (fk !== floorKey) { floorKey = fk; floor = boards(vw, vh, d, P, ppm); }
  // what little the room itself gives the floor, so there is a floor before the door opens
  const [fx, fy] = P(0, 0, 0), amb = g.createRadialGradient(fx, fy, 0, fx, fy, 3.6 * ppm); amb.addColorStop(0, "rgb(30,25,23)"); amb.addColorStop(.45, "rgb(15,13,14)"); amb.addColorStop(1, "rgb(3,5,10)");
  g.fillStyle = amb; g.fillRect(cx - vw * 3, fy, vw * 6, vh * 3);
  // light in the room
  g.globalCompositeOperation = "lighter";
  if (glow && leak > 0) { g.globalAlpha = leak * .42; g.drawImage(glow, left, top, FW * ppm, FH * ppm); }
  if (sheet && th > 0) { const fi = NF * Math.pow(th * 180 / Math.PI / 80, 1 / 1.5) - 1, a = Math.floor(fi), w = fi - a;
    const put = (k, al) => { if (k < 0 || al <= 0) return; k = Math.min(k, NF - 1); g.globalAlpha = al * .72; g.drawImage(sheet, (k % 5) * SW + .5, (k / 5 | 0) * SH + .5, SW - 1, SH - 1, left, top, FW * ppm, FH * ppm); };
    put(a, 1 - w); put(a + 1, a + 1 > NF - 1 ? 0 : w); if (a >= NF - 1) put(NF - 1, 1); }
  g.globalAlpha = 1; g.globalCompositeOperation = "multiply"; g.drawImage(floor, 0, 0, vw, vh);
  g.globalCompositeOperation = "source-over";
  // casing, so the door reads as a door even in the dark
  const [ax, ay] = P(-DW - .075, DH + .075, 0), [bx, by] = P(DW + .075, 0, 0); g.fillStyle = "#0b0f18"; g.fillRect(ax, ay, bx - ax, by - ay);
  const [ox, oy] = P(-DW, DH, 0), [px, py] = P(DW, 0, 0);
  // the doorway is a hole onto the city...
  g.globalCompositeOperation = "destination-out"; g.fillRect(ox, oy, px - ox, py - oy); g.globalCompositeOperation = "source-over";
  // ...and the leaf, hinged on the left and swinging away from us, covers what it still covers
  const quad = (pts, fill) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = fill; g.fill(); };
  const L = (u, y, back = 0) => P(-DW + u * 2 * DW * c - back * s, y, -u * 2 * DW * s - back * c);
  const h0 = L(0, 0), h1 = L(0, DH), f0 = L(1, 0), f1 = L(1, DH);
  const face = g.createLinearGradient(h0[0], 0, f0[0], 0), dim = 1 - .55 * (th / 1.36); face.addColorStop(0, `rgb(${17 * dim | 0},${22 * dim | 0},${34 * dim | 0})`); face.addColorStop(1, `rgb(${13 * dim | 0},${17 * dim | 0},${27 * dim | 0})`);
  quad([h1, f1, f0, h0], face);
  g.strokeStyle = `rgba(239,233,221,${.11 * dim})`; g.lineWidth = 1;
  for (const [y0, y1] of [[1.06, 1.86], [.16, .92]]) { g.beginPath(); [[.15, y1], [.85, y1], [.85, y0], [.15, y0]].forEach(([u, y], i) => { const p = L(u, y); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.closePath(); g.stroke(); }
  const kn = L(.9, 1.0); g.fillStyle = `rgba(239,233,221,${.55 * dim + .1})`; g.beginPath(); g.arc(kn[0], kn[1], Math.max(1.6, ppm * .018), 0, 7); g.fill();
  if (leafLight && leak > 0) { g.globalCompositeOperation = "lighter"; g.globalAlpha = leak * .7; g.drawImage(leafLight, ox, oy, px - ox, py - oy); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; }
  // the door's edge catches the light from the other side as soon as it leaves the frame
  if (th > .004) { const e0 = L(1, 0, .04), e1 = L(1, DH, .04), lit = clamp(th * 6) * (1 - .6 * seg(th, .5, 1.5)); quad([f1, e1, e0, f0], `rgba(255,${186 + 20 * lit | 0},${118 + 30 * lit | 0},${.2 + .6 * lit})`);
    g.globalCompositeOperation = "lighter"; g.shadowColor = "rgba(255,180,110,.8)"; g.shadowBlur = 9 * lit; g.strokeStyle = `rgba(255,200,140,${.3 * lit})`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(f1[0], f1[1]); g.lineTo(f0[0], f0[1]); g.stroke(); g.shadowBlur = 0; g.globalCompositeOperation = "source-over"; }
  // closed: the line of light under the door
  if (leak > 0) { const [lx, ly] = P(-DW, .012, 0), [rx, ry] = P(DW, 0, 0); g.globalCompositeOperation = "lighter"; g.shadowColor = "rgba(255,196,130,.8)"; g.shadowBlur = 5; g.fillStyle = `rgba(255,226,190,${.6 * leak})`; g.fillRect(lx, ly - .5, rx - lx, Math.max(1.4, ry - ly)); g.shadowBlur = 0; g.globalCompositeOperation = "source-over"; }
  if (!done) requestAnimationFrame(draw);
}
requestAnimationFrame(now => { draw(now); document.body.classList.add("ready"); });
window.bcDoor = { seek: t => { manual = t; }, T };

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
    const k = still ? .3 : 1; if (still) for (const key of ["fade", "swing", "zoom"]) T[key] = T[key].map(x => x * k);
    document.body.classList.add("found"); t0 = performance.now();
    setTimeout(() => { document.body.classList.add("named"); S.look = 0; }, T.name * 1000 * k);
    // No page load: their page is fetched and swapped in under the same running sky, and the name stays where it is.
    const next = fetch(d.url).then(r => r.ok ? r.text() : Promise.reject(r.status));
    setTimeout(async () => {
      try {
        const doc = new DOMParser().parseFromString(await next, "text/html"), neu = doc.querySelector("main"), data = doc.getElementById("v");
        if (!neu || !data) throw 0;
        const hello = $("hello"), hr = hello.getBoundingClientRect();
        Object.assign(hello.style, { position: "fixed", left: hr.left + "px", top: hr.top + "px", width: hr.width + "px", right: "auto", opacity: 1, transition: "opacity .9s" });
        document.body.append(hello); document.querySelector("main").replaceWith(document.adoptNode(neu)); document.body.append(document.adoptNode(data));
        done = true; cv.remove();
        history.replaceState(null, "", d.url); document.body.className = document.body.classList.contains("nogl") ? "nogl" : "";
        requestAnimationFrame(() => requestAnimationFrame(() => { hello.style.opacity = 0; })); setTimeout(() => hello.remove(), 1000);
        await import("./app.js?__V__");
      } catch (e) { console.error(e); location.href = d.url; }
    }, T.swap * 1000 * k);
  } catch { fail("No pudimos conectar. Revisa tu internet y prueba de nuevo."); }
};
