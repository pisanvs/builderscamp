// Night flight over Santiago: one WebGL scene. Exports targets the page sets; everything eases toward them.
import * as T from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js";
export const S = { out: 0, inn: 0, lean: 0, on: 0, call: 0, lo: 0, mid: 0, hi: 0, kick: 0, curious: 0, look: 0, ok: false };
const cur = { out: 0, inn: 0, lean: 0, on: 0, call: 0, lo: 0, mid: 0, hi: 0, look: 0 };
const NOISE = `vec4 pm(vec4 x){return mod(((x*34.)+1.)*x,289.);}vec4 ti(vec4 r){return 1.79284291400159-.85373472095314*r;}
float sn(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);vec3 i=floor(v+dot(v,C.yyy)),x0=v-i+dot(i,C.xxx),g=step(x0.yzx,x0.xyz),l=1.-g,i1=min(g.xyz,l.zxy),i2=max(g.xyz,l.zxy),x1=x0-i1+C.xxx,x2=x0-i2+C.yyy,x3=x0-D.yyy;i=mod(i,289.);
vec4 p=pm(pm(pm(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));float n_=1./7.;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z),x_=floor(j*ns.z),y_=floor(j-7.*x_),x=x_*ns.x+ns.yyyy,y=y_*ns.x+ns.yyyy,h=1.-abs(x)-abs(y),b0=vec4(x.xy,y.xy),b1=vec4(x.zw,y.zw),s0=floor(b0)*2.+1.,s1=floor(b1)*2.+1.,sh=-step(h,vec4(0.)),a0=b0.xzyw+s0.xzyw*sh.xxyy,a1=b1.xzyw+s1.xzyw*sh.zzww;
vec3 p0=vec3(a0.xy,h.x),p1=vec3(a0.zw,h.y),p2=vec3(a1.xy,h.z),p3=vec3(a1.zw,h.w);vec4 nr=ti(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=nr.x;p1*=nr.y;p2*=nr.z;p3*=nr.w;
vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}`;

let started = false;
export function initScene(canvas, base) {
  if (started) return true; // the door hands the running scene over to the personal page
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" }); } catch { return false; }
  if (!renderer.capabilities.isWebGL2) return false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(58, 1, 1, 3000), H = 46, D = 760, wide = canvas.clientWidth > canvas.clientHeight, W = wide ? 2200 : 1000;
  cam.position.set(0, H, 0); cam.rotation.order = "YXZ";
  const tex = n => { const t = new T.TextureLoader().load(base + n); t.colorSpace = T.SRGBColorSpace; return t; };
  let rnd = 11; const R = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;

  // sky dome: night gradient, violet haze on the horizon, dark land below
  const dome = new T.Mesh(new T.SphereGeometry(2000, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthTest: false, depthWrite: false,
    vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 d;void main(){float y=normalize(d).y;vec3 top=vec3(.016,.036,.07),mid=vec3(.05,.085,.14),hz=vec3(.17,.16,.27),vio=vec3(.30,.15,.44),gr=vec3(.018,.022,.04);
      vec3 c=mix(mid,top,smoothstep(.08,.7,y));c=mix(hz,c,smoothstep(0.,.2,y));c+=vio*exp(-abs(y)*22.)*.42;c=mix(gr,c,smoothstep(-.07,.0,y));gl_FragColor=vec4(c,1.);}` }));
  dome.renderOrder = 0; scene.add(dome);

  // stars
  { const n = 500, p = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = R() * 6.283, e = .06 + R() ** 1.5 * 1.3, r = 1800; p.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], i * 3); s[i] = .5 + R() * 1.6; }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("s", new T.BufferAttribute(s, 1));
    const m = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, uniforms: { px: { value: 1 } },
      vertexShader: `attribute float s;uniform float px;varying float a;void main(){a=s;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=s*px;}`,
      fragmentShader: `varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.85,.88,1.)*smoothstep(.5,.05,d)*a*.42,1.);}` });
    const st = new T.Points(g, m); st.renderOrder = 1; st.frustumCulled = false; scene.add(st); scene.userData.stars = m; }

  // cordillera + far skyline (painted layers, far away, never reached)
  const board = (file, w, h, y, z, order, op) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex(file), transparent: true, depthTest: false, depthWrite: false, opacity: op }));
    m.position.set(0, y + h / 2, z); m.renderOrder = order; scene.add(m); return m; };
  const mtn = board("mtn.webp", 4500, 1500 * 146 / 1344, -6, -1150, 2, 1); mtn.material.map.wrapS = T.MirroredRepeatWrapping; mtn.material.map.repeat.x = 3; mtn.material.map.offset.x = -1;
  const sky = board("sky.webp", 1150, 1150 * 175 / 1344, -62, -900, 3, .95);

  // city: ~46k lights on a wrapping tile, flown over forever
  const N = wide ? 100000 : 46000, pos = new Float32Array(N * 3), col = new Float32Array(N * 4), ph = new Float32Array(N);
  const xs = [], zs = []; for (let x = -W / 2; x < W / 2; x += 14 + R() * 22) xs.push(x); for (let z = 0; z < D; z += 14 + R() * 22) zs.push(z);
  const dark = (x, z) => Math.sin(x * .011 + 1.3) * Math.sin(z * 6.283 / D * 2 + .7) + Math.sin(x * .023 + z * 6.283 / D * 3) * .45;
  const road = z => Math.sin(z * 6.283 / D) * 150 + Math.sin(z * 6.283 / D * 3 + 1) * 40, road2 = z => -220 + Math.sin(z * 6.283 / D * 2 + 2) * 90, road3 = z => (R() < .5 ? 560 : -700) + Math.sin(z * 6.283 / D * 2 + 4) * 110;
  for (let i = 0; i < N; i++) {
    let x, z, b = 1, k = R(), hw = false;
    if (k < .5) { if (R() < .5) { x = xs[R() * xs.length | 0] + (R() - .5) * 1.2; z = R() * D; } else { z = zs[R() * zs.length | 0] + (R() - .5) * 1.2; x = (R() - .5) * W; } }
    else if (k < .86) { x = (R() - .5) * W; z = R() * D; b = .55; }
    else { z = R() * D; x = (wide && R() < .45 ? road3(z) : R() < .6 ? road(z) : road2(z)) + (R() - .5) * 5; b = 1.5; hw = true; }
    if (!hw && dark(x, z) > .62 && R() < .93) { i--; continue; }
    pos.set([x, 0, z], i * 3);
    const t = R(), c = t < .82 ? [1, .66 + R() * .12, .30 + R() * .1] : t < .94 ? [1, .93, .82] : t < .98 ? [.55, .95, .85] : [1, .3, .25];
    col.set([c[0] * b, c[1] * b, c[2] * b, (hw ? 1.25 : .7 + R() * .8)], i * 4); ph[i] = R() * 6.283;
  }
  const cg = new T.BufferGeometry(); cg.setAttribute("position", new T.BufferAttribute(pos, 3)); cg.setAttribute("c", new T.BufferAttribute(col, 4)); cg.setAttribute("ph", new T.BufferAttribute(ph, 1));
  const cm = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { tr: { value: 0 }, dr: { value: 0 }, t: { value: 0 }, px: { value: 600 }, D: { value: D }, W: { value: W }, pu: { value: 0 }, oc: { value: new T.Vector2(0, -40) } },
    vertexShader: `attribute vec4 c;attribute float ph;uniform float tr,dr,t,px,D,W,pu;uniform vec2 oc;varying vec4 v;
      void main(){vec3 p=position;p.z=mod(p.z+tr,D)-D+40.;p.x=mod(p.x+dr+W*.5,W)-W*.5;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float d=-mv.z;
      float rr=length(p.xz-oc);float wv=pu*(exp(-rr*rr/5200.)*1.6+.5*exp(-abs(rr-mod(t*90.,420.))/14.)*exp(-rr/260.));float s=c.a*px/d*(1.+wv*.5);gl_PointSize=clamp(s*2.6,1.5,24.);float f=smoothstep(D-40.,D*.5,d)*smoothstep(18.,70.,d)*smoothstep(W*.5,W*.38,abs(p.x));
      v=vec4(c.rgb*(1.+wv*1.4),f*min(1.,s*.9+.25)*(.82+.18*sin(t*1.7+ph)));}`,
    fragmentShader: `varying vec4 v;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*9.)+.16*exp(-d*d*2.2);a*=smoothstep(1.,.7,d);gl_FragColor=vec4(v.rgb*a*v.a,1.);}` });
  const city = new T.Points(cg, cm); city.frustumCulled = false; city.renderOrder = 4; scene.add(city);

  // thin clouds drifting past at altitude
  const cl = [], ct = tex("clouds.webp");
  for (let i = 0; i < 5; i++) { const m = new T.Mesh(new T.PlaneGeometry(330, 140), new T.MeshBasicMaterial({ map: ct, transparent: true, depthTest: false, depthWrite: false, opacity: 0 }));
    m.userData = { z: R() * 620, x: (R() - .5) * 420, y: 30 + R() * 55, o: .22 + R() * .3 }; m.renderOrder = 5; scene.add(m); cl.push(m); }

  // the listener: a faceted dark stone lit from below by the city, shape driven by the two voices
  const om = new T.ShaderMaterial({ transparent: true, uniforms: { t: { value: 0 }, O: { value: 0 }, I: { value: 0 }, L: { value: 0 }, N: { value: 0 }, B: { value: 0 }, M: { value: 0 }, Hh: { value: 0 }, ft: { value: 0 }, an: { value: 0 }, toCam: { value: new T.Vector3(0, 0, 1) } },
    vertexShader: NOISE + `uniform float t,O,L,I,B,M,Hh,ft,an;uniform vec3 toCam;varying vec3 w;varying float g;
      void main(){vec3 n=normalize(position);float a=an,c=cos(a),s=sin(a);vec3 q=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);
      float lo=sn(q*1.05+vec3(0.,t*.10,4.)),hi=sn(q*2.7+vec3(ft*.55,-ft*.4,ft*.3)+M*.6),sp=sn(q*5.5+vec3(-ft*1.3,ft*1.1,ft*.9));g=hi+sp*Hh;
      float tw=max(dot(n,toCam),0.);float d=lo*.30+hi*.035+O*.05+O*.12*sin(t*9.-tw*8.)*(.3+tw)+L*.30*tw*tw*tw-L*.05+I*.13*sin(t*11.-tw*9.)*(.3+tw);
      vec4 wp=modelMatrix*vec4(n*(1.+d),1.);w=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}`,
    fragmentShader: `uniform float O,N,L,I,Hh;varying vec3 w;varying float g;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){vec3 n=normalize(cross(dFdx(w),dFdy(w))),V=normalize(cameraPosition-w);if(dot(n,V)<0.)n=-n;
      vec3 amber=vec3(1.,.62,.28),lil=vec3(.78,.49,1.),base=vec3(.045,.035,.085);
      vec3 col=base+amber*pow(max(-n.y,0.),1.4)*.85+vec3(.30,.26,.55)*max(n.y,0.)*.30;
      vec3 r=reflect(-V,n);vec3 env=r.y<0.?amber*(.25+.9*step(.72,h(floor(r.xz/max(-r.y,.05)*5.))))*smoothstep(0.,-.25,r.y):mix(vec3(.15,.13,.28),vec3(.02,.04,.08),smoothstep(0.,.6,r.y));
      float f=pow(1.-max(dot(n,V),0.),3.);col=mix(col,env,.22+.6*f)+lil*f*.22;
      col+=vec3(1.,.82,.6)*O*.42*smoothstep(-.2,.8,g)+lil*(L*.05+I*.55*f+I*.12);
      gl_FragColor=vec4(col*(.25+.75*N),1.);}` });
  const obj = new T.Mesh(new T.IcosahedronGeometry(1, 9), om); obj.scale.setScalar(4.4); obj.renderOrder = 9; obj.frustumCulled = false; scene.add(obj);

  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 1.6);
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { renderer.setPixelRatio(d); renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < .8 ? 58 : 42; cam.updateProjectionMatrix();
      const px = h * d / (2 * Math.tan(cam.fov * Math.PI / 360)); cm.uniforms.px.value = px; scene.userData.stars.uniforms.px.value = d * 1.5; } };
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let last = performance.now(), t = 0, travel = 0, ft = 0, an = 0, cq = 0, cph = 0;
  const sp = { rz: 0, vz: 0, x: 0, vx: 0, y: 0, vy: 0, s: 0, vs: 0 }, rr = () => Math.random() * 2 - 1;
  const k = (a, b, s) => a + (b - a) * s, ease = x => x * x * (3 - 2 * x);
  const frame = now => {
    requestAnimationFrame(frame); if (document.hidden) { last = now; return; }
    const dt = Math.min(.05, (now - last) / 1000); last = now; size(); t += dt;
    cur.out = k(cur.out, S.out, S.out > cur.out ? .16 : .06); for (const b of ['lo', 'mid', 'hi']) cur[b] = k(cur[b], S[b], S[b] > cur[b] ? .16 : .06); cur.inn = k(cur.inn, S.inn, .2); cur.lean = k(cur.lean, S.lean, .04); cur.on = k(cur.on, S.on, .035);
    cur.call = Math.max(0, Math.min(1, cur.call + (S.call > cur.call ? dt / 3.2 : -dt / 3.2))); const c = ease(cur.call);
    travel += dt * (still ? 2 : 9 + 6 * c); const drift = Math.sin(t * .045) * 70;
    cm.uniforms.tr.value = travel; cm.uniforms.dr.value = drift; cm.uniforms.t.value = t;
    cur.look = S.look > cur.look ? S.look : Math.max(S.look, cur.look - dt / 2.6); cam.rotation.x = k(.33, -.105, Math.max(c, ease(cur.look))) + Math.sin(t * .21) * .006; cam.rotation.z = Math.sin(t * .11) * .022; cam.rotation.y = Math.sin(t * .07) * .03;
    cam.position.x = Math.sin(t * .09) * 5; cam.position.y = H + Math.sin(t * .17) * 1.2;
    mtn.position.x = -drift * .22; sky.position.x = -drift * .5 + 150;
    for (const m of cl) { const u = m.userData, z = (u.z + travel * 1.6) % 620; m.position.set(u.x - drift * .8, u.y, -620 + z); m.material.opacity = u.o * Math.min(1, z / 150) * Math.min(1, (620 - z) / 90); }
    // springs: a start-of-reply kick and the voice itself push the stone; it settles on its own, never the same way twice
    if (S.kick) { S.kick = 0; sp.vz += (Math.random() < .5 ? -1 : 1) * (2.5 + Math.random() * 2); sp.vx += rr() * 4; sp.vy += 4 + Math.random() * 2.5; sp.vs += 1.1; }
    const push = cur.out * 6 + cur.inn * 8; sp.vz += rr() * push * dt; sp.vx += rr() * push * dt * 1.6; sp.vy += rr() * push * dt * 1.3; sp.vs += (cur.out * .4 - sp.s * .5) * 6 * dt;
    // asking a question: tilt and drift from side to side, like a head cocked in curiosity
    cq = k(cq, S.curious, .05); cph += dt * 5.2 * (cq > .02 ? 1 : 0); if (cq < .02) cph = 0; const sway = Math.sin(cph) * cq, tg = { rz: -sway * .30, x: sway * 1.5, y: Math.abs(Math.cos(cph)) * cq * .35, s: 0 };
    for (const [p, v, kk, cc] of [['rz', 'vz', 150, 7], ['x', 'vx', 110, 6.5], ['y', 'vy', 130, 7], ['s', 'vs', 170, 9]]) { sp[v] += (-kk * (sp[p] - tg[p]) - cc * sp[v]) * dt; sp[p] += sp[v] * dt; }
    const hop = sp.y;
    ft += dt * (1 + 1.1 * cur.out + 1.2 * cur.inn); an += dt * (.11 + .45 * cur.out + .4 * cur.inn);
    const oy = k(H + 70, H + (wide ? 3 : 7.6) - cur.lean * 1.1 + cur.out * .5 + hop, c), oz = -40 + cur.lean * 5 + cur.inn * 3.5;
    obj.scale.setScalar((wide ? 3.3 : 4.4) * (1 + .07 * cur.out + .06 * cur.inn + sp.s * .35)); obj.rotation.z = sp.rz; obj.rotation.x = cur.lean * .18 + cur.inn * .15;
    obj.visible = c > .01; obj.position.set(cam.position.x * .6 + Math.sin(t * .4) * .5 + sp.x, oy + Math.sin(t * .8) * .45, oz);
    const u = om.uniforms; u.ft.value = ft; u.an.value = an; u.B.value = cur.lo; u.M.value = cur.mid; u.Hh.value = cur.hi; cm.uniforms.pu.value = cur.out * .7; cm.uniforms.oc.value.set(obj.position.x, obj.position.z - 60); u.t.value = t; u.O.value = cur.out; u.I.value = cur.inn; u.L.value = cur.lean; u.N.value = cur.on;
    u.toCam.value.copy(cam.position).sub(obj.position).normalize();
    renderer.render(scene, cam);
  };
  requestAnimationFrame(frame); S.ok = true; started = true; return true;
}
