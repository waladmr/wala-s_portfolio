const ECH = .04;
const MODELES = [['moteur', 'Moteur monocylindre'], ['reducteur', 'Réducteur à deux étages'], ['roulement', 'Roulement à billes']];

export default async function (hote, O) {
  const { T, t, ico, esc, toast } = O, M = await import(O.base + 'academy-jeu-3d.js' + O.suffixe), { THREE, metal, piece, boite, cyl, engrenage } = M, mot = await import(O.base + 'academy-jeu-moteur-modele.js' + O.suffixe);
  function reducteur(sc) {
    const acier = metal(0xD3DAE2, .95, .24), fonte = metal(0x6B7785, .7, .42), marine = metal(0x1B4F8F, .35, .4), laiton = metal(0xE2AE4F, .9, .27), noir = metal(0x181C22, .2, .6), R = [Math.PI / 2, 0, 0];
    const bas = new THREE.Group(), haut = new THREE.Group(), roues = new THREE.Group(); sc.add(bas, haut, roues);
    piece(bas, boite(9.2, .5, 4.4, .08), marine, [0, .25, 0]); piece(bas, boite(8, 2, .3, .06), marine, [0, 1.4, -1.75]); piece(bas, boite(8, 1.1, .3, .06), marine, [0, .95, 1.75]); [-3.9, 3.9].forEach(x => piece(bas, boite(.3, 2, 3.5, .06), marine, [x, 1.4, 0])); [[-4.3, 1.8], [4.3, 1.8], [-4.3, -1.8], [4.3, -1.8]].forEach(([x, z]) => piece(bas, cyl(.2, .25, 6), acier, [x, .6, z]));
    piece(haut, boite(8, 2.1, .3, .06), marine, [0, 3.5, -1.75]); piece(haut, boite(8.2, .3, 1.4, .06), marine, [0, 4.6, -1.2]); piece(haut, cyl(.3, .5), laiton, [2.6, 5, -1.2]);
    const m = .2, X = [-2.75, -.35, 2.65], A = X.map(x => { const g = new THREE.Group(); g.position.set(x, 2.5, 0); roues.add(g); return g; }), z1 = 7, z2 = 17, z3 = 9, z4 = 21, r = z => m * z / 2;
    piece(A[0], cyl(.3, 4.8), acier, [0, 0, .5], R); piece(A[1], cyl(.34, 3.4), acier, null, R); piece(A[2], cyl(.45, 5), acier, [0, 0, .6], R);
    piece(A[0], engrenage(z1, r(z1), .8, 0), laiton, [0, 0, .8]); piece(A[1], engrenage(z2, r(z2), .7, .3), fonte, [0, 0, .8]); piece(A[1], engrenage(z3, r(z3), 1.1, 0), laiton, [0, 0, -.55]); piece(A[2], engrenage(z4, r(z4), .95, .4), fonte, [0, 0, -.55]);
    A.forEach((g, i) => { [-1.75, 1.75].forEach(z => { const b = piece(roues, new THREE.TorusGeometry(.62, .17, 14, 40), acier, [X[i], 2.5, z]); b.castShadow = false; }); }); piece(A[0], boite(.18, .18, .9, .02), noir, [0, .28, 2.4]); piece(A[2], boite(.2, .2, .9, .02), noir, [0, .42, 2.6]);
    return { tourner: a => { A[0].rotation.z = a; A[1].rotation.z = -a * z1 / z2 + Math.PI / z2; A[2].rotation.z = a * z1 / z2 * z3 / z4 + .1; }, eclater: k => { haut.position.y = 3.6 * k; roues.position.y = 1.9 * k; }, vitesse: 5 };
  }
  function roulement(sc) {
    const acier = metal(0xD3DAE2, .96, .2), laiton = metal(0xE2AE4F, .9, .3), bille = metal(0xF1F4F8, 1, .08), pr = p => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 96), N = 9, Rm = 2.25;
    const gorge = (r0, s) => Array.from({ length: 13 }, (_, i) => { const a = -1 + i / 6; return [r0 + s * .3 * Math.sqrt(1 - a * a * .96), a * .47]; }), tout = new THREE.Group(); tout.position.y = 3.1; tout.rotation.x = Math.PI / 2; sc.add(tout);
    const dbl = m => { const x = m.clone(); x.side = THREE.DoubleSide; return x; }, ext = new THREE.Group(), int = new THREE.Group(), cage = new THREE.Group(); tout.add(ext, int, cage);
    piece(ext, pr([[2.62, -.65], [3.05, -.65], [3.1, -.6], [3.1, .6], [3.05, .65], [2.62, .65], ...gorge(2.62, 1).reverse(), [2.62, -.65]]), dbl(acier)); piece(int, pr([[1.88, -.65], [1.3, -.65], [1.25, -.6], [1.25, .6], [1.3, .65], [1.88, .65], ...gorge(1.88, -1).reverse(), [1.88, -.65]]), dbl(acier)); piece(int, boite(.12, .1, .4, .01), laiton, [1.58, .66, 0]);
    const billes = Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2; return piece(cage, new THREE.SphereGeometry(.5, 32, 24), bille, [Math.cos(a) * Rm, 0, Math.sin(a) * Rm]); }); [-.36, .36].forEach(y => piece(cage, new THREE.TorusGeometry(Rm, .075, 10, 96), laiton, [0, y, 0], [Math.PI / 2, 0, 0]));
    const pied = metal(0x1B4F8F, .35, .4); piece(sc, boite(3.6, .35, 2.2, .08), pied, [0, .17, 0]); [-1.2, 1.2].forEach(x => piece(sc, boite(.7, .75, 1.6, .06), pied, [x, .42, 0], [0, 0, x > 0 ? .4 : -.4]));
    return { tourner: a => { int.rotation.y = a; cage.rotation.y = a * .38; billes.forEach(b => { b.rotation.y = -a * 1.6; }); }, eclater: k => { ext.position.y = -1.9 * k; int.position.y = 1.9 * k; }, vitesse: 2.4 };
  }
  const moteur = sc => { const x = mot.construire(M, sc); return { tourner: x.angle, eclater: x.eclater, vitesse: 3.4 }; };
  const batir = id => { const g = new THREE.Group(), m = { moteur, reducteur, roulement }[id](g); m.tourner(0); g.updateMatrixWorld(true); const b = new THREE.Box3(); g.traverse(o => { if (o.isMesh && !(o.material.transparent && !o.material.opacity)) b.expandByObject(o); }); g.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); const h = new THREE.Group(); h.add(g); h.userData = { ...m, h: b.max.y - b.min.y, l: b.max.x - b.min.x }; return h; };
  const vider = g => g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });

  let choix = 'moteur', S = null, modele = null, ang = 0, ouvert = null, mort = false, ecl = 0;
  const xr = navigator.xr && navigator.xr.isSessionSupported ? await navigator.xr.isSessionSupported('immersive-ar').catch(() => false) : false, camera = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  hote.innerHTML = `<div class="jeu-cadre ar-cadre"></div><div class="ar-choix" role="group" aria-label="${T('Machine')}">${MODELES.map(([k, n]) => `<button type="button" data-m="${k}"><b>${T(n)}</b><span data-taille="${k}" dir="ltr"></span></button>`).join('')}</div>
    <label class="moteur-curseur ar-ecl"><span>${T('Éclater')}</span><input type="range" min="0" max="100" value="0"></label>
    <div class="jeu-boutons">${xr ? `<button type="button" class="btn btn--primary btn--lg" data-ouvrir="xr">${ico('cube')}${T('Poser sur ma table')}</button>` : ''}${camera ? `<button type="button" class="btn ${xr ? 'btn--ghost' : 'btn--primary'} btn--lg" data-ouvrir="camera">${ico('phone')}${T('Voir avec la caméra')}</button>` : ''}</div><p class="ar-msg" role="status"></p>`;
  const $ = s => hote.querySelector(s), msg = m => { $('.ar-msg').textContent = m || ''; };
  S = M.creer($('.ar-cadre'), O, { fond: 0x122031, camera: [9, 8, 17], cible: [0, 3.6, 0], min: 7, max: 34, champ: 10, fov: 34, nom: t('Machine en 3D'), ambiance: 0x2A3646, env: 1.2, soleil: 2.6, exposition: 1.1 });
  piece(S.scene, new THREE.CylinderGeometry(7.6, 7.9, .4, 72), metal(0x16283D, .4, .55), [0, -.22, 0]).castShadow = false;
  function choisir(id) {
    choix = id; if (modele) { S.scene.remove(modele); vider(modele); } modele = batir(id); S.scene.add(modele); modele.userData.eclater(ecl); hote.querySelectorAll('[data-m]').forEach(b => { const on = b.dataset.m === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    const u = modele.userData; $(`[data-taille="${id}"]`).textContent = `${Math.round(u.l * ECH * 100)} × ${Math.round(u.h * ECH * 100)} cm`; S.viserVers([8, u.h * .7 + 3.5, 12 + u.h * 1.15], [0, u.h * .5, 0], .8);
  }
  S.boucle(dt => { if (modele && !ouvert) { ang += dt * modele.userData.vitesse * (O.reduit() ? .15 : .6); modele.userData.tourner(ang); } });

  async function ouvrir(genre) {
    if (ouvert) return; msg(''); let flux = null, session = null;
    const v = document.createElement('div'); v.className = 'ar-plein'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', t('Réalité augmentée')); v.dataset.noSwipe = '';
    v.innerHTML = `${genre === 'camera' ? '<video playsinline muted autoplay></video>' : ''}<div class="ar-aide" role="status"></div><div class="ar-bas"><button type="button" data-ar="taille">${T('Taille réelle')}</button><button type="button" data-ar="eclater" aria-pressed="false">${T('Éclater')}</button><button type="button" data-ar="deplacer">${T('Déplacer')}</button></div><button type="button" class="ar-fermer" data-ar="fermer" aria-label="${T('Fermer')}">${ico('x')}</button>`;
    const aide = m => { v.querySelector('.ar-aide').textContent = m ? t(m) : ''; }, avantFocus = document.activeElement; let orient = null, gyro = false;
    const E = ouvert = { fermer: () => {} };
    try {
      if (genre === 'camera') {
        const D = window.DeviceOrientationEvent; if (D && D.requestPermission) await D.requestPermission().catch(() => {});
        flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
      } else session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test', 'local-floor'], optionalFeatures: ['dom-overlay', 'light-estimation'], domOverlay: { root: v } });
    } catch (e) { ouvert = null; console.warn(e && e.message); msg(t(genre === 'camera' ? (/NotAllowed|Permission/i.test((e && e.name) || '') ? 'Autorisez la caméra pour voir la machine chez vous.' : 'Caméra indisponible sur cet appareil.') : 'La réalité augmentée n’a pas pu démarrer sur ce téléphone.')); return; }
    if (mort) { if (flux) flux.getTracks().forEach(x => x.stop()); if (session) session.end(); return; }
    document.body.appendChild(v); document.documentElement.classList.add('ar-ouvert');
    const rendu = new THREE.WebGLRenderer({ antialias: true, alpha: true }); rendu.setPixelRatio(Math.min(2, devicePixelRatio || 1)); rendu.setSize(innerWidth, innerHeight); rendu.outputColorSpace = THREE.SRGBColorSpace; rendu.toneMapping = THREE.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.15; rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFSoftShadowMap; v.prepend(rendu.domElement); const vid = v.querySelector('video'); if (vid) { v.prepend(vid); vid.srcObject = flux; vid.play().catch(() => {}); }
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(innerWidth < innerHeight ? 62 : 45, innerWidth / innerHeight, .02, 20), env = M.ambiance(rendu, 0x3A4656); sc.environment = env.texture; sc.environmentIntensity = 1.1;
    const lum = new THREE.DirectionalLight(0xFFF6E6, 2.4); lum.position.set(.7, 2, .8); lum.castShadow = true; Object.assign(lum.shadow.camera, { left: -.7, right: .7, top: .7, bottom: -.7, near: .1, far: 5 }); lum.shadow.mapSize.setScalar(1024); lum.shadow.bias = -.0008; lum.shadow.normalBias = .002;
    const base = new THREE.Group(), obj = batir(choix); obj.scale.setScalar(ECH); obj.userData.eclater(0); base.add(obj); const ombre = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.ShadowMaterial({ opacity: .36 })); ombre.rotation.x = -Math.PI / 2; ombre.receiveShadow = true; base.add(ombre, lum, lum.target); base.visible = false; sc.add(base);
    const viseur = new THREE.Mesh(new THREE.RingGeometry(.07, .082, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xFFD37A })); viseur.visible = false; sc.add(viseur);
    let place = false, tourne = 0, ek = 0, eCible = 0, ech = 1, avant = 0, source = null, demande = false; const TABLE = -.42, ray = new THREE.Raycaster(), plan = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TABLE), P = new THREE.Vector3();
    const poser = p => { base.position.copy(p); base.visible = true; place = true; viseur.visible = false; aide(genre === 'xr' ? 'Marchez autour. Un doigt pour tourner, deux pour agrandir.' : 'Un doigt pour tourner, deux pour agrandir.'); setTimeout(() => { if (place) aide(''); }, 5000); };
    const cibler = () => { ray.setFromCamera(new THREE.Vector2(0, -.15), cam); if (gyro && ray.ray.intersectPlane(plan, P) && P.length() < 1.9) { if (P.length() < .5) P.setLength(.5).setY(TABLE); return P; } if (!gyro) return P.set(0, TABLE, -.95); return null; };
    if (genre === 'camera') {
      const z = new THREE.Vector3(0, 0, 1), eu = new THREE.Euler(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), rad = Math.PI / 180; let lisse = false; cam.rotation.x = -.42;
      orient = e => { if (e.alpha == null || e.beta == null) return; gyro = true; eu.set(e.beta * rad, e.alpha * rad, -e.gamma * rad, 'YXZ'); const a = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * rad, q = new THREE.Quaternion().setFromEuler(eu).multiply(q1).multiply(q0.setFromAxisAngle(z, -a)); if (lisse) cam.quaternion.slerp(q, .35); else { cam.quaternion.copy(q); lisse = true; } };
      addEventListener('deviceorientation', orient); aide('Visez une table, puis touchez l’écran.');
    } else {
      rendu.xr.enabled = true; rendu.xr.setReferenceSpaceType('local-floor'); await rendu.xr.setSession(session); aide('Bougez lentement le téléphone au-dessus de la table.'); session.addEventListener('end', () => fermer(true));
      session.addEventListener('select', () => { if (!place && viseur.visible) poser(viseur.position); });
    }
    rendu.setAnimationLoop((ts, frame) => {
      const dt = Math.min(.05, avant ? (ts - avant) / 1000 : 0); avant = ts; ang += dt * obj.userData.vitesse * .7; obj.userData.tourner(ang); if (Math.abs(ek - eCible) > .002) { ek += (eCible - ek) * Math.min(1, dt * 5); obj.userData.eclater(ek); } obj.rotation.y = tourne; obj.scale.setScalar(ECH * ech);
      if (genre === 'camera') { if (!place) { const p = cibler(); viseur.visible = !!p; if (p) viseur.position.copy(p); } }
      else if (frame && !place) {
        const ref = rendu.xr.getReferenceSpace(); if (!demande) { demande = true; session.requestReferenceSpace('viewer').then(s => session.requestHitTestSource({ space: s })).then(s => { source = s; }).catch(e => console.warn(e.message)); }
        if (source) { const r = frame.getHitTestResults(source), p = r.length && r[0].getPose(ref); if (p) { viseur.visible = true; viseur.position.copy(p.transform.position); aide('Touchez l’écran pour poser la machine.'); } else viseur.visible = false; }
      }
      rendu.render(sc, cam);
    });
    const doigts = new Map(); let ecart0 = 0, ech0 = 1, bas = null;
    v.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; doigts.set(e.pointerId, [e.clientX, e.clientY]); if (doigts.size === 2) { const [a, b] = [...doigts.values()]; ecart0 = Math.hypot(a[0] - b[0], a[1] - b[1]); ech0 = ech; } bas = [e.clientX, e.clientY]; });
    v.addEventListener('pointermove', e => { const d = doigts.get(e.pointerId); if (!d) return; const dx = e.clientX - d[0]; doigts.set(e.pointerId, [e.clientX, e.clientY]); if (doigts.size === 2 && ecart0) { const [a, b] = [...doigts.values()]; ech = Math.min(4, Math.max(.25, ech0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / ecart0)); } else if (place) tourne += dx * .009; });
    const leve = e => { const d = doigts.delete(e.pointerId); if (d && genre === 'camera' && !place && viseur.visible && bas && Math.hypot(e.clientX - bas[0], e.clientY - bas[1]) < 12) poser(viseur.position); if (doigts.size < 2) ecart0 = 0; }; v.addEventListener('pointerup', leve); v.addEventListener('pointercancel', leve);
    v.addEventListener('beforexrselect', e => { if (e.target.closest('button')) e.preventDefault(); });
    const redim = () => { if (genre === 'xr') return; cam.aspect = innerWidth / innerHeight; cam.fov = innerWidth < innerHeight ? 62 : 45; cam.updateProjectionMatrix(); rendu.setSize(innerWidth, innerHeight); }; addEventListener('resize', redim);
    const touche = e => { if (e.key === 'Escape') fermer(); else if (e.key === 'Enter' && !place && viseur.visible && !e.target.closest('button')) poser(viseur.position); }; document.addEventListener('keydown', touche);
    let clos = false; function fermer(deja) { if (clos) return; clos = true; ouvert = null; rendu.setAnimationLoop(null); if (session && !deja) session.end().catch(() => {}); if (flux) flux.getTracks().forEach(x => x.stop()); if (orient) removeEventListener('deviceorientation', orient); removeEventListener('resize', redim); document.removeEventListener('keydown', touche); vider(sc); env.dispose(); rendu.dispose(); rendu.forceContextLoss(); v.remove(); document.documentElement.classList.remove('ar-ouvert'); if (avantFocus && avantFocus.isConnected) avantFocus.focus({ preventScroll: true }); }
    E.fermer = fermer;
    v.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.ar === 'fermer') fermer(); else if (b.dataset.ar === 'taille') { ech = 1; } else if (b.dataset.ar === 'eclater') { eCible = eCible ? 0 : 1; b.setAttribute('aria-pressed', !!eCible); b.classList.toggle('on', !!eCible); } else { place = false; base.visible = false; aide('Visez une table, puis touchez l’écran.'); } }); v.querySelector('.ar-fermer').focus({ preventScroll: true });
  }
  hote.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.m) choisir(b.dataset.m); else if (b.dataset.ouvrir) ouvrir(b.dataset.ouvrir); });
  $('.ar-ecl input').addEventListener('input', e => { ecl = +e.target.value / 100; modele.userData.eclater(ecl); });
  if (!xr && !camera) msg(t('Ouvrez cette page sur votre téléphone pour poser la machine chez vous.'));
  choisir('moteur');
  return { detruire() { mort = true; if (ouvert) ouvert.fermer(); S.detruire(); } };
}
