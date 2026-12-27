import * as THREE from '../vendor/three/build/three.module.js';
import { OrbitControls } from '../vendor/three/examples/jsm/controls/OrbitControls.js';
export { THREE };

export function ambiance(rendu, couleur) {
  const studio = new THREE.Scene(), pan = (c, i, p, s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(...p); studio.add(m); };
  studio.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: couleur || 0x26313F, side: THREE.BackSide })));
  pan(0xffffff, 9, [0, 14, 0], [12, .4, 7]); pan(0xDCE9FF, 6, [-14, 4, 5], [.4, 8, 10]); pan(0xFFE3B0, 7, [13, 5, -4], [.4, 7, 7]); pan(0xffffff, 3, [2, 2, 15], [9, 3, .4]);
  const pm = new THREE.PMREMGenerator(rendu), env = pm.fromScene(studio, .03); pm.dispose();
  studio.traverse(x => { if (x.isMesh) { x.geometry.dispose(); x.material.dispose(); } });
  return env;
}

export function creer(hote, O, o) {
  const petit = matchMedia('(pointer: coarse)').matches;
  let rendu;
  try { rendu = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false }); } catch (e) { throw new Error('webgl'); }
  rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, petit ? 1.6 : 2));
  rendu.outputColorSpace = THREE.SRGBColorSpace; rendu.toneMapping = THREE.ACESFilmicToneMapping; rendu.toneMappingExposure = o.exposition || 1.05;
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFSoftShadowMap;
  hote.prepend(rendu.domElement); rendu.domElement.setAttribute('role', 'img'); rendu.domElement.setAttribute('aria-label', o.nom || ''); rendu.domElement.dataset.noSwipe = '';
  const scene = new THREE.Scene(); if (o.fond != null) scene.background = new THREE.Color(o.fond);
  const cam = new THREE.PerspectiveCamera(o.fov || 38, 1, .1, 400); cam.position.set(...o.camera);
  const ctrl = new OrbitControls(cam, rendu.domElement);
  ctrl.target.set(...(o.cible || [0, 0, 0])); ctrl.enableDamping = true; ctrl.dampingFactor = .09; ctrl.enablePan = false;
  ctrl.minDistance = o.min || 4; ctrl.maxDistance = o.max || 40; ctrl.maxPolarAngle = o.angleMax || 1.5; if (o.angleMin) ctrl.minPolarAngle = o.angleMin;
  ctrl.autoRotateSpeed = .5;
  const env = ambiance(rendu, o.ambiance); scene.environment = env.texture; scene.environmentIntensity = o.env == null ? .75 : o.env;
  const soleil = new THREE.DirectionalLight(o.couleurSoleil || 0xFFF4E0, o.soleil == null ? 2.2 : o.soleil); soleil.position.set(...(o.posSoleil || [6, 12, 7])); soleil.castShadow = true;
  const c = o.champ || 9; Object.assign(soleil.shadow.camera, { left: -c, right: c, top: c, bottom: -c, near: 1, far: 60 }); soleil.shadow.mapSize.setScalar(petit ? 1024 : 2048); soleil.shadow.bias = -.0006; soleil.shadow.normalBias = .03; scene.add(soleil);
  if (o.hemi) scene.add(new THREE.HemisphereLight(...o.hemi));

  const boucles = new Set(), anims = new Set(); let raf = 0, mort = false, vu = true, avant = 0, L = 0, H = 0;
  const taille = () => {
    const w = hote.clientWidth; if (!w) return; const h = o.hauteur ? o.hauteur(w) : Math.round(Math.min(Math.max(w * .56, 340), 620, innerHeight * .74));
    if (w === L && h === H) return; L = w; H = h; rendu.setSize(w, h, false); rendu.domElement.style.height = h + 'px'; cam.aspect = w / h;
    cam.fov = (o.fov || 38) * (cam.aspect < 1.25 ? Math.min(1.5, 1.25 / cam.aspect) : 1); cam.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(taille); ro.observe(hote);
  const io = new IntersectionObserver(e => { vu = e[0].isIntersecting; if (vu) lancer(); }); io.observe(hote);
  const vis = () => lancer(); document.addEventListener('visibilitychange', vis);
  function image(ts) {
    raf = 0; if (mort || !vu || document.hidden || !hote.isConnected) { avant = 0; return; }
    const dt = Math.min(.05, avant ? (ts - avant) / 1000 : .016); avant = ts;
    anims.forEach(a => { a.t = Math.min(1, a.t + dt / a.d); a.f(a.e(a.t)); if (a.t >= 1) { anims.delete(a); a.ok(); } });
    boucles.forEach(f => f(dt, ts / 1000)); ctrl.update(dt); rendu.render(scene, cam); raf = requestAnimationFrame(image);
  }
  function lancer() { if (!raf && !mort && vu && !document.hidden) raf = requestAnimationFrame(image); }
  const rayon = new THREE.Raycaster(), souris = new THREE.Vector2();
  const viser = (e, objets) => { const r = rendu.domElement.getBoundingClientRect(); souris.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); rayon.setFromCamera(souris, cam); return rayon.intersectObjects(objets, true); };
  let bas = null;
  rendu.domElement.addEventListener('pointerdown', e => { bas = [e.clientX, e.clientY, Date.now()]; ctrl.autoRotate = false; });
  const surToucher = f => rendu.domElement.addEventListener('pointerup', e => { if (bas && Math.hypot(e.clientX - bas[0], e.clientY - bas[1]) < 8 && Date.now() - bas[2] < 600) f(e); });
  const doux = x => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const animer = (d, f, e) => new Promise(ok => { if (O.reduit() || document.hidden) { f(1); ok(); return; } anims.add({ d, f, t: 0, e: e || doux, ok }); lancer(); });
  const viserVers = (pos, cible, d) => { const p0 = cam.position.clone(), c0 = ctrl.target.clone(), p1 = new THREE.Vector3(...pos), c1 = new THREE.Vector3(...cible); return animer(d || 1.1, k => { cam.position.lerpVectors(p0, p1, k); ctrl.target.lerpVectors(c0, c1, k); }); };
  function detruire() {
    mort = true; if (raf) cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', vis); ctrl.dispose();
    scene.traverse(x => { if (x.geometry) x.geometry.dispose(); (Array.isArray(x.material) ? x.material : x.material ? [x.material] : []).forEach(m => { Object.values(m).forEach(v => { if (v && v.isTexture) v.dispose(); }); m.dispose(); }); });
    env.dispose(); rendu.dispose(); rendu.forceContextLoss(); rendu.domElement.remove();
  }
  taille(); lancer();
  return { THREE, scene, cam, ctrl, rendu, soleil, boucle: f => { boucles.add(f); return () => boucles.delete(f); }, viser, surToucher, animer, viserVers, detruire, doux };
}

export const metal = (c, m, r, plus) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, ...(plus || {}) });
export function piece(parent, geo, mat, pos, rot) {
  const m = new THREE.Mesh(geo, mat); if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
export const boite = (x, y, z, r) => {
  const k = Math.min(r == null ? .04 : r, x / 2.01, y / 2.01, z / 2.01); if (k <= 0) return new THREE.BoxGeometry(x, y, z);
  const s = new THREE.Shape(), a = x / 2 - k, b = y / 2 - k; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, z - 2 * k), bevelThickness: k, bevelSize: k, bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, -(z - 2 * k) / 2); return g;
};
export const cyl = (r, h, n, r2) => new THREE.CylinderGeometry(r2 == null ? r : r2, r, h, n || 40);
export function engrenage(z, r, ep, alesage) {
  const s = new THREE.Shape(), m = 2 * r / z, ra = r + m, rp = r - 1.2 * m;
  for (let i = 0; i < z; i++) { const p = i / z * Math.PI * 2, q = Math.PI / z; [[rp, -.62], [ra, -.27], [ra, .27], [rp, .62]].forEach(([k, d], j) => { const x = Math.cos(p + d * q) * k, y = Math.sin(p + d * q) * k; i || j ? s.lineTo(x, y) : s.moveTo(x, y); }); }
  s.closePath(); if (alesage) { const h = new THREE.Path(); h.absarc(0, 0, alesage, 0, Math.PI * 2, true); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: ep, bevelEnabled: false, curveSegments: 20 }); g.translate(0, 0, -ep / 2); return g;
}
export function affiche(l, h, dessin) {
  const c = document.createElement('canvas'); c.width = l; c.height = h; dessin(c.getContext('2d'), l, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
