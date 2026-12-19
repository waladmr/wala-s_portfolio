/* =====================================================================
   Modèles 3D (CAO) — visionneuse façon SOLIDWORKS / CATIA, et conversion STEP → GLB
   - visionneuse(conteneur, url, infos) : rotation (clic gauche / 1 doigt), panoramique (clic droit / 2 doigts),
     zoom (molette / pincement), vues standard, styles d'affichage, coupe, arbre des pièces, sélection, trièdre.
   - convertirStep(octets) : lit un fichier STEP (moteur OpenCascade, occt-import-js) et rend un groupe three.js.
   - exporterGlb(groupe), miniature(groupe) : fichier léger publié et image d'aperçu.
   Bibliothèques : three.js (MIT) et occt-import-js (LGPL), dans js/vendor/ (non modifiées).
   ===================================================================== */
import * as THREE from '../vendor/three/build/three.module.js';
import { OrbitControls } from '../vendor/three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { GLTFExporter } from '../vendor/three/examples/jsm/exporters/GLTFExporter.js';

const BASE = new URL('../', import.meta.url).href;              // …/js/
const GRIS = 0x9aa7b8;                                           // couleur par défaut des pièces (acier peint)

/* ---------------------------------------------------------------------
   Conversion STEP → groupe three.js (dans le navigateur, une seule fois, par le fondateur)
   --------------------------------------------------------------------- */
let occtPret = null;
function chargerOcct() {
  if (occtPret) return occtPret;
  occtPret = new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = BASE + 'vendor/occt/occt-import-js.js';
    s.onload = () => window.occtimportjs({ locateFile: f => BASE + 'vendor/occt/' + f }).then(ok, ko);
    s.onerror = () => { occtPret = null; ko(new Error('Moteur STEP introuvable')); };
    document.head.appendChild(s);
  });
  return occtPret;
}

export async function convertirStep(octets, qualite = 'normale') {
  const occt = await chargerOcct();
  const finesse = { brouillon: [0.004, 0.8], normale: [0.0015, 0.5], fine: [0.0006, 0.3] }[qualite] || [0.0015, 0.5];
  const r = occt.ReadStepFile(new Uint8Array(octets), {
    linearUnit: 'millimeter', linearDeflectionType: 'bounding_box_ratio', linearDeflection: finesse[0], angularDeflection: finesse[1]
  });
  if (!r || !r.success) throw new Error('Fichier STEP illisible');
  let nbFaces = 0;
  const maillages = r.meshes.map((m, i) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(m.attributes.position.array, 3));
    if (m.attributes.normal) g.setAttribute('normal', new THREE.Float32BufferAttribute(m.attributes.normal.array, 3));
    if (m.index) g.setIndex(m.index.array);
    if (!m.attributes.normal) g.computeVertexNormals();
    nbFaces += (m.brep_faces || []).length;
    const base = m.color ? new THREE.Color(m.color[0], m.color[1], m.color[2]) : new THREE.Color(GRIS);
    // couleurs propres à certaines faces (STEP) : un matériau par couleur
    const faces = (m.brep_faces || []).filter(f => f.color);
    let materiau;
    if (faces.length && m.index) {
      const mats = [materiauCao(base)], parCouleur = {};
      g.clearGroups();
      let pos = 0;
      (m.brep_faces || []).forEach(f => {
        const debut = f.first * 3, fin = (f.last + 1) * 3;
        if (debut > pos) g.addGroup(pos, debut - pos, 0);
        let k = 0;
        if (f.color) { const cle = f.color.join(','); k = parCouleur[cle] ?? (parCouleur[cle] = mats.push(materiauCao(new THREE.Color(...f.color))) - 1); }
        g.addGroup(debut, fin - debut, k); pos = fin;
      });
      if (pos < m.index.array.length) g.addGroup(pos, m.index.array.length - pos, 0);
      materiau = mats;
    } else materiau = materiauCao(base);
    const mesh = new THREE.Mesh(g, materiau);
    mesh.name = m.name || ('Pièce ' + (i + 1));
    return mesh;
  });
  // arborescence de l'assemblage (sous-ensembles et pièces)
  const noeud = n => {
    const grp = new THREE.Group(); grp.name = n.name || '';
    (n.meshes || []).forEach(i => { const m = maillages[i]; if (m) grp.add(m.parent ? m.clone() : m); });
    (n.children || []).forEach(c => grp.add(noeud(c)));
    return grp;
  };
  const groupe = noeud(r.root);
  if (!groupe.name) groupe.name = 'Assemblage';
  // STEP : Z vers le haut (CATIA, SOLIDWORKS « Z en haut ») ou Y : on garde le repère du fichier
  const boite = new THREE.Box3().setFromObject(groupe), t = boite.getSize(new THREE.Vector3());
  return { groupe, nbPieces: maillages.length, nbFaces, dimensions: `${fmt(t.x)} × ${fmt(t.y)} × ${fmt(t.z)} mm` };
}
const fmt = v => (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString('fr-FR');
function materiauCao(couleur) {
  return new THREE.MeshStandardMaterial({ color: couleur, metalness: 0.25, roughness: 0.48, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
}

export function exporterGlb(groupe) {
  return new Promise((ok, ko) => new GLTFExporter().parse(groupe, r => ok(r), ko, { binary: true, onlyVisible: true }));
}

/** Image d'aperçu (vue isométrique, fond transparent) : Blob WebP ou PNG. */
export async function miniature(groupe, l = 960, h = 640) {
  const rendu = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  rendu.setSize(l, h, false); rendu.setPixelRatio(1);
  const scene = new THREE.Scene(); eclairer(scene);
  const copie = groupe.clone(true); scene.add(copie); ajouterAretes(copie);
  const cam = new THREE.PerspectiveCamera(30, l / h, 0.1, 1e7);
  cadrer(cam, null, copie, 'iso', 1.15);
  rendu.render(scene, cam);
  const blob = await new Promise(r => rendu.domElement.toBlob(b => r(b), 'image/webp', 0.88));
  rendu.dispose();
  return blob || await new Promise(r => rendu.domElement.toBlob(r, 'image/png'));
}

/* ---------------------------------------------------------------------
   Outils communs
   --------------------------------------------------------------------- */
function eclairer(scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.1));
  const d1 = new THREE.DirectionalLight(0xffffff, 1.6); d1.position.set(1, 1.4, 1.2); scene.add(d1);
  const d2 = new THREE.DirectionalLight(0xdde6ff, 0.7); d2.position.set(-1.2, -0.4, -1); scene.add(d2);
  const d3 = new THREE.DirectionalLight(0xffffff, 0.35); d3.position.set(0, -1, 0.3); scene.add(d3);
}
const ARETES = new THREE.LineBasicMaterial({ color: 0x14181f, transparent: true, opacity: 0.85 });
function ajouterAretes(racine) {
  const liste = [];
  racine.traverse(o => { if (o.isMesh && !o.userData.aretes) liste.push(o); });
  liste.forEach(m => {
    const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 22), ARETES.clone());
    l.userData.estArete = true; l.raycast = () => {};
    m.add(l); m.userData.aretes = l;
  });
}
const VUES = {
  iso: [1, 0.8, 1], face: [0, 0, 1], arriere: [0, 0, -1], dessus: [0, 1, 0.0001], dessous: [0, -1, 0.0001], droite: [1, 0, 0], gauche: [-1, 0, 0]
};
function cadrer(cam, ctrl, objet, vue, marge = 1.25) {
  const b = new THREE.Box3().setFromObject(objet), c = b.getCenter(new THREE.Vector3()), r = b.getBoundingSphere(new THREE.Sphere()).radius || 1;
  const dir = new THREE.Vector3(...(VUES[vue] || VUES.iso)).normalize();
  const dist = r * marge / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2));
  cam.position.copy(c).addScaledVector(dir, dist);
  cam.near = Math.max(dist / 1000, 0.01); cam.far = dist * 100; cam.up.set(0, 1, 0);
  cam.lookAt(c); cam.updateProjectionMatrix();
  if (ctrl) { ctrl.target.copy(c); ctrl.update(); }
  return { centre: c, rayon: r };
}

/* ---------------------------------------------------------------------
   Visionneuse
   --------------------------------------------------------------------- */
const ICONES = {
  ajuster: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  vues: '<path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  style: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 0 0 16z" fill="currentColor"/>',
  coupe: '<path d="M4 20 20 4M7 4h13v13"/>',
  arbre: '<path d="M5 4h6v5H5zM13 15h6v5h-6zM8 9v8.5h5"/>',
  rotation: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/>',
  plein: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  fermer: '<path d="m6 6 12 12M18 6 6 18"/>'
};
const ico = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[n]}</svg>`;

export async function visionneuse(hote, source, infos = {}) {
  const T = infos.t || (x => x);                 // traduction (portfolio en 4 langues)
  hote.classList.add('cao');
  hote.innerHTML = `<div class="cao-scene"></div>
    <div class="cao-barre" role="toolbar" aria-label="${T("Outils d'affichage")}">
      <button type="button" data-a="ajuster" title="${T("Ajuster à la fenêtre (F)")}">${ico('ajuster')}</button>
      <span class="cao-menu"><button type="button" data-a="vues" title="${T("Vues standard")}">${ico('vues')}</button>
        <span class="cao-liste" hidden>${[['iso', 'Isométrique'], ['face', 'Face'], ['dessus', 'Dessus'], ['droite', 'Droite'], ['gauche', 'Gauche'], ['arriere', 'Arrière'], ['dessous', 'Dessous']].map(([k, n]) => `<button type="button" data-vue="${k}">${T(n)}</button>`).join('')}</span></span>
      <span class="cao-menu"><button type="button" data-a="style" title="${T("Style d'affichage")}">${ico('style')}</button>
        <span class="cao-liste" hidden><button type="button" data-style="aretes" class="on">${T("Ombré avec arêtes")}</button><button type="button" data-style="ombre">${T('Ombré')}</button><button type="button" data-style="filaire">${T("Filaire")}</button><button type="button" data-style="xray">${T("Transparent")}</button></span></span>
      <button type="button" data-a="coupe" title="${T("Vue en coupe")}">${ico('coupe')}</button>
      <button type="button" data-a="arbre" title="${T("Arbre des pièces")}">${ico('arbre')}</button>
      <button type="button" data-a="rotation" title="${T("Rotation automatique")}">${ico('rotation')}</button>
      <button type="button" data-a="plein" title="${T("Plein écran")}">${ico('plein')}</button>
    </div>
    <div class="cao-coupe" hidden><span>${T('Coupe')}</span>${['x', 'y', 'z'].map(a => `<button type="button" data-axe="${a}">${a.toUpperCase()}</button>`).join('')}<input type="range" min="0" max="1000" value="500" aria-label="${T("Position du plan de coupe")}"><button type="button" data-inverser title="${T("Inverser")}">⇄</button></div>
    <div class="cao-arbre" hidden><b>${T("Arbre des pièces")}</b><ul></ul></div>
    <div class="cao-info"><b class="cao-nom"></b><span class="cao-dim"></span></div>
    <div class="cao-aide">${T("Clic gauche : tourner · clic droit : déplacer · molette : zoom · double-clic : sélectionner")}</div>
    <div class="cao-charge"><span></span>${T("Chargement du modèle…")}</div>`;
  const zone = hote.querySelector('.cao-scene');
  const rendu = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  rendu.localClippingEnabled = true;
  rendu.outputColorSpace = THREE.SRGBColorSpace;
  zone.appendChild(rendu.domElement);
  const scene = new THREE.Scene(); eclairer(scene);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 1e7);
  const ctrl = new OrbitControls(cam, rendu.domElement);
  ctrl.enableDamping = true; ctrl.dampingFactor = 0.12; ctrl.screenSpacePanning = true; ctrl.zoomToCursor = true;
  ctrl.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN };
  ctrl.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

  // trièdre (axes X Y Z) en bas à gauche, comme dans les logiciels de CAO
  const sceneAxes = new THREE.Scene(), camAxes = new THREE.OrthographicCamera(-1.6, 1.6, 1.6, -1.6, 0.1, 10);
  const axes = new THREE.Group();
  [[0xe5484d, [1, 0, 0], 'X'], [0x30a46c, [0, 1, 0], 'Y'], [0x3e63dd, [0, 0, 1], 'Z']].forEach(([c, d, n]) => {
    axes.add(new THREE.ArrowHelper(new THREE.Vector3(...d), new THREE.Vector3(), 1, c, 0.3, 0.16));
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
    x.fillStyle = '#' + c.toString(16).padStart(6, '0'); x.font = 'bold 44px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 32, 34);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false }));
    sp.position.set(...d.map(v => v * 1.35)); sp.scale.set(0.42, 0.42, 1); axes.add(sp);
  });
  sceneAxes.add(axes);

  let modele = null, style = 'aretes', coupeAxe = null, coupeSens = 1, selection = null, anime = true, rotation = false;
  const plan = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
  const charge = hote.querySelector('.cao-charge');
  try {
    if (source && source.isObject3D) modele = source;
    else {
      const gltf = await new GLTFLoader().loadAsync(source, e => { if (e.total) charge.querySelector('span').style.width = Math.round(e.loaded / e.total * 100) + '%'; });
      modele = gltf.scene;
      // matériaux propres à chaque pièce (la sélection n'en colore qu'une)
      modele.traverse(o => { if (o.isMesh) {
        o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.side = THREE.DoubleSide; m.polygonOffset = true; m.polygonOffsetFactor = 1; m.polygonOffsetUnits = 1; });
      } });
    }
  } catch (e) {
    charge.innerHTML = T('Impossible de charger le modèle.'); throw e;
  }
  charge.remove();
  scene.add(modele); ajouterAretes(modele);
  const pieces = []; modele.traverse(o => { if (o.isMesh) pieces.push(o); });
  const boite = new THREE.Box3().setFromObject(modele), taille = boite.getSize(new THREE.Vector3());
  hote.querySelector('.cao-nom').textContent = infos.titre || '';
  hote.querySelector('.cao-dim').textContent = infos.dimensions || `${fmt(taille.x)} × ${fmt(taille.y)} × ${fmt(taille.z)} mm`;
  cadrer(cam, ctrl, modele, 'iso');

  const materiaux = () => { const l = []; pieces.forEach(p => (Array.isArray(p.material) ? p.material : [p.material]).forEach(m => l.push(m))); return l; };
  function appliquerStyle() {
    pieces.forEach(p => {
      (Array.isArray(p.material) ? p.material : [p.material]).forEach(m => {
        m.wireframe = style === 'filaire'; m.transparent = style === 'xray'; m.opacity = style === 'xray' ? 0.28 : 1; m.depthWrite = style !== 'xray'; m.needsUpdate = true;
      });
      if (p.userData.aretes) p.userData.aretes.visible = style === 'aretes' || style === 'xray';
    });
    hote.querySelectorAll('[data-style]').forEach(b => b.classList.toggle('on', b.dataset.style === style));
  }
  function appliquerCoupe() {
    const plans = coupeAxe ? [plan] : [];
    materiaux().forEach(m => { m.clippingPlanes = plans; m.needsUpdate = true; });
    pieces.forEach(p => { if (p.userData.aretes) p.userData.aretes.material.clippingPlanes = plans; });
    if (!coupeAxe) return;
    const k = { x: 'x', y: 'y', z: 'z' }[coupeAxe], v = +hote.querySelector('.cao-coupe input').value / 1000;
    const pos = boite.min[k] + (boite.max[k] - boite.min[k]) * v;
    plan.normal.set(coupeAxe === 'x' ? -coupeSens : 0, coupeAxe === 'y' ? -coupeSens : 0, coupeAxe === 'z' ? -coupeSens : 0);
    plan.constant = pos * coupeSens;
    hote.querySelectorAll('[data-axe]').forEach(b => b.classList.toggle('on', b.dataset.axe === coupeAxe));
  }
  const mats = p => (Array.isArray(p.material) ? p.material : [p.material]);
  function selectionner(m) {
    if (selection) {                                   // l'ancienne sélection reprend son aspect
      mats(selection).forEach(x => x.emissive && x.emissive.setHex(0x000000));
      if (selection.userData.aretes) selection.userData.aretes.material.color.set(0x14181f);
    }
    selection = m;
    if (m) {
      mats(m).forEach(x => x.emissive && x.emissive.setHex(0x1d4f91));
      if (m.userData.aretes) m.userData.aretes.material.color.set(0x4d8eff);
    }
    hote.querySelector('.cao-nom').textContent = m ? m.name || 'Pièce' : (infos.titre || '');
    hote.querySelectorAll('.cao-arbre li').forEach(li => li.classList.toggle('sel', !!m && li._piece === m));
  }
  // arbre des pièces : afficher / masquer, sélectionner
  const ul = hote.querySelector('.cao-arbre ul');
  pieces.forEach(p => {
    const li = document.createElement('li'); li._piece = p;
    li.innerHTML = `<input type="checkbox" checked aria-label="Afficher la pièce"><span></span>`;
    li.querySelector('span').textContent = p.name || T('Pièce');
    li.querySelector('input').onchange = e => { p.visible = e.target.checked; };
    li.querySelector('span').onclick = () => selectionner(selection === p ? null : p);
    ul.appendChild(li);
  });

  // barre d'outils
  const fermerMenus = () => hote.querySelectorAll('.cao-liste').forEach(l => l.hidden = true);
  hote.querySelector('.cao-barre').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.vue) { cadrer(cam, ctrl, modele, b.dataset.vue); fermerMenus(); return; }
    if (b.dataset.style) { style = b.dataset.style; appliquerStyle(); fermerMenus(); return; }
    const a = b.dataset.a;
    if (a === 'vues' || a === 'style') { const l = b.nextElementSibling, ouvert = !l.hidden; fermerMenus(); l.hidden = ouvert; return; }
    fermerMenus();
    if (a === 'ajuster') ajuster();
    if (a === 'coupe') { const z = hote.querySelector('.cao-coupe'); z.hidden = !z.hidden; coupeAxe = z.hidden ? null : (coupeAxe || 'x'); b.classList.toggle('on', !z.hidden); appliquerCoupe(); }
    if (a === 'arbre') { const z = hote.querySelector('.cao-arbre'); z.hidden = !z.hidden; b.classList.toggle('on', !z.hidden); }
    if (a === 'rotation') { rotation = !rotation; ctrl.autoRotate = rotation; ctrl.autoRotateSpeed = 1.2; b.classList.toggle('on', rotation); }
    if (a === 'plein') { if (document.fullscreenElement) document.exitFullscreen(); else (hote.requestFullscreen || hote.webkitRequestFullscreen || (() => {})).call(hote); }
  });
  hote.querySelectorAll('[data-axe]').forEach(b => b.onclick = () => { coupeAxe = b.dataset.axe; appliquerCoupe(); });
  hote.querySelector('[data-inverser]').onclick = () => { coupeSens = -coupeSens; appliquerCoupe(); };
  hote.querySelector('.cao-coupe input').oninput = appliquerCoupe;

  // double-clic (ou double toucher) : sélectionner la pièce sous le curseur
  const rayon = new THREE.Raycaster(), souris = new THREE.Vector2();
  rendu.domElement.addEventListener('dblclick', e => {
    const r = rendu.domElement.getBoundingClientRect();
    souris.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    rayon.setFromCamera(souris, cam);
    const t = rayon.intersectObjects(pieces.filter(p => p.visible), false).find(i => !coupeAxe || plan.distanceToPoint(i.point) >= 0);
    selectionner(t ? t.object : null);
  });
  rendu.domElement.addEventListener('contextmenu', e => e.preventDefault());
  // « Ajuster » : garde l'angle de vue actuel, recadre tout le modèle
  function ajuster() { const d = cam.position.clone().sub(ctrl.target).normalize(); VUES.courante = [d.x, d.y, d.z]; cadrer(cam, ctrl, modele, 'courante'); }
  const clavier = e => { if (e.key === 'f' || e.key === 'F') ajuster(); };
  hote.tabIndex = 0; hote.addEventListener('keydown', clavier);
  ctrl.addEventListener('start', () => { hote.querySelector('.cao-aide').classList.add('vu'); fermerMenus(); });

  // boucle d'affichage (s'arrête quand la visionneuse est fermée)
  const taillage = () => { const l = zone.clientWidth || 1, h = zone.clientHeight || 1; rendu.setSize(l, h, false); cam.aspect = l / h; cam.updateProjectionMatrix(); };
  const obs = new ResizeObserver(taillage); obs.observe(zone); taillage();
  function image() {
    if (!anime) return;
    requestAnimationFrame(image);
    ctrl.update();
    rendu.setViewport(0, 0, zone.clientWidth, zone.clientHeight); rendu.setScissorTest(false);
    rendu.render(scene, cam);
    // trièdre
    const s = Math.min(110, zone.clientWidth * 0.22);
    axes.quaternion.copy(cam.quaternion).invert();
    camAxes.position.set(0, 0, 5); camAxes.lookAt(0, 0, 0);
    rendu.autoClear = false; rendu.clearDepth();
    rendu.setScissorTest(true); rendu.setScissor(8, 8, s, s); rendu.setViewport(8, 8, s, s);
    rendu.render(sceneAxes, camAxes);
    rendu.setScissorTest(false); rendu.autoClear = true;
  }
  appliquerStyle(); image();
  return {
    fermer() { anime = false; obs.disconnect(); ctrl.dispose(); rendu.dispose(); hote.removeEventListener('keydown', clavier); hote.innerHTML = ''; },
    modele, dimensions: hote.querySelector('.cao-dim').textContent
  };
}
