import { NX, NY, U, FIN, moteur } from './academy-jeu-vent-calcul.js?v=82';
const NIVEAUX = [
  { id: 1, nom: 'La forme libre', but: 'Dessinez la forme qui résiste le moins à l’air.', aire: 800, cible: 35 },
  { id: 2, nom: 'La voiture', but: 'Habillez la cabine et le moteur sans les découvrir.', zones: [[80, 54, 58, 14], [98, 42, 24, 12]], cible: 80 },
  { id: 3, nom: 'Le train', but: 'Profilez la motrice : tout le compartiment doit rester couvert.', zones: [[74, 39, 60, 24]], cible: 65 }
];
export default async function (hote, O) {
  const { T, t, ico, esc } = O, A = { ux: new Float32Array(NX * NY).fill(U), uy: new Float32Array(NX * NY), trainee: 0 }; let N = NIVEAUX[0], outil = 'crayon', phase = 'dessin', mort = false, raf = 0, pas = 0, dessine = false, prec = null, vue = 'fumee', course = 0, note = false, ouvrier = null, calculer = null;
  hote.innerHTML = `<div class="pont-niveaux" role="group" aria-label="${T('Défi')}">${NIVEAUX.map(n => `<button type="button" data-n="${n.id}"><b>${n.id}</b><span>${T(n.nom)}</span><em class="vent-rec" data-rec="${n.id}"></em></button>`).join('')}</div>
    <div class="jeu-cadre vent-cadre" dir="ltr"><canvas class="pont-toile" data-no-swipe role="img" aria-label="${T('Soufflerie : dessinez votre forme')}"></canvas><div class="vent-haut"><span data-aire></span><b data-cx></b></div></div>
    <p class="pont-info" aria-live="polite"></p>
    <div class="pont-outils"><div class="seg pont-seg" role="group" aria-label="${T('Outil')}"><button type="button" data-o="crayon">${ico('edit')}${T('Dessiner')}</button><button type="button" data-o="gomme">${ico('x')}${T('Gommer')}</button></div>
      <div class="seg pont-seg" role="group" aria-label="${T('Affichage')}"><button type="button" data-v="fumee">${T('Fumée')}</button><button type="button" data-v="vitesse">${T('Vitesse de l’air')}</button></div>
      <button type="button" class="btn btn--ghost" data-a="vider">${ico('x')}${T('Tout effacer')}</button><button type="button" class="btn btn--primary btn--lg" data-tester data-a="souffler">${ico('play')}${T('Souffler')}</button></div>
    <div class="vent-modeles" role="group" aria-label="${T('Formes à essayer')}">${[['brique', 'Brique'], ['cylindre', 'Cylindre'], ['goutte', 'Goutte d’eau'], ['aile', 'Aile d’avion'], ['berline', 'Berline'], ['camion', 'Camion']].map(([k, n]) => `<button type="button" data-m="${k}"><canvas width="96" height="40"></canvas><span>${T(n)}</span></button>`).join('')}</div><div class="vent-classement"></div>`;
  const $ = s => hote.querySelector(s), cv = $('.vent-cadre canvas'), c = cv.getContext('2d'), fond = document.createElement('canvas'); fond.width = NX; fond.height = NY; const fc = fond.getContext('2d'), im = fc.createImageData(NX, NY);
  const forme = new Uint8Array(NX * NY), G = [], NG = 1500; for (let i = 0; i < NG; i++) G.push({ x: Math.random() * NX, y: 0, v: 0 });
  const grains = g => { g.x = 0; g.y = (Math.floor(Math.random() * 20) + .5) * NY / 20 + (Math.random() - .5) * .9; g.a = 0; }; G.forEach(g => { grains(g); g.x = Math.random() * NX; });
  const zone = (x, y) => (N.zones || []).some(z => x >= z[0] && x < z[0] + z[2] && y >= z[1] && y < z[1] + z[3]);
  const pinceau = (x, y, r, v, F) => { for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if (i > 34 && i < 176 && j > 14 && j < NY - 15 && (i - x) ** 2 + (j - y) ** 2 <= r * r) (F || forme)[j * NX + i] = v; };
  const poly = (p, F) => { for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y + .5) !== (p[j][1] > y + .5) && x + .5 < (p[j][0] - p[i][0]) * (y + .5 - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; if (d) F[y * NX + x] = 1; } };
  const MODELES = {
    brique: F => poly([[86, 38], [110, 38], [110, 62], [86, 62]], F), cylindre: F => pinceau(98, 50, 12.5, 1, F),
    goutte: F => poly(Array.from({ length: 80 }, (_, i) => { const a = i / 80 * 6.283, s = (1 - Math.cos(a)) / 2; return [68 + 76 * s, 50 + Math.sign(Math.sin(a)) * 22 * (1.485 * Math.sqrt(s) - .63 * s - 1.758 * s * s + 1.4215 * s ** 3 - .518 * s ** 4)]; }), F),
    aile: F => poly(Array.from({ length: 80 }, (_, i) => { const a = i / 80 * 6.283, s = (1 - Math.cos(a)) / 2, yc = s < .4 ? .06 / .16 * (.8 * s - s * s) : .06 / .36 * (.2 + .8 * s - s * s), e = .7 * (.2969 * Math.sqrt(s) - .126 * s - .3516 * s * s + .2843 * s ** 3 - .1036 * s ** 4) * Math.sign(Math.sin(a)), X = 80 * s, Y = -80 * (yc + e), d = .17; return [64 + X * Math.cos(d) - Y * Math.sin(d), 44 + X * Math.sin(d) + Y * Math.cos(d)]; }), F),
    berline: F => { poly([[70, 58], [74, 54], [92, 51], [102, 41], [124, 41], [139, 51], [152, 53], [153, 68], [70, 68]], F); pinceau(85, 68, 5, 1, F); pinceau(138, 68, 5, 1, F); },
    camion: F => { poly([[66, 42], [84, 42], [84, 32], [152, 32], [152, 70], [66, 70]], F); [78, 128, 142].forEach(x => pinceau(x, 70, 5, 1, F)); }
  };
  hote.querySelectorAll('[data-m] canvas').forEach(k => { const F = new Uint8Array(NX * NY), x = k.getContext('2d'); MODELES[k.parentNode.dataset.m](F); x.fillStyle = '#E2AE4F'; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) if (F[j * NX + i]) x.fillRect((i - 60) * .96, (j - 30) * .96 - .5, 1.2, 1.2); });
  const aire = () => forme.reduce((a, b) => a + b, 0);
  const manque = () => { if (!N.zones) return Math.max(0, N.aire - aire()); let m = 0; N.zones.forEach(z => { for (let y = z[1]; y < z[1] + z[3]; y++) for (let x = z[0]; x < z[0] + z[2]; x++) if (!forme[y * NX + x]) m++; }); return m; };
  const REF = .259, indice = () => Math.max(1, Math.round(A.trainee / REF * 100));
  const info = (m, v) => { $('.pont-info').innerHTML = m + (v || ''); };
  const recs = () => { const d = O.donnees().vent || {}; NIVEAUX.forEach(n => { $(`[data-rec="${n.id}"]`).textContent = d[n.id] ? t('Traînée') + ' ' + d[n.id] : ''; }); };
  function etiquettes() {
    const m = manque(), a = aire(); $('[data-aire]').textContent = N.zones ? (m ? t('À couvrir') + ' : ' + m : t('Tout est couvert')) : t('Surface') + ' ' + a + ' / ' + N.aire; $('[data-aire]').classList.toggle('ok', !m);
    $('[data-cx]').textContent = phase === 'dessin' ? '' : pas < FIN ? t('Mesure…') + ' ' + Math.floor(pas / FIN * 100) + ' %' : t('Traînée') + ' ' + indice() + ' (' + t('Brique') + ' 100)';
    const b = $('[data-a="souffler"]'); b.disabled = a < 30; b.innerHTML = phase === 'dessin' ? ico('play') + T('Souffler') : ico('edit') + T('Modifier');
  }
  function modele(k) { arreter(); forme.fill(0); MODELES[k](forme); souffler(); }
  function arreter() { phase = 'dessin'; pas = 0; course++; if (calculer) calculer({}); info(T(N.but)); etiquettes(); }
  function recu(m) {
    if (mort || m.id !== course || phase !== 'vent') return;
    A.ux = m.ux; A.uy = m.uy; pas = m.pas; if (pas <= FIN) A.trainee = m.trainee; etiquettes();
    if (pas >= FIN && !note) { note = true; noter(); }
  }
  function lancer(mur) {
    if (!calculer) {
      const secours = () => { ouvrier = null; calculer = moteur(recu); };
      try { ouvrier = new Worker(new URL('./academy-jeu-vent-calcul.js?v=82', import.meta.url), { type: 'module' }); ouvrier.onmessage = e => recu(e.data); ouvrier.onerror = () => { if (mort || !ouvrier) return; ouvrier.terminate(); secours(); if (phase === 'vent') calculer({ id: course, mur: forme.slice() }); }; calculer = m => ouvrier.postMessage(m); } catch (e) { secours(); }
    }
    calculer({ id: ++course, mur });
  }
  function souffler() { A.ux.fill(U); A.uy.fill(0); A.trainee = 0; lancer(forme.slice()); G.forEach(g => { grains(g); g.x = Math.random() * NX; }); phase = 'vent'; pas = 0; note = false; info(T('Le vent arrive par la gauche.')); etiquettes(); }
  async function noter() {
    if (manque()) { info(T(N.zones ? 'Couvrez toute la zone bleue pour valider le défi.' : 'Forme trop petite pour valider le défi : agrandissez-la.')); return; }
    const s = indice(), av = (O.donnees().vent || {})[N.id]; if (!av || s < av) O.noter(d => { d.vent = d.vent || {}; d.vent[N.id] = s; });
    const ok = s <= N.cible, avOk = av && av <= N.cible; info(`<b>${T('Traînée')} ${s}</b> · ${T(ok ? 'Défi réussi !' : 'Objectif')}${ok ? '' : ' ' + N.cible}${ok && !avOk ? ' · <b>+50 XP</b>' : ''}`); recs();
    if (ok) try { palmares(await O.rpc('jeu_score', { p_jeu: 'vent', p_niveau: N.id, p_score: s })); } catch (e) { console.warn(e.message); }
  }
  async function palmares(p) { const n = N.id; try { p = p || await O.rpc('jeu_palmares', { p_jeu: 'vent', p_niveau: n }); if (!mort && N.id === n) $('.vent-classement').innerHTML = p && p.premiers.length ? `<h2>${T('Les plus aérodynamiques')}</h2>${O.palmares(p, s => t('Traînée') + ' ' + s)}` : ''; } catch (e) {} }
  function niveau(n) { N = NIVEAUX[n - 1]; hote.querySelectorAll('[data-n]').forEach(b => { b.classList.toggle('on', +b.dataset.n === n); b.setAttribute('aria-pressed', +b.dataset.n === n); }); forme.fill(0); $('.vent-classement').innerHTML = ''; arreter(); palmares(); }
  const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * NX, (e.clientY - r.top) / r.height * NY]; };
  const trait = p => { const r = outil === 'gomme' ? 5 : 3.4, n = prec ? Math.max(1, Math.ceil(Math.hypot(p[0] - prec[0], p[1] - prec[1]))) : 1, q = prec || p; for (let i = 0; i <= n; i++) pinceau(q[0] + (p[0] - q[0]) * i / n, q[1] + (p[1] - q[1]) * i / n, r, outil === 'gomme' ? 0 : 1); prec = p; etiquettes(); };
  let boucleDe = [];
  cv.addEventListener('pointerdown', e => { if (phase !== 'dessin') arreter(); cv.setPointerCapture(e.pointerId); dessine = true; prec = null; const p = pt(e); boucleDe = [p]; trait(p); });
  cv.addEventListener('pointermove', e => { if (dessine) { const p = pt(e); boucleDe.push(p); trait(p); } });
  const fin = () => { if (!dessine) return; dessine = false; const b = boucleDe; if (outil === 'crayon' && b.length > 12 && Math.hypot(b[0][0] - b[b.length - 1][0], b[0][1] - b[b.length - 1][1]) < 14) { const F = new Uint8Array(NX * NY); poly(b, F); for (let y = 15; y < NY - 15; y++) for (let x = 35; x < 176; x++) if (F[y * NX + x]) forme[y * NX + x] = 1; } etiquettes(); };
  cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
  const actif = (a, v) => hote.querySelectorAll(`[data-${a}]`).forEach(b => { const on = b.dataset[a] === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  hote.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.n) niveau(+b.dataset.n); else if (b.dataset.o) { outil = b.dataset.o; actif('o', outil); if (phase !== 'dessin') arreter(); } else if (b.dataset.v) { vue = b.dataset.v; actif('v', vue); } else if (b.dataset.m) modele(b.dataset.m); else if (b.dataset.a === 'vider') { forme.fill(0); arreter(); } else if (b.dataset.a === 'souffler') phase === 'dessin' ? souffler() : arreter(); });

  const PAL = Array.from({ length: 256 }, (_, i) => { const k = i / 255, p = [[8, 24, 52], [21, 76, 121], [46, 158, 170], [240, 205, 120], [226, 78, 60]], j = Math.min(3, Math.floor(k * 4)), f = k * 4 - j; return p[j].map((v, z) => v + (p[j + 1][z] - v) * f); });
  let avant = performance.now();
  function image() {
    raf = 0; if (mort) return; raf = requestAnimationFrame(image); if (document.hidden || !hote.isConnected) return;
    const w = cv.clientWidth, h = Math.round(w * NY / NX), k = Math.min(2, devicePixelRatio || 1); if (!w) return; if (cv.width !== Math.round(w * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); cv.style.height = h + 'px'; }
    const ici = performance.now(), cadence = Math.min(14, (ici - avant) * .32); avant = ici;
    const s = cv.width / NX, vit = phase === 'vent' && vue === 'vitesse', dd = im.data;
    for (let i = 0; i < NX * NY; i++) { const p = vit ? PAL[Math.min(255, Math.round(Math.hypot(A.ux[i], A.uy[i]) / U * 140))] : PAL[0]; dd[i * 4] = p[0]; dd[i * 4 + 1] = p[1]; dd[i * 4 + 2] = p[2]; dd[i * 4 + 3] = 255; }
    fc.putImageData(im, 0, 0); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(fond, 0, 0, cv.width, cv.height); c.setTransform(s, 0, 0, s, 0, 0);
    if (phase === 'dessin') { c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = .3; c.beginPath(); for (let x = 0; x <= NX; x += 10) { c.moveTo(x, 0); c.lineTo(x, NY); } for (let y = 0; y <= NY; y += 10) { c.moveTo(0, y); c.lineTo(NX, y); } c.stroke(); c.strokeStyle = 'rgba(226,174,79,.55)'; c.setLineDash([3, 2]); c.strokeRect(35, 15, 141, NY - 30); c.setLineDash([]); }
    if (phase === 'vent') { c.lineCap = 'round'; for (let b = 0; b < 3; b++) { c.strokeStyle = vit ? 'rgba(255,255,255,.4)' : ['rgba(150,200,240,.75)', 'rgba(235,240,245,.8)', 'rgba(255,190,120,.9)'][b]; c.lineWidth = .55; c.beginPath(); G.forEach(g => { const i = Math.min(NY - 1, Math.max(0, g.y | 0)) * NX + Math.min(NX - 1, g.x | 0), a = A.ux[i], d = A.uy[i], v = Math.hypot(a, d) / U; if (b === 0) { g.px = g.x; g.py = g.y; g.x += a * cadence * 1.1; g.y += d * cadence * 1.1; g.a++; const n = Math.min(NY - 1, Math.max(0, g.y | 0)) * NX + Math.min(NX - 1, Math.max(0, g.x | 0)); if (g.x >= NX - 1 || g.x < 0 || g.y < 0 || g.y >= NY || forme[n] || g.a > 900) { grains(g); g.px = g.x; g.py = g.y; } } if ((v < .75 ? 0 : v < 1.2 ? 1 : 2) === b) { c.moveTo(g.px - a / U * 1.6, g.py - d / U * 1.6); c.lineTo(g.x, g.y); } }); c.stroke(); } }
    c.fillStyle = '#E2AE4F'; for (let y = 0; y < NY; y++) { let x = 0; while (x < NX) { if (!forme[y * NX + x]) { x++; continue; } const d = x; while (x < NX && forme[y * NX + x]) x++; c.fillRect(d - .1, y - .1, x - d + .2, 1.2); } }
    if (N.zones) N.zones.forEach(z => { c.fillStyle = 'rgba(79,163,232,.45)'; c.fillRect(...z); c.strokeStyle = '#9BD0FF'; c.lineWidth = .6; c.strokeRect(...z); });
    if (phase === 'vent') { c.strokeStyle = 'rgba(155,208,255,.9)'; c.lineWidth = 1; for (let y = 20; y < NY; y += 20) { c.beginPath(); c.moveTo(3, y); c.lineTo(11, y); c.lineTo(8, y - 2); c.moveTo(11, y); c.lineTo(8, y + 2); c.stroke(); } }
  }
  actif('o', outil); actif('v', vue); recs(); niveau(1); image();
  return { detruire() { mort = true; course++; if (ouvrier) ouvrier.terminate(); else if (calculer) calculer({}); cancelAnimationFrame(raf); } };
}
