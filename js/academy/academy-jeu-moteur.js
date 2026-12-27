const TEMPS = ['Admission', 'Compression', 'Combustion', 'Échappement'];

export default async function (hote, O) {
  const { T, t, ico, esc } = O, M = await import(O.base + 'academy-jeu-3d.js' + O.suffixe), { THREE, metal, piece } = M, { ROLES, construire } = await import(O.base + 'academy-jeu-moteur-modele.js' + O.suffixe);
  hote.innerHTML = `<div class="jeu-cadre moteur-cadre"><div class="moteur-haut"><b class="moteur-chrono" role="timer"></b><span class="moteur-etape" aria-live="polite"></span></div><div class="moteur-fiche" hidden></div></div>
    <div class="moteur-bas"><div class="seg" role="group"><button type="button" data-mode="decouvrir">${ico('search')}${T('Découvrir')}</button><button type="button" data-mode="assembler">${ico('timer')}${T('Assembler')}</button><button type="button" data-mode="marche">${ico('play')}${T('En marche')}</button></div>
      <label class="moteur-curseur"><span></span><input type="range" min="0" max="100" value="0"></label></div><div class="moteur-bac"></div><div class="moteur-classement"></div>`;
  const cadre = hote.querySelector('.moteur-cadre'), $ = s => hote.querySelector(s), bac = $('.moteur-bac'), fiche = $('.moteur-fiche'), curseur = $('.moteur-curseur input');
  const S = M.creer(cadre, O, { fond: 0x122031, camera: [9.5, 7.2, 15], cible: [0, 3.1, 0], min: 7, max: 36, champ: 9, fov: 34, nom: t('Moteur monocylindre en 3D'), ambiance: 0x2A3646, env: 1.25, soleil: 2.8, exposition: 1.12 });
  const laiton = metal(0xE2AE4F, .9, .27);
  const sol = piece(S.scene, new THREE.CylinderGeometry(7.4, 7.7, .4, 72), metal(0x16283D, .4, .55), [0, -3.15, 0]); sol.castShadow = false;
  piece(S.scene, new THREE.TorusGeometry(7.42, .045, 8, 96), laiton, [0, -2.95, 0], [Math.PI / 2, 0, 0]);
  const { g, angle, eclater, ECART } = construire(M, S.scene);

  const vignettes = {};
  { const cam = new THREE.PerspectiveCamera(30, 1.25, .1, 100), l = 200, h = 160, cible = new THREE.WebGLRenderTarget(l, h, { samples: 4, colorSpace: THREE.SRGBColorSpace }), buf = new Uint8Array(l * h * 4), cv = document.createElement('canvas'); cv.width = l; cv.height = h; const cx = cv.getContext('2d'), tous = S.scene.children.filter(x => x.isMesh || x.isGroup), fondAvant = S.scene.background; S.scene.background = null; S.rendu.setClearAlpha(0);
    const ton = S.rendu.toneMapping; ROLES.forEach(([id]) => { tous.forEach(x => { x.visible = x === g[id]; }); const b = new THREE.Box3().setFromObject(g[id]), c = b.getCenter(new THREE.Vector3()), r = b.getBoundingSphere(new THREE.Sphere()).radius; cam.position.copy(c).add(new THREE.Vector3(.75, .5, 1.1).normalize().multiplyScalar(r / Math.sin(.262) * .92)); cam.lookAt(c); S.rendu.setRenderTarget(cible); S.rendu.clear(); S.rendu.render(S.scene, cam); S.rendu.readRenderTargetPixels(cible, 0, 0, l, h, buf); const im = cx.createImageData(l, h); for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const s = ((h - 1 - y) * l + x) * 4, d = (y * l + x) * 4; for (let k = 0; k < 3; k++) { const v = buf[s + k] / 255; im.data[d + k] = Math.min(255, Math.pow(v, 1 / 2.2) * 255); } im.data[d + 3] = buf[s + 3]; } cx.putImageData(im, 0, 0); vignettes[id] = cv.toDataURL('image/png'); });
    S.rendu.setRenderTarget(null); S.rendu.toneMapping = ton; cible.dispose(); tous.forEach(x => { x.visible = true; }); S.scene.background = fondAvant; S.rendu.setClearAlpha(1); }

  let mode = '', th = 0, vitesse = 0, pose = new Set(), debut = 0, penalite = 0, bloque = false, choisi = null, mort = false, minuteur = 0;
  const nomDe = id => ROLES.find(r => r[0] === id)[1];
  const lumiere = id => { ROLES.forEach(([k]) => g[k].traverse(m => { if (m.isMesh) { if (!m.userData.mat) m.userData.mat = m.material; if (k === id) { if (!m.userData.vif) { m.userData.vif = m.userData.mat.clone(); m.userData.vif.emissive = new THREE.Color(0xE2AE4F); m.userData.vif.emissiveIntensity = .38; } m.material = m.userData.vif; } else m.material = m.userData.mat; } })); };
  const montrer = id => { choisi = id; lumiere(id); if (!id) { fiche.hidden = true; return; } const r = ROLES.find(x => x[0] === id); fiche.innerHTML = `<b>${T(r[1])}</b><p>${T(r[2])}</p>`; fiche.hidden = false; };
  const ecoule = () => Math.round((Date.now() - debut) / 100) + penalite;
  function bacHtml(liste) { bac.innerHTML = liste.map(id => `<button type="button" data-piece="${id}"><img src="${vignettes[id]}" alt=""><span>${T(nomDe(id))}</span></button>`).join(''); }
  async function palmares(p) { try { p = p || await O.rpc('jeu_palmares', { p_jeu: 'moteur', p_niveau: 1 }); if (!mort) $('.moteur-classement').innerHTML = p && p.premiers.length ? `<h2>${T('Les plus rapides')}</h2>${O.palmares(p, O.temps)}` : ''; } catch (e) {} }
  function passer(m) {
    mode = m; clearInterval(minuteur); montrer(null); fiche.classList.remove('gagne'); hote.querySelectorAll('[data-mode]').forEach(b => { const on = b.dataset.mode === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('.moteur-chrono').textContent = ''; $('.moteur-etape').textContent = ''; $('.moteur-curseur').hidden = m === 'assembler'; ROLES.forEach(([id]) => { g[id].visible = true; g[id].position.set(0, 0, 0); g[id].rotation.set(0, 0, 0); }); th = 0; vitesse = 0; angle(0); bac.innerHTML = '';
    if (m === 'decouvrir') { $('.moteur-curseur span').textContent = t('Éclater'); curseur.value = 55; eclater(.55); bacHtml(ROLES.map(r => r[0])); S.viserVers([15.5, 11.5, 25], [0, 4.7, .2]); }
    if (m === 'marche') { $('.moteur-curseur span').textContent = t('Vitesse'); curseur.value = 25; vitesse = 2.4; S.viserVers([10, 7.8, 18.6], [0, 3.35, 0]); }
    if (m === 'assembler') { pose = new Set(); penalite = 0; bloque = false; ROLES.forEach(([id]) => { g[id].visible = false; }); const l = ROLES.map(r => r[0]); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } bacHtml(l); debut = Date.now(); const c = $('.moteur-chrono'); c.textContent = O.temps(0); minuteur = setInterval(() => { if (mode === 'assembler' && pose.size < 13) c.textContent = O.temps(ecoule()); }, 100); $('.moteur-etape').textContent = '0 / 13'; S.viserVers([10.4, 8, 19], [0, 3.35, 0]); }
  }
  async function poser(id, bt) {
    if (bloque || pose.has(id)) return; const r = ROLES.find(x => x[0] === id), manque = r[3].find(k => !pose.has(k));
    if (manque) { penalite += 50; bt.classList.remove('non'); void bt.offsetWidth; bt.classList.add('non'); $('.moteur-etape').textContent = '+5 s · ' + t('À poser avant') + ' : ' + t(nomDe(manque)); return; }
    pose.add(id); bt.disabled = true; bt.classList.add('pose'); $('.moteur-etape').textContent = pose.size + ' / 13'; const o = g[id], d = new THREE.Vector3(...ECART[id]).multiplyScalar(1.3); if (d.length() < 2) d.set(0, -3, 4); o.visible = true;
    const total = pose.size === 13 ? ecoule() : 0; if (total) { clearInterval(minuteur); $('.moteur-chrono').textContent = O.temps(total); }
    await S.animer(.75, k => { o.position.copy(d).multiplyScalar(1 - k); o.rotation.y = (1 - k) * 1.4; }); if (mort) return; if (total) gagner(total);
  }
  async function gagner(total) {
    const avant = O.donnees().moteur; if (!avant || total < avant) O.noter(d => { d.moteur = total; });
    vitesse = 3; $('.moteur-curseur').hidden = false; $('.moteur-curseur span').textContent = t('Vitesse'); curseur.value = 30; mode = 'marche'; bac.innerHTML = '';
    fiche.innerHTML = `<b>${T('Le moteur démarre !')}</b><p>${O.temps(total)}${avant ? ' · ' + T('record') + ' ' + O.temps(Math.min(avant, total)) : ' · +100 XP'}</p><button type="button" class="btn btn--primary" data-rejouer>${ico('rotate')}${T('Rejouer')}</button>`; fiche.classList.add('gagne'); fiche.hidden = false;
    try { palmares(await O.rpc('jeu_score', { p_jeu: 'moteur', p_niveau: 1, p_score: Math.max(120, total) })); } catch (e) { console.warn(e.message); }
  }
  hote.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.mode) passer(b.dataset.mode); else if (b.hasAttribute('data-rejouer')) passer('assembler'); else if (b.dataset.piece) mode === 'assembler' ? poser(b.dataset.piece, b) : montrer(choisi === b.dataset.piece ? null : b.dataset.piece); });
  curseur.addEventListener('input', () => { const v = +curseur.value / 100; if (mode === 'decouvrir') eclater(v); else vitesse = v * 9.6; });
  S.surToucher(e => { if (mode === 'assembler') return; const v = S.viser(e, ROLES.map(r => g[r[0]]).filter(x => x.visible))[0]; let o = v && v.object; while (o && !ROLES.some(r => r[0] === o.name)) o = o.parent; montrer(o ? o.name : null); });
  let tp = -1; S.boucle(dt => { if (mode === 'marche' && vitesse) { th += vitesse * dt; const k = angle(th); if (k !== tp || !$('.moteur-etape').textContent) { tp = k; $('.moteur-etape').textContent = (k + 1) + ' · ' + t(TEMPS[k]); } } });
  passer('decouvrir'); palmares();
  return { detruire() { mort = true; clearInterval(minuteur); S.detruire(); } };
}
