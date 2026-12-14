// Visor 3D de LÖVA (three.js). Prendas hechas con dos telas infladas (frente y espalda), vasos/tazas/gorra con geometría propia.
import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';

const TAU = Math.PI * 2;
const shade = (hex, f) => { // f>0 aclara, f<0 oscurece
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = f < 0 ? 0 : 255, p = Math.abs(f);
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
  return `rgb(${r},${g},${b})`;
};

// ---------- Siluetas de prendas (coordenadas 0..1) ----------
// Orden de los puntos: 0 cuello izq · 1 hombro · 2 manga arriba · 3 manga abajo · 4 axila · 5 bajo izq · 6 bajo der · 7..11 simétricos
const RAD_TEE = [0, .055, .014, .014, .045, .022, .022, .045, .014, .014, .055, 0];
const TEE = (pts, neck, rad = RAD_TEE) => { const f = (side, W, H) => {
  const p = new Path2D(), n = pts.length;
  p.moveTo(pts[0][0] * W, pts[0][1] * H);
  for (let i = 1; i < n - 1; i++) p.arcTo(pts[i][0] * W, pts[i][1] * H, pts[i + 1][0] * W, pts[i + 1][1] * H, (rad[i] || 0.01) * W);
  p.lineTo(pts[n - 1][0] * W, pts[n - 1][1] * H);
  const depth = (side === 'front' ? neck : neck * 0.34) * H;
  p.quadraticCurveTo(0.5 * W, pts[0][1] * H + depth * 2, pts[0][0] * W, pts[0][1] * H);
  p.closePath();
  return p;
}; f.pts = pts; f.neck = neck; return f; };
const HOOD_PTS = [[.38,.235],[.27,.265],[.045,.93],[.15,.96],[.285,.43],[.285,.96],[.715,.96],[.715,.43],[.85,.96],[.955,.93],[.73,.265],[.62,.235]];
const HOOD = (pts) => { const base = TEE(pts, 0, [0, .05, .014, .014, .05, .02, .02, .05, .014, .014, .05, 0]);
  const f = (side, W, H) => { const p = base(side, W, H), h = new Path2D(), X = (v) => v * W, Y = (v) => v * H;
    h.moveTo(X(.665), Y(.255)); h.bezierCurveTo(X(.745), Y(.12), X(.67), Y(.012), X(.5), Y(.012)); h.bezierCurveTo(X(.33), Y(.012), X(.255), Y(.12), X(.335), Y(.255)); h.closePath(); p.addPath(h); return p; };
  f.pts = pts; f.neck = 0.09; return f; };
const GARMENTS = {
  basico:   { w: 3.0, h: 2.6, kind: 'tee',  neck: 0.17, path: TEE([[.375,.045],[.255,.085],[.035,.30],[.145,.43],[.275,.355],[.275,.965],[.725,.965],[.725,.355],[.855,.43],[.965,.30],[.745,.085],[.625,.045]], 0.17) },
  oversize: { w: 3.5, h: 2.95, kind: 'tee', neck: 0.16, bulge: 0.34, path: TEE([[.385,.045],[.235,.095],[.00,.35],[.10,.50],[.225,.415],[.225,.975],[.775,.975],[.775,.415],[.90,.50],[1.0,.35],[.765,.095],[.615,.045]], 0.16) },
  crop:     { w: 3.0, h: 2.0, kind: 'tee',  neck: 0.22, path: TEE([[.375,.06],[.255,.10],[.035,.37],[.145,.55],[.275,.46],[.275,.955],[.725,.955],[.725,.46],[.855,.55],[.965,.37],[.745,.10],[.625,.06]], 0.22) },
  polo:     { w: 3.0, h: 2.6, kind: 'polo', neck: 0.15, path: TEE([[.375,.045],[.255,.085],[.035,.30],[.145,.43],[.275,.355],[.275,.965],[.725,.965],[.725,.355],[.855,.43],[.965,.30],[.745,.085],[.625,.045]], 0.15) },
  sudadera: { w: 3.3, h: 3.05, kind: 'sweat', neck: 0.11, bulge: 0.3, path: TEE([[.395,.04],[.245,.075],[.035,.80],[.15,.85],[.285,.40],[.285,.96],[.715,.96],[.715,.40],[.85,.85],[.965,.80],[.755,.075],[.605,.04]], 0.11, [0, .05, .014, .014, .05, .02, .02, .05, .014, .014, .05, 0]) },
  canguro:  { w: 3.3, h: 3.05, kind: 'hood', neck: 0.09, bulge: 0.3, path: HOOD(HOOD_PTS) },
  llavero:  { w: 1.8, h: 2.3, kind: 'key', neck: 0, bulge: 0, path: (side, W, H) => { const p = new Path2D(), r = 0.18 / 2.3 * H, x = W * 0.03, y = H * 0.03; p.roundRect(x, y, W - 2 * x, H - 2 * y, r); p.arc(W / 2, H * 0.12, 0.06 * W, 0, Math.PI * 2, true); return p; } }
};
// Llavero: rectángulo redondeado con agujero (se define aparte porque necesita W/H)
GARMENTS.llavero.path = (side, W, H) => {
  const p = new Path2D(), r = 0.1 * W;
  p.roundRect(0.02 * W, 0.02 * H, 0.96 * W, 0.96 * H, r);
  p.moveTo(0.5 * W + 0.06 * W, 0.12 * H);
  p.arc(0.5 * W, 0.12 * H, 0.06 * W, 0, TAU, true);
  return p;
};

const WRAP = {
  vaso:  { circ: 4.96, h: 2.5, win: { x: 0.12, y: 0.14, w: 0.26, h: 0.68 } },
  taza:  { circ: 5.5,  h: 1.5, win: { x: 0.12, y: 0.12, w: 0.26, h: 0.74 } },
  gorra: { circ: 8.2,  h: 2.05, win: { x: 0.15, y: 0.16, w: 0.20, h: 0.66 }, ratio: 0.25 }
};

// Modelos 3D reales (.glb). Si el archivo no carga, se usa la prenda generada por código.
const MODELS = {
  oversize: { url: './models/oversize.glb', scale: 4.3, cy: 1.3, front: '3_Node', back: '2_Node', dims: { w: 3.1, h: 3.0 },
    winF: { x: 0.012, y: 0.046, w: 0.482, h: 0.555 }, winB: { x: 0.506, y: 0.038, w: 0.482, h: 0.581 } }
};
MODELS.basico = { url: './models/basica.glb', scale: 4.4, cy: 1.30, byUV: true, rot180: true, dims: { w: 3.0, h: 2.9 },
  winF: { x: 0.013, y: 0.295, w: 0.471, h: 0.603 }, winB: { x: 0.549, y: 0.309, w: 0.438, h: 0.626 } };
MODELS.canguro = { url: './models/canguro.glb', scale: 3.7, cy: 1.29, decal: true, pocketFix: true, groups: { Hoodie_Part1: 'a', Hoodie_Part2: 'b' }, dims: { w: 4.1, h: 3.0 },
  win: { x0: -0.24, x1: 0.24, y0: 0.95, y1: 1.50 } };
MODELS.polo = { url: './models/polo.glb', scale: 4.4, cy: 1.28, decal: true, dims: { w: 3.0, h: 3.0 },
  groups: { Object_13: 'btn', Object_15: 'btn', Object_17: 'btn', Object_9: 'col' }, win: { x0: -0.2, x1: 0.2, y0: 1.06, y1: 1.5 } };
MODELS.sudadera = { url: './models/sudadera.glb', scale: 4.2, cy: 1.2, decal: true, dims: { w: 3.0, h: 3.0 },
  groups: { Object_5: 'col', Object_8: 'col' }, win: { x0: -0.17, x1: 0.17, y0: 1.0, y1: 1.46 } };
MODELS.gorra = { url: './models/gorra.glb', scale: 7.2, cy: 0.16, decal: true, dims: { w: 4.0, h: 3.6 }, win: { x0: -0.12, x1: 0.12, y0: 0.10, y1: 0.27 } };
MODELS.crop = { url: './models/crop.glb', scale: 5.6, cy: 1.16, decal: true, dims: { w: 3.2, h: 2.4 }, win: { x0: -0.2, x1: 0.2, y0: 1.0, y1: 1.3 } };
const _glb = {};
// el cargador se pide solo cuando hace falta: si faltara el archivo, la página sigue funcionando con la prenda de código
const loadGlb = (url) => (_glb[url] ||= import('./vendor/GLTFLoader.js').then(({ GLTFLoader }) => new Promise((ok, no) => new GLTFLoader().load(url, ok, undefined, no))));
export const STYLE_KEY = { 'Básico': 'basico', 'Oversize': 'oversize', 'Crop top': 'crop', 'Boxy fit': 'oversize' };

export class Viewer {
  constructor(el) {
    this.el = el;
    this.designs = [];
    this.selectedId = null;
    this.showSel = true;
    this.color = '#F4F1EA'; this.color2 = '#F4F1EA'; this.brillo = false;
    this.onSelect = () => {}; this.onChange = () => {};
    this.targetRot = 0;
    this.drag = null;

    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.domElement.setAttribute('aria-label', 'Vista 3D de tu prenda. Arrastra para girarla.');
    r.domElement.tabIndex = 0;
    el.appendChild(r.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
    this.camera.position.set(0, 0, 9);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xe6ebf5, 2.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(3, 5, 6); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xe6eeff, 0.7); rim.position.set(-5, 2, -5); this.scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffffff, 0.45); fill.position.set(-4, -2, 5); this.scene.add(fill);

    this.group = new THREE.Group(); this.scene.add(this.group);
    this.raycaster = new THREE.Raycaster();

    // Nuestro puntero va ANTES de OrbitControls para poder pausar el giro cuando arrastras un diseño
    const dom = r.domElement;
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', (e) => this.#down(e), true);
    window.addEventListener('pointermove', (e) => this.#move(e));
    window.addEventListener('pointerup', (e) => this.#up(e));
    window.addEventListener('pointercancel', (e) => this.#up(e));

    const c = this.controls = new OrbitControls(this.camera, dom);
    c.enableDamping = true; c.dampingFactor = 0.08; c.enablePan = false;
    c.minDistance = 3.5; c.maxDistance = 16;
    c.autoRotate = true; c.autoRotateSpeed = 1.6;
    c.addEventListener('start', () => { c.autoRotate = false; });

    new ResizeObserver(() => this.#resize()).observe(el);
    this.#resize();
    requestAnimationFrame(() => this.#loop());
  }

  // ---------- API ----------
  setProduct(id, styleName) {
    this.id = id;
    const key = id === 'polera' ? (STYLE_KEY[styleName] || 'basico') : id === 'estampado' ? 'basico' : id;
    this.#clear();
    const tok = this.token = (this.token || 0) + 1;
    if (MODELS[key]) {
      this.#buildFlat(GARMENTS[key] ? key : 'basico'); // mientras carga el modelo se ve la prenda básica
      loadGlb(MODELS[key].url).then((gltf) => { if (tok !== this.token) return; this.#clear(); this.#buildModel(key, gltf); this.#fit(); this.refresh(); }).catch(() => { if (tok !== this.token) return; this.#clear(); this.#buildFlat(key); this.#fit(); this.refresh(); });
    } else if (GARMENTS[key]) this.#buildFlat(key);
    else if (WRAP[id]) this.#buildWrap(id);
    this.group.rotation.y = 0; this.targetRot = 0;
    this.controls.autoRotate = true;
    this.#fit();
    this.refresh();
  }
  setColor(hex, hex2 = null, brillo = false) { this.color = hex; this.color2 = hex2 || hex; this.brillo = !!brillo; this.refresh(); }
  setDesigns(list, selectedId) { this.designs = list; this.selectedId = selectedId ?? this.selectedId; this.refresh(); }
  select(id) { this.selectedId = id; this.refresh(); }
  showSide(side) {
    this.controls.autoRotate = false;
    this.camera.position.set(0, this.id === 'gorra' ? (this.dist || 9) * 0.3 : 0, this.dist || 9); this.controls.target.set(0, this.id === 'gorra' ? 0.2 : 0, 0); this.controls.update();
    this.targetRot = side === 'back' ? Math.PI : 0;
  }
  refresh() {
    if (!this.surf) return;
    this.#paint();
    if (this.partMats) { const P = this.partMats; P.a.color.set(this.color); P.b.color.set(this.color2); P.col.color.set(shade(this.color, -0.06)); P.btn.color.set(shade(this.color, -0.2)); }
    this.tints.forEach(m => { m.color.set(this.color); if (this.isWrap) { m.roughness = this.brillo ? 0.2 : 0.7; m.metalness = this.brillo ? 0.12 : 0; } });
    if (this.wrapMat) { this.wrapMat.roughness = this.brillo ? 0.2 : 0.62; this.wrapMat.metalness = this.brillo ? 0.1 : 0; this.wrapMat.needsUpdate = true; }
  }
  snapshot(side, width = 480) {
    const keep = { rot: this.group.rotation.y, sel: this.showSel, ar: this.controls.autoRotate };
    this.showSel = false; this.#paint();
    this.group.rotation.y = side === 'back' ? Math.PI : 0;
    this.camera.position.set(0, 0, this.dist || 9); this.camera.lookAt(0, 0, 0);
    this.renderer.render(this.scene, this.camera);
    const src = this.renderer.domElement, ratio = src.height / src.width;
    const cv = document.createElement('canvas'); cv.width = width; cv.height = Math.round(width * ratio);
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#F4F1EA'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(src, 0, 0, cv.width, cv.height);
    this.group.rotation.y = keep.rot; this.showSel = keep.sel; this.#paint();
    return cv.toDataURL('image/jpeg', 0.82);
  }

  // ---------- construcción ----------
  #clear() {
    this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.map?.dispose(); m.dispose(); }); } });
    this.group.clear();
    this.surf = null; this.tints = []; this.hit = []; this.wrapMat = null; this.isWrap = false; this.partMats = null;
  }
  #tintMat(extra = {}) { const m = new THREE.MeshStandardMaterial({ color: this.color, roughness: 0.85, side: THREE.DoubleSide, ...extra }); this.tints.push(m); return m; }
  #sheetMat(cv) {
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    return { tex, mat: new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.88 }) };
  }

  #buildFlat(key) {
    const def = this.def = GARMENTS[key]; this.key = key;
    const W = 1024, H = Math.round(1024 * def.h / def.w);
    const nx = 160, ny = Math.round(160 * def.h / def.w), isKey = def.kind === 'key';
    const B = (def.bulge ?? 0.26) * 1.9, R = 0.62, cell = def.w / nx;
    const prof = (t) => 1 - Math.pow(1 - t, 2.4); // perfil casi cuadrado: se ve como un tubo/torso, no como una almohada plana
    this.inner = [];
    const idx = (i, j) => j * (nx + 1) + i;
    const makeGeo = (side, seed) => { // tela "inflada" + pliegues que nacen de las axilas
      const ctx = document.createElement('canvas').getContext('2d');
      const mp = def.path(side, nx, ny);
      const inside = new Uint8Array((nx + 1) * (ny + 1));
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) inside[idx(i, j)] = ctx.isPointInPath(mp, i, j) ? 1 : 0;
      const dist = new Float32Array(inside.length).fill(1e3);
      for (let k = 0; k < inside.length; k++) if (!inside[k]) dist[k] = 0;
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
        let d = dist[idx(i, j)];
        if (i > 0) d = Math.min(d, dist[idx(i - 1, j)] + 1); if (j > 0) d = Math.min(d, dist[idx(i, j - 1)] + 1);
        if (i > 0 && j > 0) d = Math.min(d, dist[idx(i - 1, j - 1)] + 1.41); if (i < nx && j > 0) d = Math.min(d, dist[idx(i + 1, j - 1)] + 1.41);
        dist[idx(i, j)] = d;
      }
      for (let j = ny; j >= 0; j--) for (let i = nx; i >= 0; i--) {
        let d = dist[idx(i, j)];
        if (i < nx) d = Math.min(d, dist[idx(i + 1, j)] + 1); if (j < ny) d = Math.min(d, dist[idx(i, j + 1)] + 1);
        if (i < nx && j < ny) d = Math.min(d, dist[idx(i + 1, j + 1)] + 1.41); if (i > 0 && j < ny) d = Math.min(d, dist[idx(i - 1, j + 1)] + 1.41);
        dist[idx(i, j)] = d;
      }
      const geo = new THREE.PlaneGeometry(def.w, def.h, nx, ny), pos = geo.attributes.position;
      const pts = def.path.pts, arm = pts && pts.length === 12 ? [pts[4], pts[7]].map(p => [(p[0] - 0.5) * def.w, (0.5 - p[1]) * def.h]) : [];
      const sm = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
      for (let k = 0; k < pos.count; k++) {
        const t = Math.min(Math.max(dist[k] - 1, 0) * cell / R, 1), x = pos.getX(k), y = pos.getY(k);
        let z = B * prof(t) * (1 + 0.04 * Math.sin(x * 5 + y * 3));
        if (!isKey && dist[k] > 0) {
          let fold = 0;
          for (const [ax, ay] of arm) { // arrugas que salen en abanico desde la axila
            const dx = x - ax, dy = y - ay, r = Math.hypot(dx, dy), an = Math.atan2(dy, dx);
            fold += (0.030 * Math.sin(an * 6.5 + seed) + 0.016 * Math.sin(an * 13 + seed * 2.1)) * Math.exp(-r / 0.95) * sm(0.08, 0.35, r);
          }
          fold += 0.045 * (Viewer.noise2(x * 1.15 + seed, y * 0.8) - 0.5) + 0.02 * (Viewer.noise2(x * 3.1, y * 2.3 + seed) - 0.5);
          fold += 0.03 * Math.sin(x * 4.2 + seed) * sm(0.62, 1.0, 0.5 - y / def.h); // ondas del dobladillo
          z += fold * sm(0.04, 0.3, t) * (def.bulge ? 1.25 : 1);
        }
        pos.setZ(k, z);
      }
      geo.computeVertexNormals();
      return { geo, dist };
    };
    const front = makeGeo('front', 1.3), back = makeGeo('back', 4.1);
    this.zAt = (side, nxn, nyn) => { const g = side === 'front' ? front : back; const i = Math.round(nxn * nx), j = Math.round(nyn * ny); return B * prof(Math.min(Math.max(g.dist[idx(i, j)] - 1, 0) * cell / R, 1)); };

    const sides = {};
    const bump = isKey ? null : Viewer.knitBump();
    for (const side of ['front', 'back']) {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const { tex, mat } = this.#sheetMat(cv);
      const geo = side === 'front' ? front.geo : back.geo;
      if (isKey) geo.translate(0, 0, 0.044);
      if (!isKey) { // tela: brillo suave de fibra + tejido de punto
        mat.side = THREE.FrontSide; mat.bumpMap = bump; mat.bumpScale = 0.9; mat.roughness = 0.92;
        const pm = new THREE.MeshPhysicalMaterial({ map: tex, bumpMap: bump, bumpScale: 0.9, roughness: 0.92, sheen: 0.3, sheenRoughness: 0.7, sheenColor: new THREE.Color(0x888888), alphaTest: 0.5, alphaToCoverage: true, side: THREE.FrontSide });
        mat.dispose(); var m2 = pm;
      }
      const mesh = new THREE.Mesh(geo, isKey ? mat : m2);
      if (side === 'back') mesh.rotation.y = Math.PI;
      mesh.userData.side = side;
      this.group.add(mesh); this.hit.push(mesh);
      if (!isKey) { // revés de la tela: un poco más oscuro, con la misma silueta
        const sil = document.createElement('canvas'); sil.width = 512; sil.height = Math.round(512 * H / W);
        const sc = sil.getContext('2d'); sc.fillStyle = '#000'; sc.fillRect(0, 0, sil.width, sil.height); sc.fillStyle = '#fff'; sc.fill(def.path(side, sil.width, sil.height));
        const am = new THREE.CanvasTexture(sil);
        const im = new THREE.MeshStandardMaterial({ color: shade(this.color, -0.3), alphaMap: am, alphaTest: 0.5, alphaToCoverage: true, side: THREE.BackSide, roughness: 0.95 });
        this.inner.push(im);
        const inMesh = new THREE.Mesh(geo, im); if (side === 'back') inMesh.rotation.y = Math.PI; this.group.add(inMesh);
      }
      sides[side] = { cv, tex, win: { x: 0, y: 0, w: W, h: H } };
    }
    this.surf = { layout: 'flat', sides, W, H };
    if (!isKey && (def.kind === 'tee' || def.kind === 'sweat')) this.#collar(def, B);
    if (!isKey && def.kind !== 'hood') this.#tag(def);

    if (def.kind === 'key') {
      const sh = new THREE.Shape(), w = def.w * 0.94, h = def.h * 0.94, r = 0.18;
      sh.moveTo(-w / 2 + r, -h / 2); sh.lineTo(w / 2 - r, -h / 2); sh.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0);
      sh.lineTo(w / 2, h / 2 - r); sh.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2);
      sh.lineTo(-w / 2 + r, h / 2); sh.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI);
      sh.lineTo(-w / 2, -h / 2 + r); sh.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5);
      const holeY = def.h / 2 - 0.12 * def.h, hole = new THREE.Path(); hole.absarc(0, holeY, 0.06 * def.w, 0, TAU, true); sh.holes.push(hole);
      const body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false }), this.#tintMat());
      body.position.z = -0.04; this.group.add(body);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 14, 40), new THREE.MeshStandardMaterial({ color: 0xb9bec7, metalness: 0.85, roughness: 0.3 }));
      ring.position.set(0, holeY + 0.2, 0); this.group.add(ring);
    }
  }


  // cuello acanalado en 3D: un tubo que recorre el borde del escote (delante bajo, detrás alto)
  #collar(def, B) {
    const p0 = def.path.pts[0], p1 = def.path.pts[11], sweat = def.kind === 'sweat';
    const pt = (s, depth, zz) => { const nx_ = (1 - s) ** 2 * p0[0] + 2 * (1 - s) * s * 0.5 + s * s * p1[0], ny_ = (1 - s) ** 2 * p0[1] + 2 * (1 - s) * s * (p0[1] + 2 * depth) + s * s * p1[1]; return new THREE.Vector3((nx_ - 0.5) * def.w, (0.5 - ny_) * def.h, zz); };
    const loop = [], N = 28;
    const zs = (side, v) => { const q = v.clone(); const z = this.zAt(side, q.x / def.w + 0.5, 0.5 - q.y / def.h); return side === 'front' ? z + 0.02 : -(z + 0.02); };
    for (let i = 0; i <= N; i++) { const v = pt(i / N, def.neck, 0); v.z = zs('front', v); loop.push(v); }
    for (let i = N - 1; i >= 1; i--) { const v = pt(i / N, def.neck * 0.34, 0); v.z = zs('back', v); loop.push(v); }
    const curve = new THREE.CatmullRomCurve3(loop, true, 'catmullrom', 0.5);
    const rad = sweat ? 0.05 : 0.032;
    const geo = new THREE.TubeGeometry(curve, 120, rad, 10, true);
    const m = this.#tintMat({ roughness: 0.95 }); m.bumpMap = Viewer.ribBump(); m.bumpScale = 1.4;
    const tube = new THREE.Mesh(geo, m); tube.scale.set(1, 1, 1); this.group.add(tube);
  }
  // etiqueta tejida con el logo, cosida por dentro del cuello (se ve por el escote)
  #tag(def) {
    const p0 = def.path.pts[0], depthB = def.neck * 0.34;
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 150;
    const c = cv.getContext('2d'); c.fillStyle = '#F4F1EA'; c.fillRect(0, 0, 256, 150);
    c.strokeStyle = 'rgba(14,31,77,.25)'; c.lineWidth = 3; c.strokeRect(6, 6, 244, 138);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    if (Viewer.logoURL) { const im = new Image(); im.onload = () => { c.drawImage(im, 38, 30, 180, 90); tex.needsUpdate = true; }; im.src = Viewer.logoURL; }
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide });
    const y = (0.5 - (p0[1] + depthB + 0.085)) * def.h, z = -this.zAt('back', 0.5, p0[1] + depthB + 0.085) + 0.03;
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2), m); tag.position.set(0, y, z); this.group.add(tag);
  }

  #buildDecalModel(key, gltf) {
    const M = MODELS[key], win = M.win, ww = win.x1 - win.x0, wh = win.y1 - win.y0;
    const W = 1024, H = Math.round(1024 * wh / ww);
    const bump = Viewer.knitBump().clone(); bump.repeat.set(1, 1); bump.needsUpdate = true;
    const mk = () => { const m = new THREE.MeshPhysicalMaterial({ color: this.color, bumpMap: bump, bumpScale: 0.5, roughness: 0.95, sheen: 0.4, sheenRoughness: 0.7, sheenColor: new THREE.Color(0x777777), side: THREE.DoubleSide }); return m; };
    this.partMats = { a: mk(), b: mk(), btn: mk(), col: mk() };
    const root = gltf.scene.clone(true);
    root.scale.setScalar(M.scale); root.position.set(0, -M.cy * M.scale, 0);
    const sides = {};
    for (const side of ['front', 'back']) {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 4;
      sides[side] = { cv, tex, win: { x: 0, y: 0, w: W, h: H }, pos: [], uv: [], nor: [] };
    }
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.material = this.partMats[(M.groups && M.groups[o.name]) || 'a']; this.hit.push(o);
      const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, idx = g.index;
      if (M.pocketFix && o.name === 'Hoodie_Part2' && idx) { // el bolsillo viene con las mangas: lo pasamos al color del cuerpo
        const rest = [], pocket = [];
        for (let t = 0; t < idx.count / 3; t++) {
          const a = idx.getX(t * 3), b = idx.getX(t * 3 + 1), c = idx.getX(t * 3 + 2);
          const cx = (P.getX(a) + P.getX(b) + P.getX(c)) / 3, cy = (P.getY(a) + P.getY(b) + P.getY(c)) / 3, cz = (P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3;
          (Math.abs(cx) < 0.235 && cy < 1.25 && cz > 0.02 ? pocket : rest).push(a, b, c);
        }
        g.setIndex(rest);
        const pg = new THREE.BufferGeometry(); pg.setAttribute('position', P); pg.setAttribute('normal', N); if (g.attributes.uv) pg.setAttribute('uv', g.attributes.uv); pg.setIndex(pocket);
        const pm = new THREE.Mesh(pg, this.partMats.a); o.parent.add(pm); this.hit.push(pm);
      }
      const T = idx ? idx.count / 3 : P.count / 3;
      for (let t = 0; t < T; t++) {
        const i = [0, 1, 2].map(k => idx ? idx.getX(t * 3 + k) : t * 3 + k);
        const cx = (P.getX(i[0]) + P.getX(i[1]) + P.getX(i[2])) / 3, cy = (P.getY(i[0]) + P.getY(i[1]) + P.getY(i[2])) / 3;
        if (cx < win.x0 - 0.02 || cx > win.x1 + 0.02 || cy < win.y0 - 0.02 || cy > win.y1 + 0.02) continue;
        const nz = (N.getZ(i[0]) + N.getZ(i[1]) + N.getZ(i[2])) / 3;
        const side = nz > 0.25 ? 'front' : nz < -0.25 ? 'back' : null; if (!side) continue;
        const S = sides[side];
        for (const k of i) {
          const x = P.getX(k), y = P.getY(k), z = P.getZ(k), off = 0.0022;
          S.pos.push(x + N.getX(k) * off, y + N.getY(k) * off, z + N.getZ(k) * off);
          S.uv.push(side === 'front' ? (x - win.x0) / ww : (win.x1 - x) / ww, 1 - (y - win.y0) / wh);
        }
      }
    });
    for (const side of ['front', 'back']) {
      const S = sides[side], g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(S.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(S.uv, 2)); g.computeVertexNormals();
      const m = new THREE.MeshStandardMaterial({ map: S.tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.9, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 2; root.add(mesh);
    }
    this.group.add(root); this.root = root; this.tints = [];
    this.def = { kind: 'model', ...M.dims }; this.key = key;
    this.surf = { layout: 'decal', root, W, H, sides, win, ww, wh };
  }

  #buildModel(key, gltf) {
    if (MODELS[key].decal) return this.#buildDecalModel(key, gltf);
    const M = MODELS[key], W = 2048, H = 2048;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    let normalMap = null; gltf.scene.traverse((o) => { if (o.isMesh && !normalMap) normalMap = o.material.normalMap; });
    const mat = new THREE.MeshPhysicalMaterial({ map: tex, normalMap, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.92, metalness: 0, sheen: 0.4, sheenRoughness: 0.7, sheenColor: new THREE.Color(0x777777), side: THREE.DoubleSide });
    const root = gltf.scene.clone(true);
    root.scale.setScalar(M.scale); root.position.set(0, -M.cy * M.scale, 0);
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.material = mat;
      let n = o, side = null; while (n) { if (n.name === M.front) side = 'front'; if (n.name === M.back) side = 'back'; n = n.parent; }
      if (M.byUV) this.hit.push(o); else if (side) { o.userData.side = side; this.hit.push(o); }
    });
    this.group.add(root);
    this.def = { kind: 'model', ...M.dims }; this.key = key;
    const px = (w) => ({ x: w.x * W, y: w.y * H, w: w.w * W, h: w.h * H });
    this.surf = { layout: 'atlas', rot180: !!M.rot180, cv, tex, W, H, sides: { front: { win: px(M.winF) }, back: { win: px(M.winB) } } };
  }

  #buildWrap(id) {
    const s = WRAP[id], W = 2048, H = Math.round(W * (s.ratio ?? s.h / s.circ));
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const { tex, mat } = this.#sheetMat(cv); this.wrapMat = mat; this.isWrap = true; mat.alphaTest = 0; mat.side = id === 'gorra' ? THREE.DoubleSide : THREE.FrontSide;
    const frontWin = { x: s.win.x * W, y: s.win.y * H, w: s.win.w * W, h: s.win.h * H };
    const backWin = { ...frontWin, x: (s.win.x + 0.5) * W };
    this.surf = { layout: 'wrap', cv, tex, W, H, sides: { front: { win: frontWin }, back: { win: backWin } } };
    let body;
    if (id === 'vaso') {
      body = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.68, 2.5, 72, 1, true, -Math.PI / 2, TAU), mat);
      const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.68, 40), this.#tintMat()); bottom.rotation.x = Math.PI / 2; bottom.position.y = -1.25;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.2, 48), this.#tintMat({ roughness: 0.5 })); lid.position.y = 1.3;
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 12), this.#tintMat({ roughness: 0.4 })); straw.position.set(0.12, 1.8, 0); straw.rotation.z = -0.12;
      this.group.add(bottom, lid, straw);
    } else if (id === 'taza') {
      body = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.85, 1.5, 72, 1, true, -Math.PI / 2, TAU), mat);
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.8, 1.48, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0xf5f1ea, side: THREE.BackSide, roughness: 0.4 }));
      const floor = new THREE.Mesh(new THREE.CircleGeometry(0.8, 40), new THREE.MeshStandardMaterial({ color: 0xf5f1ea, roughness: 0.4 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.5;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.87, 0.03, 10, 64), this.#tintMat()); rim.rotation.x = Math.PI / 2; rim.position.y = 0.75;
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 16, 36, Math.PI), this.#tintMat());
      handle.rotation.z = -Math.PI / 2; handle.position.set(0.85, 0.02, 0); handle.scale.set(1.15, 1.1, 1);
      this.group.add(inner, floor, rim, handle);
    } else { // gorra: copa con faldón, visera curva, botón y ojales
      body = new THREE.Mesh(new THREE.SphereGeometry(1.3, 72, 40, 0, TAU, 0, Math.PI * 0.56), mat);
      body.scale.y = 0.85;
      const vg = new THREE.CircleGeometry(1, 40, 0, Math.PI), vp = vg.attributes.position;
      for (let k = 0; k < vp.count; k++) { // media luna que se curva hacia abajo en los lados
        const x = vp.getX(k), y = vp.getY(k);
        vp.setXYZ(k, x * 1.18, -0.02 - 0.22 * x * x - 0.10 * y * y, y * 1.12 + 0.0);
      }
      vg.computeVertexNormals();
      const visor = new THREE.Mesh(vg, this.#tintMat({ roughness: 0.8 })); visor.position.set(0, -0.06, 1.12); visor.rotation.x = 0.16; visor.scale.set(0.92, 1, 0.92); visor.scale.z = 1;
      visor.geometry.rotateX(0); // ya está en el plano XZ (y=profundidad)
      const edge = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 8, 48, Math.PI), this.#tintMat()); edge.visible = false;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), this.#tintMat()); knob.position.y = 1.3 * 0.85 + 0.01;
      const band = new THREE.Mesh(new THREE.TorusGeometry(1.29, 0.04, 8, 72), this.#tintMat({ roughness: 0.9 })); band.rotation.x = Math.PI / 2; band.position.y = -1.3 * 0.85 * Math.cos(Math.PI * 0.56) * -1 * -1 + 0;
      band.position.y = 1.3 * 0.85 * Math.cos(Math.PI * 0.56);
      band.scale.set(1 - 0.0, 1, 1);
      this.group.add(visor, knob, band);
      for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU + Math.PI / 6, ey = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 14), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.6, roughness: 0.4 })); const th = 0.45, r = 1.3 * Math.sin(th);
        if (i % 3 === 0) continue; ey.position.set(r * Math.cos(a), 1.3 * 0.85 * Math.cos(th), r * Math.sin(a)); ey.lookAt(ey.position.clone().multiplyScalar(2)); this.group.add(ey); }
      this.group.position.y = -0.3;
    }
    body.userData.wrap = true; this.group.add(body); this.hit.push(body);
  }

  #fit() {
    const dims = this.def && (this.surf?.layout === 'flat' || this.surf?.layout === 'atlas' || this.surf?.layout === 'decal') ? { w: this.def.w, h: this.def.h + (this.def.kind === 'hood' ? 0.35 : 0) } : { w: 2.8, h: (this.id === 'gorra' && !MODELS.gorra) ? 2.6 : 3.0 };
    const fov = this.camera.fov * Math.PI / 180, asp = this.camera.aspect || 1;
    const d = Math.max(dims.h / (2 * Math.tan(fov / 2)), dims.w / (2 * Math.tan(fov / 2) * asp)) * 1.12 + 0.6;
    this.dist = d;
    this.camera.position.set(0, (this.id === 'gorra' && !MODELS.gorra) ? d * 0.3 : 0.0, d); this.controls.target.set(0, (this.id === 'gorra' && !MODELS.gorra) ? 0.2 : 0, 0); this.controls.update();
    this.group.position.y = (this.id === 'gorra' && !MODELS.gorra) ? -0.45 : 0;
  }

  // ---------- pintura de texturas ----------
  #paint() {
    const S = this.surf;
    if (S.layout === 'flat') {
      for (const side of ['front', 'back']) {
        const s = S.sides[side], ctx = s.cv.getContext('2d'), W = S.W, H = S.H;
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        const path = this.def.path(side, W, H);
        ctx.clip(path);
        if (this.def.kind === 'hood') { // cuerpo en un color; mangas y capucha en otro
          ctx.fillStyle = this.color2; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = this.color; ctx.beginPath();
          [[.38,.235],[.62,.235],[.715,.43],[.715,1],[.285,1],[.285,.43]].forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * W, y * H)); ctx.closePath(); ctx.fill();
        } else { ctx.fillStyle = this.color; ctx.fillRect(0, 0, W, H); }
        const g = ctx.createRadialGradient(W * 0.5, H * 0.35, H * 0.05, W * 0.5, H * 0.5, H * 0.75);
        g.addColorStop(0, 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0.08)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        this.#grain(ctx, W, H);
        this.#details(ctx, side, W, H);
        ctx.lineWidth = 22; ctx.strokeStyle = 'rgba(0,0,0,0.07)'; ctx.stroke(path);
        this.#drawDesigns(ctx, side, s.win);
        ctx.restore();
        s.tex.needsUpdate = true;
      }
    } else if (S.layout === 'decal') {
      for (const side of ['front', 'back']) {
        const sd = S.sides[side], ctx = sd.cv.getContext('2d');
        ctx.clearRect(0, 0, S.W, S.H); this.#drawDesigns(ctx, side, sd.win); sd.tex.needsUpdate = true;
      }
    } else if (S.layout === 'atlas') {
      const { cv, W, H } = S, ctx = cv.getContext('2d');
      ctx.fillStyle = this.color; ctx.fillRect(0, 0, W, H);
      this.#grain(ctx, W, H);
      for (const side of ['front', 'back']) {
        const win = S.sides[side].win;
        ctx.save(); ctx.beginPath(); ctx.rect(win.x, win.y, win.w, win.h); ctx.clip();
        if (S.rot180) { ctx.translate(win.x + win.w / 2, win.y + win.h / 2); ctx.scale(1, -1); ctx.translate(-(win.x + win.w / 2), -(win.y + win.h / 2)); }
        this.#drawDesigns(ctx, side, win); ctx.restore();
      }
      S.tex.needsUpdate = true;
    } else {
      const { cv, W, H } = S, ctx = cv.getContext('2d');
      ctx.fillStyle = this.color; ctx.fillRect(0, 0, W, H);
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(0,0,0,.10)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      if (this.id === 'gorra') { // costuras de los gajos
        ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 5;
        for (let i = 0; i < 6; i++) { const x = (i / 6) * W; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      }
      for (const side of ['front', 'back']) {
        const win = S.sides[side].win;
        ctx.save(); ctx.beginPath(); ctx.rect(win.x, win.y, win.w, win.h); ctx.clip();
        this.#drawDesigns(ctx, side, win); ctx.restore();
      }
      S.tex.needsUpdate = true;
    }
  }
  #grain(ctx, W, H) {
    if (!Viewer.noise) {
      const n = document.createElement('canvas'); n.width = n.height = 96;
      const c = n.getContext('2d'), img = c.createImageData(96, 96);
      for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 16; }
      c.putImageData(img, 0, 0); Viewer.noise = n;
    }
    ctx.fillStyle = ctx.createPattern(Viewer.noise, 'repeat'); ctx.fillRect(0, 0, W, H);
  }
  #details(ctx, side, W, H) {
    const k = this.def.kind, c = this.color, dark = shade(c, -0.22), darker = shade(c, -0.35);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const neckPath = this.def.path(side, W, H);
    if (k === 'tee' || k === 'polo' || k === 'sweat') { // cuello acanalado
      ctx.save(); ctx.lineWidth = k === 'tee' || k === 'polo' ? 26 : 34; ctx.strokeStyle = dark;
      const p0 = (k === 'sweat' || k === 'hood') ? [.40, .04] : [.38, .05];
      const depth = (side === 'front' ? this.def.neck : this.def.neck * 0.32) * H;
      ctx.beginPath(); ctx.moveTo((1 - p0[0]) * W, p0[1] * H); ctx.quadraticCurveTo(0.5 * W, p0[1] * H + depth * 2, p0[0] * W, p0[1] * H); ctx.stroke(); ctx.restore();
    }
    if (k === 'tee' || k === 'polo') { // dobladillo
      ctx.setLineDash([16, 12]); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.28)';
      const y = (this.def.h > 2.5 ? 0.93 : 0.92) * H;
      ctx.beginPath(); ctx.moveTo(.27 * W, y); ctx.lineTo(.73 * W, y); ctx.stroke(); ctx.setLineDash([]);
    }
    if (k === 'polo') {
      if (side === 'front') {
        ctx.fillStyle = shade(c, -0.10); ctx.strokeStyle = darker; ctx.lineWidth = 5;
        for (const m of [1, -1]) {
          const X = x => (m === 1 ? x : 1 - x) * W;
          ctx.beginPath(); ctx.moveTo(X(.36), .04 * H); ctx.lineTo(X(.495), .19 * H); ctx.lineTo(X(.42), .235 * H); ctx.lineTo(X(.29), .075 * H); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.strokeStyle = darker; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(.5 * W, .19 * H); ctx.lineTo(.5 * W, .40 * H); ctx.stroke();
        ctx.fillStyle = darker; for (const yy of [.25, .32, .38]) { ctx.beginPath(); ctx.arc(.5 * W + 14, yy * H, 8, 0, TAU); ctx.fill(); }
      } else { ctx.strokeStyle = shade(c, -0.10); ctx.lineWidth = 30; ctx.beginPath(); ctx.moveTo(.37 * W, .052 * H); ctx.lineTo(.63 * W, .052 * H); ctx.stroke(); }
    }
    if (k === 'sweat') { // puños y cintura acanalados
      ctx.fillStyle = 'rgba(0,0,0,.13)';
      ctx.fillRect(0, .90 * H, W, H);
      ctx.save(); ctx.beginPath(); ctx.rect(0, .76 * H, .30 * W, .3 * H); ctx.rect(.70 * W, .76 * H, .3 * W, .3 * H); ctx.clip();
      ctx.fillStyle = 'rgba(0,0,0,.13)'; ctx.fillRect(0, 0, W, H); ctx.restore();
      ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = 3;
      for (let x = .28; x < .72; x += .02) { ctx.beginPath(); ctx.moveTo(x * W, .90 * H); ctx.lineTo(x * W, .96 * H); ctx.stroke(); }
    }
    if (k === 'hood') {
      const X = (v) => v * W, Y = (v) => v * H, c2 = this.color2, d2 = shade(c2, -0.25), dd = shade(c2, -0.5);
      ctx.save();
      // pretina y puños acanalados (más oscuros, con rayitas)
      const rib = (poly, lines) => { ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); poly.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](X(x), Y(y))); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 3; lines.forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(X(a[0]), Y(a[1])); ctx.lineTo(X(b[0]), Y(b[1])); ctx.stroke(); }); };
      const waist = []; for (let x = .29; x < .715; x += .018) waist.push([[x, .905], [x, .96]]);
      rib([[.285, .905], [.715, .905], [.715, 1], [.285, 1]], waist);
      for (const m of [1, -1]) { const Xm = (x) => (m === 1 ? x : 1 - x);
        const lines = []; for (let i = 0; i <= 8; i++) { const t = i / 8, x = .045 + (.15 - .045) * t, y = .93 + .03 * t; lines.push([[Xm(x), y], [Xm(x + .017), y - .09]]); }
        rib([[Xm(.045), .93], [Xm(.15), .96], [Xm(.167), .87], [Xm(.062), .84]], lines);
      }
      // costuras raglán (del cuello a la axila)
      ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 4; ctx.setLineDash([14, 8]);
      for (const m of [1, -1]) { const Xm = (x) => X(m === 1 ? x : 1 - x); ctx.beginPath(); ctx.moveTo(Xm(.38), Y(.235)); ctx.lineTo(Xm(.285), Y(.43)); ctx.stroke(); }
      ctx.setLineDash([]);
      if (side === 'front') {
        // abertura de la capucha: interior oscuro de felpa
        ctx.beginPath(); ctx.moveTo(X(.362), Y(.245)); ctx.bezierCurveTo(X(.34), Y(.13), X(.41), Y(.062), X(.5), Y(.062)); ctx.bezierCurveTo(X(.59), Y(.062), X(.66), Y(.13), X(.638), Y(.245)); ctx.quadraticCurveTo(X(.5), Y(.30), X(.362), Y(.245)); ctx.closePath();
        const gr = ctx.createLinearGradient(0, Y(.06), 0, Y(.3)); gr.addColorStop(0, dd); gr.addColorStop(1, shade(c2, -0.38)); ctx.fillStyle = gr; ctx.fill();
        ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 2;
        for (let y = .06; y < .3; y += .012) { ctx.beginPath(); ctx.moveTo(X(.3), Y(y)); ctx.lineTo(X(.7), Y(y)); ctx.stroke(); } ctx.restore();
        // borde de la capucha y la "V" que cae sobre el pecho
        ctx.strokeStyle = d2; ctx.lineWidth = 9; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(X(.362), Y(.245)); ctx.bezierCurveTo(X(.34), Y(.13), X(.41), Y(.062), X(.5), Y(.062)); ctx.bezierCurveTo(X(.59), Y(.062), X(.66), Y(.13), X(.638), Y(.245)); ctx.stroke();
        ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(X(.362), Y(.245)); ctx.quadraticCurveTo(X(.5), Y(.30), X(.638), Y(.245)); ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,.10)'; ctx.beginPath(); ctx.moveTo(X(.34), Y(.255)); ctx.lineTo(X(.5), Y(.345)); ctx.lineTo(X(.66), Y(.255)); ctx.quadraticCurveTo(X(.5), Y(.30), X(.34), Y(.255)); ctx.fill();
        // cordones
        ctx.strokeStyle = shade(c2, 0.5); ctx.lineWidth = 6; ctx.fillStyle = shade(c2, 0.5);
        for (const x of [.455, .545]) { ctx.beginPath(); ctx.moveTo(X(x), Y(.31)); ctx.lineTo(X(x + (x < .5 ? -.008 : .008)), Y(.50)); ctx.stroke(); ctx.fillRect(X(x) - 6, Y(.50), 12, 24); }
        // bolsillo canguro
        const col = this.color; ctx.strokeStyle = shade(col, -0.3); ctx.lineWidth = 6; ctx.fillStyle = 'rgba(0,0,0,.06)';
        ctx.beginPath(); ctx.moveTo(X(.355), Y(.63)); ctx.lineTo(X(.645), Y(.63)); ctx.lineTo(X(.70), Y(.88)); ctx.lineTo(X(.30), Y(.88)); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(.355), Y(.64)); ctx.lineTo(X(.645), Y(.64)); ctx.stroke();
      } else {
        // por detrás: la capucha cuelga, con su costura central
        ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(X(.5), Y(.02)); ctx.quadraticCurveTo(X(.505), Y(.13), X(.5), Y(.24)); ctx.stroke();
        ctx.strokeStyle = shade(c2, -0.2); ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(X(.345), Y(.245)); ctx.quadraticCurveTo(X(.5), Y(.275), X(.655), Y(.245)); ctx.stroke();
      }
      ctx.restore();
    }
    if (k === 'key') { ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.stroke(neckPath); }
  }
  #drawDesigns(ctx, side, win) {
    for (const d of this.designs) {
      if (d.side !== side || !d.img) continue;
      const { dw, dh } = this.#size(d, win);
      ctx.save();
      ctx.translate(win.x + d.x * win.w, win.y + d.y * win.h); ctx.rotate(d.rot * Math.PI / 180);
      ctx.drawImage(d.img, -dw / 2, -dh / 2, dw, dh);
      if (this.showSel && d.id === this.selectedId) {
        ctx.setLineDash([14, 10]); ctx.lineWidth = 5; ctx.strokeStyle = '#3E5C8A'; ctx.strokeRect(-dw / 2 - 8, -dh / 2 - 8, dw + 16, dh + 16);
        ctx.setLineDash([]); ctx.fillStyle = '#3E5C8A';
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.beginPath(); ctx.arc(sx * (dw / 2 + 8), sy * (dh / 2 + 8), 9, 0, TAU); ctx.fill(); }
      }
      ctx.restore();
    }
  }
  #size(d, win) { const dw = d.w * win.w; return { dw, dh: dw * (d.aspect || 1) }; }

  // ---------- interacción ----------
  #ray(e) {
    const rc = this.renderer.domElement.getBoundingClientRect();
    this.raycaster.setFromCamera(new THREE.Vector2(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1), this.camera);
    this.group.updateMatrixWorld(true);
    return this.raycaster.intersectObjects(this.hit, false)[0] || null;
  }
  #where(hit) { // → { side, lx, ly } con coordenadas normalizadas dentro de la ventana de impresión
    const S = this.surf; if (!hit || (!hit.uv && S.layout !== 'decal')) return null;
    if (S.layout === 'flat') return { side: hit.object.userData.side, lx: hit.uv.x, ly: 1 - hit.uv.y };
    if (S.layout === 'decal') {
      const p = S.root.worldToLocal(hit.point.clone()), nz = hit.face ? hit.face.normal.z : 0;
      const side = nz >= 0 ? 'front' : 'back';
      const lx = side === 'front' ? (p.x - S.win.x0) / S.ww : (S.win.x1 - p.x) / S.ww, ly = 1 - (p.y - S.win.y0) / S.wh;
      if (lx < -0.15 || lx > 1.15 || ly < -0.15 || ly > 1.15) return null;
      return { side, lx, ly };
    }
    if (S.layout === 'atlas') {
      let side = hit.object.userData.side;
      const px = hit.uv.x * S.W, py = hit.uv.y * S.H;
      if (!side) for (const k of ['front', 'back']) { const w = S.sides[k].win; if (px >= w.x - 8 && px <= w.x + w.w + 8 && py >= w.y - 8 && py <= w.y + w.h + 8) side = k; }
      const w = S.sides[side]?.win; if (!w) return null;
      let lx = (px - w.x) / w.w, ly = (py - w.y) / w.h; if (S.rot180) ly = 1 - ly;
      return { side, lx, ly };
    }
    const px = hit.uv.x * S.W, py = (1 - hit.uv.y) * S.H;
    for (const side of ['front', 'back']) {
      const w = S.sides[side].win;
      if (px >= w.x - w.w * 0.2 && px <= w.x + w.w * 1.2 && py >= w.y - w.h * 0.2 && py <= w.y + w.h * 1.2) return { side, lx: (px - w.x) / w.w, ly: (py - w.y) / w.h };
    }
    return null;
  }
  #winOf(side) { const S = this.surf; return S.layout === 'flat' ? S.sides[side].win : S.sides[side].win; }
  #hitDesign(side, lx, ly) {
    const win = this.#winOf(side);
    for (let i = this.designs.length - 1; i >= 0; i--) {
      const d = this.designs[i]; if (d.side !== side || !d.img) continue;
      const { dw, dh } = this.#size(d, win);
      const dx = (lx - d.x) * win.w, dy = (ly - d.y) * win.h, a = -d.rot * Math.PI / 180;
      const rx = dx * Math.cos(a) - dy * Math.sin(a), ry = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(rx) <= dw / 2 + 12 && Math.abs(ry) <= dh / 2 + 12) return d;
    }
    return null;
  }
  #down(e) {
    if (!this.surf || e.button > 0) return;
    const w = this.#where(this.#ray(e)); if (!w) return;
    const d = this.#hitDesign(w.side, w.lx, w.ly); if (!d) return;
    this.controls.enabled = false; this.controls.autoRotate = false;
    this.drag = { id: d.id, side: w.side, ox: w.lx - d.x, oy: w.ly - d.y, pid: e.pointerId };
    this.selectedId = d.id; this.onSelect(d.id); this.#paint();
    e.stopPropagation();
  }
  #move(e) {
    if (!this.drag || e.pointerId !== this.drag.pid) return;
    const w = this.#where(this.#ray(e)); if (!w || w.side !== this.drag.side) return;
    const d = this.designs.find(x => x.id === this.drag.id); if (!d) return;
    d.x = Math.min(1, Math.max(0, w.lx - this.drag.ox)); d.y = Math.min(1, Math.max(0, w.ly - this.drag.oy));
    this.#paint(); this.onChange();
  }
  #up(e) { if (this.drag && e.pointerId === this.drag.pid) { this.drag = null; this.controls.enabled = true; } }

  #resize() {
    const w = this.el.clientWidth || 300, h = this.el.clientHeight || 300;
    this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.surf) this.#fit();
  }
  #loop() {
    requestAnimationFrame(() => this.#loop());
    if (!this.el.offsetParent) return; // oculto: no gastar batería
    const dr = this.targetRot - this.group.rotation.y;
    if (Math.abs(dr) > 0.002) this.group.rotation.y += dr * 0.12;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

// ---------- tejidos (se dibujan una sola vez) ----------
Viewer.noise2 = (x, y) => { // ruido suave 0..1
  const h = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
};
Viewer.knitBump = () => { // punto jersey: pequeñas "V" que se repiten
  if (Viewer._knit) return Viewer._knit;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
  c.fillStyle = '#808080'; c.fillRect(0, 0, 64, 64); c.lineCap = 'round'; c.lineWidth = 3;
  for (let y = 0; y < 64; y += 8) for (let x = 0; x < 64; x += 8) {
    c.strokeStyle = '#b8b8b8'; c.beginPath(); c.moveTo(x + 1, y + 1); c.lineTo(x + 4, y + 7); c.stroke();
    c.strokeStyle = '#555'; c.beginPath(); c.moveTo(x + 7, y + 1); c.lineTo(x + 4, y + 7); c.stroke();
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 24); t.anisotropy = 4;
  return (Viewer._knit = t);
};
Viewer.ribBump = () => { // canalé del cuello: rayitas
  if (Viewer._rib) return Viewer._rib;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 8; const c = cv.getContext('2d');
  c.fillStyle = '#808080'; c.fillRect(0, 0, 64, 8);
  for (let x = 0; x < 64; x += 4) { c.fillStyle = '#c0c0c0'; c.fillRect(x, 0, 2, 8); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1);
  return (Viewer._rib = t);
};
