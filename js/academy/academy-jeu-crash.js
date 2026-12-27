export const MATIERES = [
  { id: 'acier', nom: 'Acier S235', E: 210, re: 235, rm: 400, eu: .2, a: .3, c: 0xAEB9C6, m: .9, r: .34 },
  { id: 'dur', nom: 'Acier trempé 42CrMo4', E: 210, re: 900, rm: 1100, eu: .07, a: .13, c: 0x65707E, m: .92, r: .28 },
  { id: 'alu', nom: 'Aluminium 6061-T6', E: 69, re: 276, rm: 310, eu: .09, a: .14, c: 0xDDE3EA, m: .75, r: .42 },
  { id: 'cuivre', nom: 'Cuivre recuit', E: 117, re: 70, rm: 220, eu: .33, a: .45, c: 0xC97B4A, m: .92, r: .3 },
  { id: 'fonte', nom: 'Fonte grise', E: 105, re: 0, rm: 250, eu: .006, a: .006, c: 0x4A4F56, m: .5, r: .72, fragile: true }
];
const D = 10, S0 = Math.PI * D * D / 4, L0 = 50;
export function contrainte(M, e) {
  if (M.fragile) return e > M.a ? 0 : M.rm * (1 - Math.pow(1 - e / M.a, 1.7));
  const ey = M.re / (M.E * 1000);
  if (e <= ey) return e * M.E * 1000;
  if (e <= M.eu) return M.re + (M.rm - M.re) * (1 - Math.pow(1 - (e - ey) / (M.eu - ey), 2.4));
  if (e <= M.a) return M.rm * (1 - .22 * Math.pow((e - M.eu) / (M.a - M.eu), 1.8));
  return 0;
}
export const ESSAIS = {
  traction: { nom: 'Traction', max: M => M.rm * S0 / 1000, u: 'kN', x: 'Allongement (%)', y: 'Contrainte (MPa)' },
  flexion: { nom: 'Flexion', max: M => 4 * (M.fragile ? M.rm * 1.6 : M.re * 1.7) * (Math.PI * D ** 3 / 32) / 80 / 1000, u: 'kN', x: 'Flèche (mm)', y: 'Force (kN)' },
  torsion: { nom: 'Torsion', max: M => (M.fragile ? M.rm : M.rm * .62 * 1.28) * Math.PI * D ** 3 / 16 / 1000, u: 'N·m', x: 'Angle (°)', y: 'Couple (N·m)' }
};

export default async function (hote, O) {
  const { T, t, ico, esc } = O, G = await import(O.base + 'academy-jeu-3d.js' + O.suffixe), { THREE, metal, piece, boite, cyl } = G;
  let M = MATIERES[0], essai = 'traction', phase = 'pret', x = 0, xmax = 1, pts = [], pari = null, mort = false, appui = false, casse = 0, vitesse = 1;
  hote.innerHTML = `<div class="crash-grille"><div class="jeu-cadre crash-cadre"><div class="crash-haut"><b data-force dir="ltr"></b><span data-etat aria-live="polite"></span></div></div>
    <div class="crash-cote"><div class="crash-courbe"><canvas role="img" aria-label="${T('Courbe de l’essai')}"></canvas></div><div class="crash-bilan" aria-live="polite"></div></div></div>
    <div class="crash-outils"><div class="seg" role="group" aria-label="${T('Essai')}">${Object.entries(ESSAIS).map(([k, e]) => `<button type="button" data-essai="${k}">${T(e.nom)}</button>`).join('')}</div></div>
    <div class="crash-mat" role="group" aria-label="${T('Matériau')}">${MATIERES.map(m => `<button type="button" data-mat="${m.id}"><i style="background:#${m.c.toString(16).padStart(6, '0')}"></i><b>${T(m.nom)}</b><span data-fait="${m.id}"></span></button>`).join('')}</div>
    <form class="crash-pari"><label for="crashPari"></label><input id="crashPari" type="number" inputmode="decimal" min="0" step="any" dir="ltr"><button class="btn btn--primary btn--lg">${ico('play')}${T('Lancer l’essai')}</button></form>`;
  const $ = s => hote.querySelector(s), cadre = $('.crash-cadre'), cv = $('.crash-courbe canvas'), cx = cv.getContext('2d');
  const S = G.creer(cadre, O, { fond: 0x101A26, camera: [8.2, 3.4, 16.2], cible: [0, .35, 0], min: 6, max: 28, champ: 8, fov: 36, nom: t('Machine d’essai en 3D'), ambiance: 0x2A3646, env: 1.1, soleil: 2.8, exposition: 1.1, hauteur: w => Math.round(Math.min(Math.max(w * .72, 330), 540, innerHeight * .66)) });
  const bleu = metal(0x1B4F8F, .4, .4), acier = metal(0xCBD3DC, .95, .22), noir = metal(0x1A2029, .5, .5), or = metal(0xE2AE4F, .9, .28);
  const sol = piece(S.scene, new THREE.CylinderGeometry(6.6, 6.9, .4, 72), metal(0x16283D, .4, .55), [0, -5.1, 0]); sol.castShadow = false;
  piece(S.scene, boite(6.4, .9, 3.2, .1), bleu, [0, -4.45, 0]);
  [-2.5, 2.5].forEach(k => { piece(S.scene, cyl(.2, 8.6), acier, [k, .1, -.5]); piece(S.scene, cyl(.33, .4), or, [k, -3.9, -.5]); });
  piece(S.scene, boite(6.1, .8, 2.1, .1), bleu, [0, 4.5, -.3]);
  const trav = new THREE.Group(); S.scene.add(trav); piece(trav, boite(5.9, .7, 1.7, .08), noir, [0, 3.15, -.3]); [-2.5, 2.5].forEach(k => piece(trav, cyl(.4, .85), or, [k, 3.15, -.5]));
  const mors = [1, -1].map(s => { const g = new THREE.Group(); (s > 0 ? trav : S.scene).add(g); piece(g, cyl(.72, .8), noir, [0, s * 2.55, 0]); piece(g, cyl(.7, .22), or, [0, s * 2.08, 0]); return g; });
  const poincon = new THREE.Group(); trav.add(poincon); piece(poincon, cyl(.4, 1.5), acier, [0, 2.1, 0]); piece(poincon, boite(.5, .7, 1.4, .05), acier, [0, 1.15, 0]); piece(poincon, cyl(.22, 1.4), acier, [0, .78, 0], [Math.PI / 2, 0, 0]);
  const appuis = new THREE.Group(); S.scene.add(appuis); [-1.75, 1.75].forEach(k => { piece(appuis, boite(.7, 2.6, 1.5, .06), noir, [k, -2.75, 0]); piece(appuis, cyl(.24, 1.4), acier, [k, -1.24, 0], [Math.PI / 2, 0, 0]); }); piece(appuis, boite(5, .3, 1.8, .05), noir, [0, -3.9, 0]);

  const NA = 40, NY = 46, R0 = .42, demi = [];
  const carreau = G.affiche(256, 256, (c, l, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, l, h); c.strokeStyle = 'rgba(0,0,0,.72)'; c.lineWidth = 16; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, h); c.moveTo(l, 0); c.lineTo(l, h); c.stroke(); });
  carreau.wrapS = carreau.wrapT = THREE.RepeatWrapping; carreau.repeat.set(8, 1);
  const peau = metal(M.c, M.m, M.r, { map: carreau, side: THREE.DoubleSide }), coeur = metal(0x9AA3AD, .35, .95, { side: THREE.DoubleSide });
  [1, -1].forEach(s => {
    const n = (NA + 1) * (NY + 1), geo = new THREE.BufferGeometry(), idx = [], uv = new Float32Array(n * 2); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NA; i++) { const k = j * (NA + 1) + i; uv[k * 2] = i / NA; uv[k * 2 + 1] = j / NY; if (j < NY && i < NA) idx.push(k, k + NA + 1, k + 1, k + 1, k + NA + 1, k + NA + 2); }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); const m = piece(S.scene, geo, peau); m.frustumCulled = false;
    const gc = new THREE.BufferGeometry(), ic = []; gc.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NA + 2) * 3), 3)); for (let i = 0; i < NA; i++) ic.push(0, i + 1, i + 2); gc.setIndex(ic); const c = piece(S.scene, gc, coeur); c.frustumCulled = false; demi.push({ s, m, c });
  });
  const lisse = v => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
  const rayonDe = y => R0 + (.62 - R0) * lisse((Math.abs(y) - 1.45) / .35);
  const bruit = a => Math.sin(a * 5) * .5 + Math.sin(a * 11 + 1.3) * .3 + Math.sin(a * 23 + .4) * .2;
  function forme() {
    const p = Math.min(1, x / xmax), rompu = phase === 'rompu', frag = M.fragile, v = new THREE.Vector3();
    const allong = essai === 'traction' ? (rompu ? xmax : x) * 2.9 * (frag ? 3 : 1) : 0, col = essai === 'traction' && !frag ? Math.max(0, ((rompu ? xmax : x) - M.eu) / (M.a - M.eu)) : 0;
    const tors = essai === 'torsion' ? x * Math.PI / 180 : 0, fle = essai === 'flexion' ? x / 80 * 3.5 * 1.35 : 0;
    trav.position.y = essai === 'traction' ? allong + casse * .45 : essai === 'flexion' ? -1.41 - Math.min(fle, 1.75) + .22 - (rompu ? .1 * casse : 0) : 0; mors[0].rotation.y = essai === 'torsion' ? tors : 0;
    demi.forEach(({ s, m, c }) => {
      const P = m.geometry.attributes.position, C = c.geometry.attributes.position; let cy = 0;
      const place = (y, a, r, bord, j) => {
        if (essai === 'flexion') {
          const X = y, w = 1 - Math.min(1, Math.abs(X) / 1.75), q = Math.abs(X) / 1.75, d = q < 1 ? 1 - 1.5 * q * q + .5 * q ** 3 : -1.5 * (q - 1), rr = .42, pen = q < 1 ? fle * (3 * q - 1.5 * q * q) / 1.75 : fle * 1.5 / 1.75;
          let ang = Math.atan(pen) * Math.sign(X || s), px = X, py = -.58 - fle * (q < 1 ? d : d) ; if (q >= 1) px = Math.sign(X) * (1.75 + (Math.abs(X) - 1.75) * Math.cos(Math.atan(pen)));
          if (rompu && frag) { const k = casse; ang += s * k * .5; px += s * k * .16; py -= k * .5 * (1 - Math.abs(X) / 2.7); }
          v.set(px - Math.sin(ang) * Math.cos(a) * rr, py + Math.cos(ang) * Math.cos(a) * rr - .23, Math.sin(a) * rr); return;
        }
        const ray = essai === 'traction' ? r * (Math.abs(y) < 1.7 ? 1 - .5 * Math.min(allong / 3.4, .35) - .42 * col * Math.exp(-((y / .34) ** 2)) : 1) : r;
        const tw = tors * lisse((y + 1.6) / 3.2), yy = y + (essai === 'traction' ? allong * lisse((y + 1.7) / 3.4) : 0) + (rompu && s > 0 && essai === 'traction' ? casse * .45 : 0) + (rompu && essai === 'torsion' && s > 0 ? casse * .1 : 0);
        v.set(Math.cos(a + tw) * ray, yy, -Math.sin(a + tw) * ray);
      };
      const coupe = a => { if (!rompu && phase !== 'rompu') return 0; if (essai === 'torsion') return frag ? .42 * Math.sin(a) + .05 * bruit(a) : .012 * bruit(a); if (essai === 'flexion') return .07 * bruit(a); return frag ? .035 * bruit(a) : -.07 + .04 * bruit(a); };
      for (let j = 0; j <= NY; j++) { const f = Math.pow(j / NY, 1.25); for (let i = 0; i <= NA; i++) { const a = i / NA * Math.PI * 2, y0 = coupe(a), y = y0 + (s * 2.75 - y0) * f; place(y, a, rayonDe(y), 0, j); P.setXYZ(j * (NA + 1) + i, v.x, v.y, v.z); if (j === 0) C.setXYZ(i + 1, v.x, v.y, v.z); } }
      let mx = 0, my = 0, mz = 0; for (let i = 1; i <= NA; i++) { mx += C.getX(i); my += C.getY(i); mz += C.getZ(i); } C.setXYZ(0, mx / NA, my / NA + (essai === 'traction' && !frag && rompu ? s * .13 : 0), mz / NA);
      P.needsUpdate = C.needsUpdate = true; m.geometry.computeVertexNormals(); if (!rompu && essai !== 'flexion') { const N = m.geometry.attributes.normal; for (let i = 0; i <= NA; i++) { const l = Math.hypot(N.getX(i), N.getZ(i)) || 1; N.setXYZ(i, N.getX(i) / l, 0, N.getZ(i) / l); } } c.geometry.computeVertexNormals(); c.visible = rompu;
    });
  }
  const NE = 60, eclats = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.06), metal(0xE8C27A, .8, .4), NE), ev = []; eclats.visible = false; eclats.frustumCulled = false; S.scene.add(eclats);
  const eclater = () => { if (O.reduit()) return; const n = M.fragile ? NE : 18, y = essai === 'flexion' ? -1.4 : trav.position.y / 2; ev.length = 0; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, f = 1.5 + Math.random() * (M.fragile ? 5 : 2.5); ev.push({ p: new THREE.Vector3(Math.cos(a) * .3, y, Math.sin(a) * .3), v: new THREE.Vector3(Math.cos(a) * f, Math.random() * 3, Math.sin(a) * f), r: Math.random() * 6 }); } eclats.count = n; eclats.visible = true; };
  let audio = null; const son = fr => { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); const n = audio.sampleRate * .5, b = audio.createBuffer(1, n, audio.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) { const k = i / audio.sampleRate; d[i] = (Math.random() * 2 - 1) * Math.exp(-k * (fr ? 38 : 22)) * .8 + Math.sin(k * 6.28 * (fr ? 1750 : 160)) * Math.exp(-k * 14) * .35; } const s = audio.createBufferSource(); s.buffer = b; const g = audio.createGain(); g.gain.value = .5; s.connect(g).connect(audio.destination); s.start(); } catch (e) {} };

  const charge = q => {
    if (essai === 'traction') return contrainte(M, q) * S0 / 1000;
    const F = ESSAIS[essai].max(M), p = q / xmax; if (M.fragile) return F * (1 - Math.pow(1 - p, 1.25));
    const e = essai === 'flexion' ? .07 * Math.min(2, M.re / 235 * 210 / M.E) : .015 * Math.min(4, M.re / 235); const f0 = essai === 'flexion' ? .72 : M.re / M.rm * .75;
    return p < e ? F * f0 * p / e : F * (f0 + (1 - f0) * Math.pow((p - e) / (1 - e), essai === 'flexion' ? .5 : .42));
  };
  const course = () => (essai === 'traction' ? M.a : essai === 'flexion' ? (M.fragile ? 2.4 : 28) : M.fragile ? 14 : { acier: 720, dur: 300, alu: 280, cuivre: 900 }[M.id]);
  const nf = (v, d) => Number(v).toLocaleString(O.lang() === 'ar' ? 'fr' : O.lang(), { maximumFractionDigits: d == null ? 1 : d });
  const vx = q => (essai === 'traction' ? q * 100 : q), vy = f => (essai === 'traction' ? f * 1000 / S0 : f);
  function courbe() {
    const w = cv.clientWidth, h = cv.clientHeight, k = Math.min(2, devicePixelRatio || 1); if (!w) return; if (cv.width !== w * k) { cv.width = w * k; cv.height = h * k; } cx.setTransform(k, 0, 0, k, 0, 0); cx.clearRect(0, 0, w, h);
    const st = getComputedStyle(hote), enc = st.getPropertyValue('--body').trim() || '#999', E = ESSAIS[essai], X = vx(xmax) * 1.08, Y = vy(ESSAIS[essai].max(M)) * 1.18, g = 46, b = 34, X0 = q => g + (w - g - 10) * q / X, Y0 = q => h - b - (h - b - 22) * q / Y;
    cx.font = '500 11.5px ' + (st.getPropertyValue('--fb') || 'sans-serif'); cx.fillStyle = enc; cx.strokeStyle = enc; cx.lineWidth = 1; const pas = m => { const p = 10 ** Math.floor(Math.log10(m / 4)); return [1, 2, 5, 10].map(z => z * p).find(z => m / z <= 5.5); };
    cx.globalAlpha = .22; const px = pas(X), py = pas(Y); for (let q = 0; q <= Y; q += py) { cx.beginPath(); cx.moveTo(g, Y0(q)); cx.lineTo(w - 10, Y0(q)); cx.stroke(); } cx.globalAlpha = 1;
    cx.textAlign = 'right'; for (let q = 0; q <= Y; q += py) cx.fillText(nf(q, 2), g - 6, Y0(q) + 4); cx.textAlign = 'center'; for (let q = 0; q <= X * .97; q += px) cx.fillText(nf(q, 2), X0(q), h - b + 15);
    cx.fillText(t(E.x), (g + w) / 2, h - 5); cx.textAlign = 'left'; cx.fillText(t(E.y), 6, 12);
    if (pari && phase !== 'pret') { const q = essai === 'traction' ? pari * 1000 / S0 : pari; if (q < Y) { cx.setLineDash([5, 5]); cx.strokeStyle = '#4FA3E8'; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(g, Y0(q)); cx.lineTo(w - 10, Y0(q)); cx.stroke(); cx.setLineDash([]); } }
    if (pts.length) { cx.strokeStyle = '#E2AE4F'; cx.lineWidth = 3; cx.lineJoin = 'round'; cx.beginPath(); pts.forEach(([a, f], i) => (i ? cx.lineTo(X0(vx(a)), Y0(vy(f))) : cx.moveTo(X0(vx(a)), Y0(vy(f))))); cx.stroke(); const l = pts[pts.length - 1]; cx.fillStyle = phase === 'rompu' ? '#E5484D' : '#E2AE4F'; cx.beginPath(); cx.arc(X0(vx(l[0])), Y0(vy(l[1])), 5.5, 0, 7); cx.fill(); }
  }
  const affForce = f => { $('[data-force]').textContent = nf(f, f < 10 ? 2 : 1) + ' ' + ESSAIS[essai].u; };
  const dire = m => { const e = $('[data-etat]'), v = m ? t(m) : ''; if (e.textContent !== v) e.textContent = v; };
  const faits = () => O.donnees().crash || {};
  function coches() { MATIERES.forEach(m => { const f = faits()[m.id] || {}; const n = Object.keys(f).length; $(`[data-fait="${m.id}"]`).textContent = n ? n + ' / 3' : ''; }); }
  function pret() {
    phase = 'pret'; x = 0; casse = 0; pts = []; pari = null; xmax = course(); eclats.visible = false; peau.color.setHex(M.c); peau.metalness = M.m; peau.roughness = M.r;
    const F = essai === 'flexion'; mors.forEach(g => { g.visible = !F; }); poincon.visible = appuis.visible = F;
    hote.querySelectorAll('[data-essai]').forEach(b => { const on = b.dataset.essai === essai; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); hote.querySelectorAll('[data-mat]').forEach(b => { const on = b.dataset.mat === M.id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('.crash-pari').hidden = false; $('.crash-pari label').textContent = t(essai === 'torsion' ? 'Votre pari : couple maximal (N·m)' : 'Votre pari : force maximale (kN)'); $('#crashPari').value = '';
    const w = essai === 'traction' ? `${T('Section')} ${nf(S0, 1)} mm²` : essai === 'flexion' ? `${T('Portée')} 80 mm · Ø ${D} mm` : `Ø ${D} mm`;
    $('.crash-bilan').innerHTML = `<h2>${T(M.nom)}</h2><dl><div><dt>${T('Éprouvette')}</dt><dd>${w}</dd></div>${M.fragile ? '' : `<div><dt>Re</dt><dd dir="ltr">${M.re} MPa</dd></div>`}<div><dt>Rm</dt><dd dir="ltr">${M.rm} MPa</dd></div></dl>`;
    affForce(0); dire(''); forme(); courbe(); coches();
  }
  const LECON = {
    traction: [m => (m.fragile ? 'Rupture nette, sans striction : la fonte casse sans prévenir.' : 'La striction se forme, puis la rupture en coupelle : le métal prévient avant de casser.')],
    flexion: [m => (m.fragile ? 'La fonte se brise d’un coup, côté tendu.' : 'Le métal plie sans casser : il s’est déformé plastiquement.')],
    torsion: [m => (m.fragile ? 'Rupture en hélice à 45° : la fonte cède en traction.' : 'Rupture plane : le métal ductile cède au cisaillement.')]
  };
  async function finir() {
    const F = ESSAIS[essai].max(M), ecart = pari ? Math.abs(pari - F) / F : null, avant = Object.keys(faits()[M.id] || {}).length; phase = 'rompu'; const plie = essai === 'flexion' && !M.fragile;
    if (plie) phase = 'plie'; else { son(M.fragile); eclater(); S.animer(.45, k => { casse = k; if (!mort) forme(); }); }
    O.noter(d => { d.crash = d.crash || {}; d.crash[M.id] = d.crash[M.id] || {}; const p = ecart == null ? 999 : Math.round(ecart * 1000), a = d.crash[M.id][essai]; d.crash[M.id][essai] = a == null ? p : Math.min(a, p); });
    const n = Object.keys(faits()[M.id]).length, gagne = n === 3 && avant < 3;
    dire(plie ? 'Plié' : 'Rompu'); affForce(F); courbe(); coches();
    $('.crash-bilan').innerHTML = `<h2>${T(ecart == null ? 'Résultat' : ecart < .05 ? 'Pari presque parfait !' : ecart < .15 ? 'Bien vu !' : 'Pas cette fois')}</h2><dl><div><dt>${T(essai === 'torsion' ? 'Couple maximal' : 'Force maximale')}</dt><dd dir="ltr">${nf(F, 2)} ${ESSAIS[essai].u}</dd></div>${pari ? `<div><dt>${T('Votre pari')}</dt><dd dir="ltr">${nf(pari, 2)} ${ESSAIS[essai].u} (${nf(ecart * 100, 0)} %)</dd></div>` : ''}${essai === 'traction' ? `<div><dt>${T('Allongement à rupture')}</dt><dd dir="ltr">${nf(M.a * 100, 1)} %</dd></div>` : ''}</dl><p>${T(LECON[essai][0](M))}</p><p class="crash-formule" dir="ltr">${{ traction: 'F = Rm × S', flexion: 'σ = F·L / 4 ÷ (π·d³ / 32)', torsion: 'τ = 16·C / (π·d³)' }[essai]}</p>${gagne ? '<p class="duel-xp">+20 XP</p>' : ''}<div class="jeu-boutons"><button type="button" class="btn btn--primary" data-refaire>${ico('rotate')}${T('Nouvelle éprouvette')}</button></div>`;
    if (n === 3) O.rpc('jeu_score', { p_jeu: 'crash', p_niveau: MATIERES.indexOf(M) + 1, p_score: Math.max(1, Object.values(faits()[M.id]).reduce((a, b) => a + b, 0)) }).catch(e => console.warn(e.message));
  }
  hote.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.essai) { essai = b.dataset.essai; pret(); } else if (b.dataset.mat) { M = MATIERES.find(m => m.id === b.dataset.mat); pret(); } else if (b.hasAttribute('data-refaire')) pret(); });
  $('.crash-pari').addEventListener('submit', e => { e.preventDefault(); if (phase !== 'pret') return; const v = parseFloat(String($('#crashPari').value).replace(',', '.')); pari = v > 0 ? v : null; phase = 'charge'; $('.crash-pari').hidden = true; try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (er) {} dire('Élastique'); });
  const taille = new ResizeObserver(courbe); taille.observe(cv);
  S.boucle(dt => {
    if (phase === 'charge') {
      const ey = essai === 'traction' ? (M.fragile ? xmax : M.re / M.E / 1000) : xmax * .05, v = x < ey ? ey / 1.6 : xmax / (O.reduit() ? 2 : 6.5); x = Math.min(xmax, x + v * dt * vitesse); const f = charge(x); pts.push([x, f]); affForce(f);
      dire(M.fragile || x < ey ? 'Élastique' : essai === 'traction' && x > M.eu ? 'Striction' : 'Plastique'); forme(); courbe(); if (x >= xmax) finir();
    }
    if (eclats.visible) { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), u = new THREE.Vector3(1, 1, 1); let vit = false; ev.forEach((p, i) => { if (p.p.y > -4.85) { p.v.y -= 9 * dt; p.p.addScaledVector(p.v, dt); p.r += dt * 9; vit = true; } q.setFromEuler(new THREE.Euler(p.r, p.r * .7, 0)); eclats.setMatrixAt(i, m.compose(p.p, q, u)); }); if (vit) eclats.instanceMatrix.needsUpdate = true; }
  });
  pret();
  return { detruire() { mort = true; taille.disconnect(); if (audio) audio.close().catch(() => {}); S.detruire(); } };
}
