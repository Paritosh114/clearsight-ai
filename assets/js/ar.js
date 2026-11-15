/* ============================================================
   ClearSight AI — Full 3D Eye Experience
   Whole coloured eyeball (Three.js) · finger-rotate · pinch-zoom OPENS the
   eye to reveal the retina inside · labels sit OUTSIDE with leader lines ·
   resizable life-size AR.
   ============================================================ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const haptic = (ms = 8) => { try { const ua = navigator.userActivation; if (navigator.vibrate && (!ua || ua.isActive)) navigator.vibrate(ms); } catch (e) {} };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SVGNS = "http://www.w3.org/2000/svg";

/* ---------- Scene manager ---------- */
const scenes = $$(".scene");
const progress = $("#progress");
let threeReady = false, threeLoading = false;
function showScene(id) {
  scenes.forEach((s) => s.classList.toggle("active", s.id === id));
  const a = $("#" + id);
  if (a) { progress.style.setProperty("--p", (parseInt(a.dataset.step || "0", 10) / 6) * 100 + "%"); a.scrollTop = 0; }
  if (id === "s-explore") { if (!threeReady && !threeLoading) initThree(); else requestAnimationFrame(resizeThree); }
}
$$("[data-go]").forEach((b) => b.addEventListener("click", () => { haptic(); showScene(b.dataset.go); }));
$("#startBtn").addEventListener("click", () => { haptic(); showScene("s-explore"); });
$("#coachClose").addEventListener("click", () => { haptic(); $("#coach").classList.add("hide"); });

/* ---------- Narration ---------- */
let audioOn = false; const synth = window.speechSynthesis;
function narrate(t) { if (!synth) return; try { synth.cancel(); const u = new SpeechSynthesisUtterance(t); u.rate = 0.98; u.lang = "en-GB"; synth.speak(u); } catch (e) {} }
$("#audioToggle").addEventListener("click", function () {
  audioOn = !audioOn; this.classList.toggle("on", audioOn);
  this.querySelector("use").setAttribute("href", audioOn ? "#i-audio-on" : "#i-audio-off");
  this.setAttribute("aria-label", audioOn ? "Turn narration off" : "Turn narration on");
  if (!audioOn && synth) synth.cancel(); else narrate("Narration on.");
});

/* ============================================================
   FULL 3D EYE (Three.js)
   ============================================================ */
/* Exterior parts — each gets a fixed "slot" direction so its label sits
   OUTSIDE the eyeball silhouette, joined to the part by a thin leader line. */
const EXT = {
  cornea: { pos: [0, 0.04, 1.16], slot: [0, -1], tag: "Cornea", name: "The Cornea", desc: "The clear, domed front window of the eye. It bends incoming light and shields the structures inside." },
  iris:   { pos: [0.52, 0.34, 0.82], slot: [0.92, -0.5], tag: "Iris", name: "The Iris", desc: "The coloured ring that controls how much light enters by changing the size of the pupil." },
  pupil:  { pos: [-0.3, -0.26, 0.96], slot: [-0.92, -0.5], tag: "Pupil", name: "The Pupil", desc: "The dark opening at the centre of the iris that lets light pass through to the retina." },
  sclera: { pos: [0.72, -0.5, 0.42], slot: [0.92, 0.6], tag: "Sclera", name: "The Sclera", desc: "The tough white outer wall that protects the eye and holds its round shape." },
  optic:  { pos: [-0.18, -0.12, -1.3], slot: [-0.92, 0.6], tag: "Optic Nerve", name: "The Optic Nerve", desc: "The cable at the back that carries the retina's signals to the brain, where they become the images you see." }
};
const INFO = Object.assign({}, EXT, {
  retina: { tag: "Retina", name: "The Retina", desc: "The light-sensitive layer lining the back of the eye. This is where diabetic retinopathy develops — and where ClearSight AI looks for the earliest signs." }
});

let THREE, renderer, scene, camera, controls, eye;
let sclera, iris, pupil, cornea, lens, retina, nerve, nerveCap;
let labelEls = {}, leaderEls = {}, anchorVecs = {}, leaderSvg;
let _v, _n, _c, _right, _edge;
let idleT = 0, reveal = 0, retinaShown = false, tween = null, lastInside = null;
const DEFCAM = { x: 0.3, y: 0.2, z: 6.0 }, DIST = { min: 1.5, max: 8.2 };
const REVEAL = { start: 3.8, full: 2.3 }; // camera distance → how "open" the eye is

function cvs(n) { const c = document.createElement("canvas"); c.width = c.height = n; return c; }

function texIris() {
  const c = cvs(512), x = c.getContext("2d"), cx = 256, cy = 256;
  const bg = x.createRadialGradient(cx, cy, 22, cx, cy, 256);
  bg.addColorStop(0, "#05090b"); bg.addColorStop(0.17, "#0b1d26");
  bg.addColorStop(0.23, "#2a6f6b"); bg.addColorStop(0.44, "#3f9f8e"); bg.addColorStop(0.62, "#357f86");
  bg.addColorStop(0.82, "#1b5566"); bg.addColorStop(1, "#0c2b35");
  x.fillStyle = bg; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 520; i++) { const a = (i / 520) * Math.PI * 2;
    const warm = Math.random() < 0.14;
    const col = warm ? [150 + Math.random() * 70, 110 + Math.random() * 50, 60 + Math.random() * 40]
                     : [70 + Math.random() * 80, 150 + Math.random() * 70, 150 + Math.random() * 60];
    x.strokeStyle = `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${0.04 + Math.random() * 0.17})`;
    x.lineWidth = 0.5 + Math.random() * 1.1; x.beginPath(); x.moveTo(cx + Math.cos(a) * 54, cy + Math.sin(a) * 54);
    const steps = 3 + (Math.random() * 3 | 0); let r = 54, px = cx + Math.cos(a) * 54, py = cy + Math.sin(a) * 54;
    for (let k = 0; k < steps; k++) { r += (230 - 54) / steps; const aa = a + (Math.random() - 0.5) * 0.18; px = cx + Math.cos(aa) * r; py = cy + Math.sin(aa) * r; x.lineTo(px, py); }
    x.stroke(); }
  x.strokeStyle = "rgba(10,26,30,.5)"; x.lineWidth = 8; x.beginPath(); x.arc(cx, cy, 92, 0, 7); x.stroke(); // collarette
  x.strokeStyle = "rgba(5,14,18,.92)"; x.lineWidth = 26; x.beginPath(); x.arc(cx, cy, 242, 0, 7); x.stroke(); // limbal ring
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function texIrisBump() {
  const c = cvs(512), x = c.getContext("2d"), cx = 256, cy = 256;
  x.fillStyle = "#808080"; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 520; i++) { const a = (i / 520) * Math.PI * 2;
    x.strokeStyle = `rgba(255,255,255,${0.1 + Math.random() * 0.3})`; x.lineWidth = 0.6 + Math.random() * 1.4;
    x.beginPath(); x.moveTo(cx + Math.cos(a) * 56, cy + Math.sin(a) * 56);
    const r2 = 230 * (0.64 + Math.random() * 0.32); x.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); x.stroke(); }
  return new THREE.CanvasTexture(c);
}
function texSclera(bump) {
  const W = 2048, c = cvs(W), x = c.getContext("2d");
  if (bump) { x.fillStyle = "#808080"; x.fillRect(0, 0, W, W); }
  else {
    // warm porcelain base with soft radial shading toward the rim
    const g = x.createRadialGradient(W / 2, W / 2, 180, W / 2, W / 2, W * 0.64);
    g.addColorStop(0, "#fdfcf8"); g.addColorStop(0.55, "#f5ece1"); g.addColorStop(0.85, "#ecdbce"); g.addColorStop(1, "#dcc4b6");
    x.fillStyle = g; x.fillRect(0, 0, W, W);
    // cool tint up top, warm shadow at the base — gives the white some life
    const t = x.createLinearGradient(0, 0, 0, W);
    t.addColorStop(0, "rgba(206,221,235,0.22)"); t.addColorStop(0.5, "rgba(255,255,255,0)"); t.addColorStop(1, "rgba(226,205,192,0.3)");
    x.fillStyle = t; x.fillRect(0, 0, W, W);
    // subtle mottling so it isn't a flat fill
    for (let i = 0; i < 900; i++) {
      const r = 6 + Math.random() * 26;
      x.fillStyle = `rgba(${210 + Math.random() * 40 | 0},${196 + Math.random() * 40 | 0},${184 + Math.random() * 40 | 0},${0.015 + Math.random() * 0.03})`;
      x.beginPath(); x.arc(Math.random() * W, Math.random() * W, r, 0, 7); x.fill();
    }
  }
  // organic, branching conjunctival vessels that creep in from the sides and thin toward the front
  function vessel(x0, y0, ang, len, w, d) {
    if (d <= 0 || len < 12) return;
    const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
    x.lineWidth = Math.max(0.4, w);
    x.lineCap = "round";
    x.strokeStyle = bump
      ? `rgba(255,255,255,${0.06 + 0.12 * (w / 5)})`
      : `rgba(${168 + Math.random() * 44 | 0},${34 + Math.random() * 30 | 0},${30 + Math.random() * 24 | 0},${0.04 + 0.2 * (w / 5)})`;
    x.beginPath(); x.moveTo(x0, y0);
    const mx = (x0 + x1) / 2 + (Math.random() - 0.5) * len * 0.55, my = (y0 + y1) / 2 + (Math.random() - 0.5) * len * 0.55;
    x.quadraticCurveTo(mx, my, x1, y1); x.stroke();
    vessel(x1, y1, ang + (Math.random() - 0.5) * 0.7, len * 0.8, w * 0.72, d - 1);
    if (Math.random() < 0.6) vessel(x1, y1, ang + (Math.random() - 0.5) * 1.15, len * 0.62, w * 0.6, d - 1);
  }
  for (let i = 0; i < 18; i++) {
    const side = i % 2 ? 1 : -1;
    const sx = side > 0 ? W - 8 : 8, sy = Math.random() * W;
    const ang = side > 0 ? Math.PI + (Math.random() - 0.5) * 1.0 : (Math.random() - 0.5) * 1.0;
    vessel(sx, sy, ang, 130 + Math.random() * 150, 3.2 + Math.random() * 2.2, 5);
  }
  // faint limbal shadow ring where the sclera meets the cornea/iris
  if (!bump) { x.strokeStyle = "rgba(120,92,80,0.1)"; x.lineWidth = 46; x.beginPath(); x.arc(W / 2, W / 2, W * 0.2, 0, 7); x.stroke(); }
  const tex = new THREE.CanvasTexture(c); if (!bump) tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; return tex;
}
function texRetina() {
  const c = cvs(1024), x = c.getContext("2d");
  const g = x.createRadialGradient(512, 512, 90, 512, 512, 640);
  g.addColorStop(0, "#df7a40"); g.addColorStop(0.5, "#b84a20"); g.addColorStop(1, "#6f2410");
  x.fillStyle = g; x.fillRect(0, 0, 1024, 1024);
  const disc = [640, 512];
  // branching vessel tree from the optic disc
  x.strokeStyle = "rgba(120,22,12,.78)"; x.lineCap = "round";
  function branch(x0, y0, ang, len, w, d) {
    if (d <= 0 || len < 10) return;
    const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
    x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0);
    const mx = (x0 + x1) / 2 + (Math.random() - 0.5) * len * 0.5, my = (y0 + y1) / 2 + (Math.random() - 0.5) * len * 0.5;
    x.quadraticCurveTo(mx, my, x1, y1); x.stroke();
    branch(x1, y1, ang + (Math.random() - 0.5) * 0.8, len * 0.78, w * 0.72, d - 1);
    if (Math.random() < 0.72) branch(x1, y1, ang + (Math.random() - 0.5) * 1.3, len * 0.6, w * 0.6, d - 1);
  }
  for (let i = 0; i < 9; i++) branch(disc[0], disc[1], (i / 9) * Math.PI * 2, 150, 9, 4);
  // optic disc (bright) + macula (dark), the two landmarks
  const dg = x.createRadialGradient(disc[0], disc[1], 2, disc[0], disc[1], 62); dg.addColorStop(0, "#f7d78c"); dg.addColorStop(0.6, "#e2a84e"); dg.addColorStop(1, "rgba(180,74,32,0)"); x.fillStyle = dg; x.beginPath(); x.arc(disc[0], disc[1], 62, 0, 7); x.fill();
  const mg = x.createRadialGradient(360, 512, 4, 360, 512, 120); mg.addColorStop(0, "#571608"); mg.addColorStop(1, "rgba(111,36,16,0)"); x.fillStyle = mg; x.beginPath(); x.arc(360, 512, 120, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

async function initThree() {
  threeLoading = true; const loader = $("#eyeLoader");
  try {
    THREE = await import("three");
    const { OrbitControls } = await import("three/addons/controls/OrbitControls.js");
    const { RoomEnvironment } = await import("three/addons/environments/RoomEnvironment.js");

    const canvas = $("#eyeCanvas");
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;

    scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(DEFCAM.x, DEFCAM.y, DEFCAM.z);

    scene.add(new THREE.AmbientLight(0xffffff, 0.3));
    const key = new THREE.DirectionalLight(0xfff2dc, 1.5); key.position.set(3, 4, 6); scene.add(key);
    const rim = new THREE.DirectionalLight(0x9fc4dd, 0.6); rim.position.set(-4, -1, -3); scene.add(rim);
    const fill = new THREE.PointLight(0xffd9c0, 0.14, 20); fill.position.set(0, 0, 3.4); scene.add(fill);

    eye = new THREE.Group(); scene.add(eye);

    // interior retina — a reddish fundus shell seen when the eye "opens"
    retina = new THREE.Mesh(new THREE.SphereGeometry(0.93, 96, 96),
      new THREE.MeshStandardMaterial({ map: texRetina(), side: THREE.BackSide, roughness: 1, metalness: 0, emissive: 0x47130a, emissiveIntensity: 0.25 }));
    eye.add(retina);

    // sclera (white outer ball) — fades to reveal the retina as you zoom in
    sclera = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 128),
      new THREE.MeshPhysicalMaterial({ map: texSclera(false), bumpMap: texSclera(true), bumpScale: 0.007, roughness: 0.33, clearcoat: 0.9, clearcoatRoughness: 0.16, specularIntensity: 1, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffe6d8), envMapIntensity: 0.75 }));
    eye.add(sclera);

    // lens — clear biconvex body just behind the iris
    lens = new THREE.Mesh(new THREE.SphereGeometry(0.3, 48, 48),
      new THREE.MeshPhysicalMaterial({ color: 0xeaf6ff, roughness: 0.05, transparent: true, opacity: 0.32, clearcoat: 1, clearcoatRoughness: 0, ior: 1.41, envMapIntensity: 1.3, depthWrite: false }));
    lens.scale.set(1, 1, 0.55); lens.position.set(0, 0.02, 0.66); eye.add(lens);

    // iris (coloured) — floats just in front of the front pole so the sclera never clips it
    iris = new THREE.Mesh(new THREE.CircleGeometry(0.47, 96),
      new THREE.MeshStandardMaterial({ map: texIris(), bumpMap: texIrisBump(), bumpScale: 0.016, roughness: 0.3, metalness: 0.06, envMapIntensity: 0.85, emissive: 0x0a1a24, emissiveIntensity: 0.12, transparent: true }));
    iris.position.set(0, 0.02, 1.0); eye.add(iris);

    pupil = new THREE.Mesh(new THREE.CircleGeometry(0.16, 48),
      new THREE.MeshStandardMaterial({ color: 0x03080a, roughness: 0.1, metalness: 0.45, envMapIntensity: 1.3, transparent: true }));
    pupil.position.set(0, 0.02, 1.008); eye.add(pupil);

    // cornea — clear wet dome bulging over the iris
    cornea = new THREE.Mesh(new THREE.SphereGeometry(0.52, 64, 64, 0, Math.PI * 2, 0, Math.PI * 0.62),
      new THREE.MeshPhysicalMaterial({ color: 0xf2fbff, roughness: 0.02, transparent: true, opacity: 0.22, clearcoat: 1, clearcoatRoughness: 0, ior: 1.38, envMapIntensity: 1.6, depthWrite: false }));
    cornea.rotation.x = Math.PI / 2; cornea.position.set(0, 0.02, 0.66); eye.add(cornea);

    // optic nerve — tapered trunk at the back so it reads as a whole eye
    nerve = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.32, 0.8, 32),
      new THREE.MeshStandardMaterial({ color: 0xe7b9b1, roughness: 0.62, envMapIntensity: 0.4 }));
    nerve.rotation.x = Math.PI / 2; nerve.position.set(-0.05, -0.06, -1.32); eye.add(nerve);
    nerveCap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 24), new THREE.MeshStandardMaterial({ color: 0xe0ada4, roughness: 0.6 }));
    nerveCap.position.set(-0.05, -0.06, -1.7); nerveCap.scale.set(1, 1, 0.6); eye.add(nerveCap);

    _v = new THREE.Vector3(); _n = new THREE.Vector3(); _c = new THREE.Vector3(); _right = new THREE.Vector3(); _edge = new THREE.Vector3();

    // labels + leader lines (outside the silhouette)
    const wrap = $("#labels"); wrap.innerHTML = "";
    leaderSvg = document.createElementNS(SVGNS, "svg"); leaderSvg.setAttribute("class", "leaders"); wrap.appendChild(leaderSvg);
    labelEls = {}; leaderEls = {}; anchorVecs = {};
    Object.keys(EXT).forEach((k) => {
      anchorVecs[k] = new THREE.Vector3(...EXT[k].pos);
      const line = document.createElementNS(SVGNS, "line"); line.setAttribute("class", "leader"); leaderSvg.appendChild(line); leaderEls[k] = line;
      const el = document.createElement("button"); el.className = "label"; el.dataset.part = k; el.type = "button";
      el.innerHTML = `<span class="label__dot"></span><span class="label__txt">${EXT[k].tag}</span>`;
      el.addEventListener("click", () => { haptic(); openInfo(k); });
      wrap.appendChild(el); labelEls[k] = el;
    });

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
    controls.minDistance = DIST.min; controls.maxDistance = DIST.max; controls.rotateSpeed = 0.9;
    controls.zoomSpeed = 0.9; controls.autoRotate = false; controls.autoRotateSpeed = 0.6;
    controls.addEventListener("start", () => { tween = null; controls.autoRotate = false; $("#toolAuto").classList.remove("is-active"); });

    maybeShowAR();
    resizeThree(); window.addEventListener("resize", resizeThree);
    renderer.setAnimationLoop(tick);
    threeReady = true; threeLoading = false; loader.classList.add("hide");
  } catch (e) { threeLoading = false; loader.innerHTML = "<p>Couldn't load the 3D view. Check your connection and reopen.</p>"; console.error(e); }
}
function resizeThree() {
  if (!renderer) return; const c = renderer.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (leaderSvg) { leaderSvg.setAttribute("width", w); leaderSvg.setAttribute("height", h); leaderSvg.setAttribute("viewBox", `0 0 ${w} ${h}`); }
}

function applyReveal(r) {
  const f = 1 - r; // 1 = solid eye, 0 = fully open
  // once we're opening, drop the FRONT shell so you look straight into the eye (cut like a watermelon)
  sclera.material.side = r > 0.45 ? THREE.BackSide : THREE.FrontSide;
  sclera.material.transparent = r > 0.01; sclera.material.opacity = 0.05 + 0.95 * f; sclera.material.depthWrite = r < 0.4;
  sclera.material.clearcoat = 0.7 * f; sclera.material.sheen = 0.5 * f; // kill the glossy glint when see-through
  sclera.visible = r < 0.92; // drop the faint shell entirely once fully open
  iris.material.opacity = f; pupil.material.opacity = f;
  cornea.material.opacity = 0.22 * f; lens.material.opacity = 0.32 * f;
  // fully hide the front structures once open (opacity-0 glass still shows a clearcoat glint)
  const frontVisible = f > 0.02;
  iris.visible = pupil.visible = cornea.visible = lens.visible = frontVisible;
  nerve.visible = nerveCap.visible = r < 0.5; // the back nerve pokes into the interior — hide it once inside
  retina.material.emissiveIntensity = 0.22 + 0.9 * r; // glow up the red fundus as it opens
  $("#insideTag").classList.toggle("show", r > 0.55);
}

function tick() {
  if (!renderer) return;
  idleT += 0.016;
  // camera tween (Look-inside button)
  if (tween) {
    const k = clamp((performance.now() - tween.t0) / tween.dur, 0, 1);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const d = tween.from + (tween.to - tween.from) * e;
    const dir = camera.position.clone().sub(controls.target).normalize();
    camera.position.copy(controls.target).addScaledVector(dir, d);
    if (k >= 1) tween = null;
  }
  if (pupil && reveal < 0.4) { const s = 1 + Math.sin(idleT * 0.7) * 0.05; pupil.scale.set(s, s, 1); }
  if (eye) eye.position.y = Math.sin(idleT * 0.9) * 0.012;

  // how "open" is the eye, from camera distance
  const dist = camera.position.distanceTo(controls.target);
  reveal = clamp((REVEAL.start - dist) / (REVEAL.start - REVEAL.full), 0, 1);
  applyReveal(reveal);

  // first time we open far enough, surface the retina info once
  if (reveal > 0.6 && !retinaShown) { retinaShown = true; openInfo("retina"); }
  if (reveal < 0.25) retinaShown = false;
  updateInsideBtn();

  controls.update();
  renderer.render(scene, camera);
  updateLabels();
}

function updateInsideBtn() {
  const inside = reveal > 0.5;
  if (inside === lastInside) return; lastInside = inside;
  const b = $("#toolInside");
  b.innerHTML = inside ? 'See AI analysis <svg class="ic"><use href="#i-arrow"/></svg>'
                       : 'Look inside <svg class="ic"><use href="#i-arrow"/></svg>';
}

function updateLabels() {
  if (!renderer || !_v) return;
  const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
  eye.getWorldPosition(_c);
  const cp = _c.clone().project(camera);
  const cx = (cp.x * 0.5 + 0.5) * w, cy = (-cp.y * 0.5 + 0.5) * h;
  _right.setFromMatrixColumn(camera.matrixWorld, 0);
  _edge.copy(_c).addScaledVector(_right, 1.0).project(camera);
  const ex = (_edge.x * 0.5 + 0.5) * w, ey = (-_edge.y * 0.5 + 0.5) * h;
  const screenR = Math.hypot(ex - cx, ey - cy) + Math.min(w, h) * 0.085; // push labels clear of the silhouette
  const extVis = reveal < 0.4 ? 1 - reveal / 0.4 : 0; // hide exterior labels once we're inside

  Object.keys(anchorVecs).forEach((k) => {
    const el = labelEls[k], line = leaderEls[k], slot = EXT[k].slot;
    _v.copy(anchorVecs[k]).applyMatrix4(eye.matrixWorld);
    _n.copy(anchorVecs[k]).normalize().transformDirection(eye.matrixWorld);
    const facing = -_n.dot(_v.clone().sub(camera.position).normalize());
    const p = _v.clone().project(camera);
    const px = (p.x * 0.5 + 0.5) * w, py = (-p.y * 0.5 + 0.5) * h;
    let lx = cx + slot[0] * screenR, ly = cy + slot[1] * screenR;
    lx = clamp(lx, 62, w - 62); ly = clamp(ly, 78, h - 150); // keep pills on-screen, clear of UI
    el.style.left = lx + "px"; el.style.top = ly + "px";
    line.setAttribute("x1", px.toFixed(1)); line.setAttribute("y1", py.toFixed(1));
    line.setAttribute("x2", lx.toFixed(1)); line.setAttribute("y2", ly.toFixed(1));
    const vis = (p.z > 1 || facing < 0.04) ? 0 : Math.min(facing * 2, 1) * extVis;
    el.style.opacity = vis; el.style.pointerEvents = vis > 0.3 ? "auto" : "none"; el.classList.toggle("on", vis > 0.3);
    line.style.opacity = vis * 0.85;
  });
}

/* info card */
function openInfo(k) {
  const p = INFO[k]; if (!p) return;
  document.getElementById("infoTag").textContent = p.tag;
  document.getElementById("infoName").textContent = p.name;
  document.getElementById("infoDesc").textContent = p.desc;
  document.getElementById("infocard").classList.add("show");
  document.getElementById("coach").classList.add("hide");
  if (audioOn) narrate(p.name + ". " + p.desc);
}
$("#infoClose").addEventListener("click", () => $("#infocard").classList.remove("show"));
$("#infoAudio").addEventListener("click", () => narrate($("#infoName").textContent + ". " + $("#infoDesc").textContent));

/* tools */
$("#toolReset").addEventListener("click", () => { haptic(); resetCamera(); });
$("#toolAuto").addEventListener("click", function () { if (!controls) return; haptic(); controls.autoRotate = !controls.autoRotate; this.classList.toggle("is-active", controls.autoRotate); });
$("#toolInside").addEventListener("click", () => {
  haptic(12);
  if (reveal > 0.5) { $("#infocard").classList.remove("show"); showScene("s-retina"); }
  else { dollyTo(2.15); $("#coach")?.classList.add("hide"); }
});
function dollyTo(d) { tween = { from: camera.position.distanceTo(controls.target), to: d, t0: performance.now(), dur: 1000 }; }
function resetCamera() { if (!controls) return; tween = null; controls.target.set(0, 0, 0); camera.position.set(DEFCAM.x, DEFCAM.y, DEFCAM.z); if (eye) eye.rotation.set(0, 0, 0); controls.update(); }

/* ============================================================
   "VIEW IN YOUR SPACE" — resizable life-size OS AR via model-viewer
   ============================================================ */
let mvLoaded = false;
async function maybeShowAR() {
  const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let xr = false; try { xr = navigator.xr && await navigator.xr.isSessionSupported("immersive-ar"); } catch (e) {}
  if (iOS || xr) { const b = $("#toolXR"); if (b) b.hidden = false; }
}
$("#toolXR").addEventListener("click", viewInSpace);
async function viewInSpace() {
  haptic(14); const ov = $("#arView"), stage = $("#mvStage"); ov.classList.add("show");
  stage.innerHTML = '<div class="mv-spin"></div><p class="mv-msg">Preparing your AR model…</p>';
  try {
    const { GLTFExporter } = await import("three/addons/exporters/GLTFExporter.js");
    // build a SOLID copy (own materials) so the live reveal state can't leak in
    const root = eye.clone(true);
    root.position.set(0, 0, 0); root.rotation.set(0, 0, 0);
    root.traverse((o) => { if (o.isMesh && o.material) o.material = o.material.clone(); });
    // reset the front structures to fully solid in the exported copy (ignore live reveal)
    solidify(root);
    root.scale.setScalar(0.11); // ~22 cm display eye — pinch to resize (enlarge it to walk into)
    const glb = await new Promise((res, rej) => new GLTFExporter().parse(root, res, rej, { binary: true }));
    const glbUrl = URL.createObjectURL(new Blob([glb], { type: "model/gltf-binary" }));
    let usdzUrl = "";
    try { const { USDZExporter } = await import("three/addons/exporters/USDZExporter.js"); const usdz = await new USDZExporter().parse(root); usdzUrl = URL.createObjectURL(new Blob([usdz], { type: "model/vnd.usdz+zip" })); } catch (e) {}
    if (!mvLoaded) { await import("https://cdn.jsdelivr.net/npm/@google/model-viewer@3.5.0/dist/model-viewer.min.js"); mvLoaded = true; }
    const mv = document.createElement("model-viewer");
    mv.setAttribute("src", glbUrl); if (usdzUrl) mv.setAttribute("ios-src", usdzUrl);
    mv.setAttribute("alt", "3D human eye");
    mv.setAttribute("ar", ""); mv.setAttribute("ar-modes", "webxr scene-viewer quick-look");
    mv.setAttribute("ar-scale", "auto");            // << pinch to resize works again
    mv.setAttribute("ar-placement", "floor");
    mv.setAttribute("camera-controls", ""); mv.setAttribute("touch-action", "pan-y"); mv.setAttribute("auto-rotate", "");
    mv.setAttribute("shadow-intensity", "1"); mv.setAttribute("exposure", "1.1"); mv.setAttribute("environment-image", "neutral");
    mv.style.width = "100%"; mv.style.height = "100%";
    stage.innerHTML = ""; stage.appendChild(mv);
    const hint = document.createElement("p"); hint.className = "mv-hint"; hint.textContent = "Tap AR → place it → move your phone into the eye to see the retina (pinch to resize)";
    stage.appendChild(hint);
  } catch (e) { stage.innerHTML = '<p class="mv-msg">AR isn\'t available on this device — explore the 3D eye instead.</p>'; console.error(e); }
}
function solidify(root) {
  // match cloned meshes to their role by geometry type/position and set solid opacity
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const m = o.material;
    // identify by position signature (front structures) and make them read solid
    const z = o.position.z;
    if (z > 0.9 && m.transparent) { m.opacity = 1; m.transparent = false; }        // iris / pupil
    else if (z > 0.55 && z < 0.9) { m.opacity = o.geometry?.type === "SphereGeometry" ? 0.28 : 0.4; } // cornea/lens stay glassy
    if (m.depthWrite === false && z > 0.9) m.depthWrite = true;
    m.needsUpdate = true;
  });
  // Build it so you can MOVE YOUR PHONE INTO the eye in AR and see the retina:
  //  - outer shell = single-sided → its near wall culls the moment the camera is inside
  //  - retina = flipped to face INWARD, single-sided front → always renders from inside,
  //    in any AR viewer (Quick Look / Scene Viewer), with no per-frame script needed.
  root.traverse((o) => {
    if (!o.isMesh) return;
    const r = o.geometry?.parameters?.radius;
    if (r === 1) {                     // sclera shell
      o.material.transparent = false; o.material.opacity = 1; o.material.depthWrite = true; o.material.side = THREE.FrontSide;
    } else if (r === 0.93) {           // retina → inward-facing red fundus
      o.geometry = o.geometry.clone(); o.geometry.scale(-1, 1, 1); o.geometry.computeVertexNormals();
      o.material = o.material.clone(); o.material.side = THREE.FrontSide;
      o.material.emissive = new THREE.Color(0x7a1e0e); o.material.emissiveIntensity = 0.85; o.material.needsUpdate = true;
    } else if (o.geometry?.type === "CylinderGeometry" || r === 0.32) { // optic nerve — push back so it can't poke into the interior
      o.position.z -= 0.25;
    }
  });
}
$("#arClose").addEventListener("click", () => { $("#arView").classList.remove("show"); $("#mvStage").innerHTML = ""; });

/* ============================================================
   RETINA + AI (staged)
   ============================================================ */
const svgNS = "http://www.w3.org/2000/svg";
const mk = (tag, a) => { const e = document.createElementNS(svgNS, tag); for (const k in a) e.setAttribute(k, a[k]); return e; };
const STAGES = {
  none: { grade: "No DR", conf: "98% confidence", note: "Low risk — routine re-screening recommended.", lesions: [], detect: { Microaneurysms: 0, Haemorrhages: 0, Exudates: 0, Neovascularisation: 0 } },
  mild: { grade: "Mild DR", conf: "83% confidence", note: "Earliest signs — monitor and re-screen.", lesions: [["ma", 100, 92]], detect: { Microaneurysms: 1, Haemorrhages: 0, Exudates: 0, Neovascularisation: 0 } },
  moderate: { grade: "Moderate DR", conf: "87% confidence", note: "A patient at this result would be referred to an eye specialist.", lesions: [["ma", 100, 88], ["he", 198, 190], ["ex", 132, 206]], detect: { Microaneurysms: 1, Haemorrhages: 1, Exudates: 1, Neovascularisation: 0 } },
  severe: { grade: "Severe DR", conf: "92% confidence", note: "Urgent referral recommended.", lesions: [["ma", 96, 86], ["he", 198, 182], ["ex", 130, 210], ["he", 214, 112], ["ma", 90, 150], ["nv", 150, 70]], detect: { Microaneurysms: 1, Haemorrhages: 1, Exudates: 1, Neovascularisation: 1 } }
};
let stage = "moderate", analysed = false;
const lesionLayer = $("#lesionLayer"), aiBoxLayer = $("#aiBoxLayer"), fundusSvg = $("#fundusSvg");
function drawLesion(type, x, y) {
  if (type === "ma") lesionLayer.appendChild(mk("circle", { cx: x, cy: y, r: 3, fill: "#5e0c0c" }));
  else if (type === "he") { const g = mk("g", {}); g.appendChild(mk("circle", { cx: x, cy: y, r: 7, fill: "#4a0808", opacity: 0.92 })); g.appendChild(mk("circle", { cx: x + 4, cy: y - 3, r: 4, fill: "#4a0808", opacity: 0.8 })); lesionLayer.appendChild(g); }
  else if (type === "ex") lesionLayer.appendChild(mk("circle", { cx: x, cy: y, r: 4.5, fill: "#ffd98a", opacity: 0.92 }));
  else if (type === "nv") { const g = mk("g", { stroke: "#7a0f0f", "stroke-width": 1.2, fill: "none" }); g.appendChild(mk("path", { d: `M${x} ${y} l6 -5 M${x} ${y} l-5 -4 M${x} ${y} l4 6 M${x} ${y} l-6 4` })); lesionLayer.appendChild(g); }
}
function renderStage() {
  const s = STAGES[stage]; lesionLayer.innerHTML = ""; aiBoxLayer.innerHTML = "";
  s.lesions.forEach(([t, x, y]) => drawLesion(t, x, y));
  s.lesions.forEach(([t, x, y]) => aiBoxLayer.appendChild(mk("rect", { x: x - 13, y: y - 13, width: 26, height: 26, rx: 4, fill: "none", stroke: "#B99A67", "stroke-width": 1.6 })));
  analysed = false; $("#simResult").hidden = true; fundusSvg.classList.remove("scanning");
  const btn = $("#analyseBtn"); btn.disabled = false; btn.textContent = "Analyse with AI";
}
$$(".stage").forEach((b) => b.addEventListener("click", function () { haptic(); $$(".stage").forEach((x) => x.classList.remove("is-active")); this.classList.add("is-active"); stage = this.dataset.stage; renderStage(); }));
$("#analyseBtn").addEventListener("click", () => {
  if (analysed) return; analysed = true; haptic(14);
  const s = STAGES[stage], btn = $("#analyseBtn"); btn.textContent = "Analysing…"; btn.disabled = true; fundusSvg.classList.add("scanning");
  if (audioOn) narrate("Analysing the retinal image for signs of diabetic retinopathy.");
  const boxes = $$("#aiBoxLayer rect");
  setTimeout(() => boxes.forEach((b, i) => setTimeout(() => b.classList.add("show"), i * 320)), 1500);
  setTimeout(() => {
    $("#simGrade").textContent = s.grade; $("#simConf").textContent = s.conf; $("#simNote").textContent = s.note;
    $("#simList").innerHTML = Object.keys(s.detect).map((k) => `<li class="${s.detect[k] ? "" : "none"}">${k} <b>${s.detect[k] ? "Detected" : "Not detected"}</b></li>`).join("");
    $("#simResult").hidden = false; btn.textContent = "Analysis complete ✓";
    if (audioOn) narrate(`Result: ${s.grade}, ${s.conf}. ${s.note}`);
  }, 2600);
});
renderStage();

/* ============================================================
   COMPARE + VISION
   ============================================================ */
const cmpRange = $("#cmpRange"), cmpTop = $("#cmpTop"), cmpHandle = $("#cmpHandle");
function setCmp(v) { cmpTop.style.width = v + "%"; cmpHandle.style.left = v + "%"; const i = cmpTop.querySelector(".cmp__img"); if (i) i.style.width = (100 * 100 / Math.max(v, 1)) + "%"; }
cmpRange.addEventListener("input", function () { setCmp(this.value); }); setCmp(cmpRange.value);
const visionScene = $("#visionScene");
[["38%", "34%", "90px"], ["54%", "52%", "130px"]].forEach(([t, l, s]) => { const d = document.createElement("div"); d.className = "vspot"; d.style.cssText = `top:${t};left:${l};width:${s};height:${s};transform:translate(-50%,-50%)`; visionScene.appendChild(d); });
$$(".vtog").forEach((b) => b.addEventListener("click", function () { haptic(); $$(".vtog").forEach((x) => x.classList.remove("is-active")); this.classList.add("is-active"); visionScene.classList.toggle("dr", this.dataset.vis === "dr"); }));

/* ============================================================
   QUIZ + RESULT
   ============================================================ */
const QUIZ = [
  { q: "Which part of the eye is responsible for sharp, central vision?", opts: ["Cornea", "Retina", "Macula", "Optic nerve"], a: 2, why: "The macula is the centre of the retina — it gives you sharp, detailed central vision." },
  { q: "Which part of the eye does diabetic retinopathy mainly affect?", opts: ["Lens", "Retina", "Cornea", "Iris"], a: 1, why: "Diabetic retinopathy damages the tiny blood vessels of the retina." },
  { q: "What does ClearSight AI look for on a retinal image?", opts: ["Broken bones", "Microaneurysms & haemorrhages", "Ear infections", "Tooth decay"], a: 1, why: "AI detects microaneurysms, haemorrhages and exudates — early signs of DR." },
  { q: "Why does early screening matter?", opts: ["It is cheaper to ignore", "Early detection helps prevent vision loss", "DR cannot be treated", "It only affects children"], a: 1, why: "Caught early, diabetic retinopathy can be treated before it causes permanent sight loss." }
];
let qi = 0, score = 0;
const quizOpts = $("#quizOpts"), quizFb = $("#quizFb"), quizNext = $("#quizNext"), quizQ = $("#quizQ"), quizCount = $("#quizCount"), quizBar = $("#quizBar");
function renderQuiz() {
  const it = QUIZ[qi]; quizCount.textContent = `Question ${qi + 1} of ${QUIZ.length}`; quizBar.style.width = (qi / QUIZ.length) * 100 + "%";
  quizQ.textContent = it.q; quizFb.textContent = ""; quizFb.className = "quiz__fb"; quizNext.disabled = true; quizNext.textContent = qi === QUIZ.length - 1 ? "See results →" : "Next question →";
  quizOpts.innerHTML = ""; it.opts.forEach((opt, i) => { const b = document.createElement("button"); b.className = "qopt"; b.textContent = opt; b.addEventListener("click", () => answer(i, b)); quizOpts.appendChild(b); });
}
function answer(i, btn) {
  const it = QUIZ[qi]; haptic(i === it.a ? 16 : 30);
  $$(".qopt", quizOpts).forEach((b, idx) => { b.disabled = true; if (idx === it.a) b.classList.add("correct"); });
  if (i === it.a) { btn.classList.add("correct"); score++; quizFb.textContent = "Correct! " + it.why; quizFb.className = "quiz__fb ok"; }
  else { btn.classList.add("wrong"); quizFb.textContent = "Not quite. " + it.why; quizFb.className = "quiz__fb no"; }
  if (audioOn) narrate(quizFb.textContent); quizNext.disabled = false;
}
quizNext.addEventListener("click", () => { haptic(); qi++; qi < QUIZ.length ? renderQuiz() : showResult(); });
function showResult() {
  const total = QUIZ.length, pct = score / total;
  $("#resultScore").textContent = `${score}/${total}`;
  $("#resultTitle").textContent = pct === 1 ? "Perfect vision!" : pct >= 0.5 ? "Nicely done!" : "Good start!";
  $("#resultMsg").textContent = `You scored ${score} of ${total}. You've explored the eye in 3D, seen how AI screens a retina for diabetic retinopathy, and tested your knowledge — the heart of what ClearSight AI makes accessible to everyone.`;
  showScene("s-result"); requestAnimationFrame(() => $("#resultRing").style.setProperty("--deg", (score / total) * 360 + "deg")); haptic(20);
  if (audioOn) narrate(`You scored ${score} out of ${total}. Thanks for exploring ClearSight AI.`);
}
$("#replayBtn").addEventListener("click", () => { haptic(); qi = 0; score = 0; renderQuiz(); stage = "moderate"; $$(".stage").forEach((x) => x.classList.toggle("is-active", x.dataset.stage === "moderate")); renderStage(); showScene("s-welcome"); });
$("#shareBtn").addEventListener("click", async () => { const data = { title: "ClearSight AI", text: "Explore the eye & how AI screens for diabetic retinopathy.", url: location.href }; try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(location.href); $("#shareBtn").textContent = "Link copied ✓"; } } catch (e) {} });
renderQuiz();
