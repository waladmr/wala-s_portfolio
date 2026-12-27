const PANNES = {
  saine: ['Machine saine', 'Un ronronnement régulier, sans choc ni raie dominante.'],
  balourd: ['Balourd', 'Une forte vibration à la fréquence de rotation : la masse est mal répartie.'],
  roulement: ['Roulement écaillé', 'Des chocs rapides et réguliers qui font sonner les hautes fréquences.'],
  dent: ['Dent cassée', 'Un seul choc sec à chaque tour de la roue.'],
  alignement: ['Défaut d’alignement', 'La vibration domine à deux fois la fréquence de rotation.'],
  cavitation: ['Cavitation', 'Un bruit de graviers irrégulier : des bulles implosent dans la pompe.'],
  courroie: ['Courroie qui patine', 'Un sifflement aigu qui monte et descend.'],
  graissage: ['Manque de graissage', 'Un frottement rauque et continu, modulé par la rotation.']
};
const NIVEAUX = [
  { nom: 'Apprenti', p: ['saine', 'dent', 'courroie'], bruit: .5 }, { nom: 'Opérateur', p: ['saine', 'balourd', 'dent', 'cavitation'], bruit: .7 }, { nom: 'Technicien', p: ['saine', 'roulement', 'dent', 'graissage'], bruit: .85 },
  { nom: 'Expert', p: ['balourd', 'alignement', 'roulement', 'graissage', 'saine'], bruit: 1 }, { nom: 'Ingénieur', p: ['roulement', 'dent', 'cavitation', 'graissage', 'alignement', 'balourd'], bruit: 1.2 }, { nom: 'Oreille d’or', p: Object.keys(PANNES), bruit: 1.6 }
];
export function synthese(panne, tr, bruit, fe) {
  const n = Math.round(fe * 4), d = new Float32Array(n), f = Math.round(tr / 60 * 4) / 4, w = 2 * Math.PI / fe; let b1 = 0, b2 = 0, b3 = 0;
  const choc = (t0, a, fr, am) => { const i0 = Math.round(t0 * fe), l = Math.min(n, Math.round(fe * 5 / am)); for (let i = 0; i < l; i++) d[(i0 + i) % n] += a * Math.exp(-i / fe * am) * (Math.sin(w * fr * i) + .5 * Math.sin(w * fr * 1.73 * i)); };
  const rp = x => Math.round(x * 4) / 4, h = (fr, a, ph) => { const k = w * rp(fr); for (let i = 0; i < n; i++) d[i] += a * Math.sin(k * i + (ph || 0)); };
  h(f, .05); h(2 * f, .035, 1); h(3 * f, .02, 2); h(50, .035); h(100, .05, .5); h(12 * f, .025, .7); h(24 * f, .012, .2);
  const brut = new Float32Array(n); for (let i = 0; i < n; i++) { const r = Math.random() * 2 - 1; b1 += (r - b1) * .06; b2 += (r - b2) * .35; brut[i] = b1 * .22 + b2 * .028; }
  const lis = Math.round(fe * .05); for (let i = 0; i < lis; i++) { const k = i / lis; brut[i] = brut[i] * k + brut[(n - lis + i) % n] * (1 - k); } for (let i = 0; i < n; i++) d[i] += brut[i] * bruit;
  if (panne === 'balourd') { h(f, .34); for (let i = 0; i < n; i++) d[i] += .2 * Math.pow(Math.max(0, Math.sin(w * f * i)), 3) * Math.sin(w * rp(70) * i); }
  if (panne === 'alignement') { h(2 * f, .3, .4); h(f, .07); for (let i = 0; i < n; i++) d[i] += .17 * Math.pow(Math.max(0, Math.sin(w * 2 * f * i)), 3) * Math.sin(w * rp(95) * i); }
  if (panne === 'dent') for (let k = 0; k < 4 * f; k++) choc(k / f, .55, 820, 60);
  if (panne === 'roulement') { const fb = Math.round(f * 3.58 * 4) / 4; for (let k = 0; k < 4 * fb; k++) choc(k / fb, .3 + Math.random() * .08, 3300, 240); }
  if (panne === 'cavitation') for (let k = 0; k < 1100; k++) choc(Math.random() * 4, Math.pow(Math.random(), 2.4) * .3, 900 + Math.random() * 3800, 260 + Math.random() * 500);
  if (panne === 'courroie') { let ph = 0; for (let i = 0; i < n; i++) { const u = i / fe; ph += w * (1500 + 260 * Math.sin(2 * Math.PI * .5 * u)); d[i] += (.12 + .1 * Math.sin(2 * Math.PI * u)) * (Math.sin(ph) + .4 * Math.sin(2 * ph)); } }
  if (panne === 'graissage') for (let i = 0; i < n; i++) { const r = Math.random() * 2 - 1; b3 += (r - b3) * .5; d[i] += (r - b3) * .3 * (.55 + .45 * Math.sin(w * f * i)); }
  let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); const g = .82 / Math.max(m, .3); for (let i = 0; i < n; i++) d[i] *= g; return d;
}
export default async function (hote, O) {
  const { T, t, ico, esc } = O, NB = 5; let ctx = null, src = null, gain = null, ana = null, mort = false, raf = 0, partie = null, joue = '', horloge = 0, ang = 0;
  const audio = () => { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); ana = ctx.createAnalyser(); ana.fftSize = 4096; ana.smoothingTimeConstant = .72; ana.minDecibels = -72; ana.maxDecibels = -14; gain = ctx.createGain(); gain.gain.value = .75; ana.connect(gain).connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  const couper = () => { if (src) { try { src.stop(); } catch (e) {} src.disconnect(); src = null; } joue = ''; boutons(); };
  function jouer(quoi) {
    const a = audio(), c = partie.cas[partie.i]; if (src) { try { src.stop(); } catch (e) {} src.disconnect(); } const cle = quoi === 'malade' ? 'son' : 'ref'; if (!c[cle]) c[cle] = synthese(quoi === 'malade' ? c.panne : 'saine', c.tr, NIVEAUX[partie.n].bruit, a.sampleRate);
    const b = a.createBuffer(1, c[cle].length, a.sampleRate); b.copyToChannel(c[cle], 0); src = a.createBufferSource(); src.buffer = b; src.loop = true; src.playbackRate.value = partie.lent ? .4 : 1; src.connect(ana); src.start(); joue = quoi; boutons();
  }
  function boutons() { hote.querySelectorAll('[data-son]').forEach(b => { const on = joue === b.dataset.son; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.querySelector('.ic').outerHTML = ico(on ? 'timer' : 'play'); }); const l = hote.querySelector('[data-lent]'); if (l) { l.classList.toggle('on', partie.lent); l.setAttribute('aria-pressed', !!partie.lent); } }
  const faits = () => O.donnees().sons || {};
  function accueil() {
    couper(); clearInterval(horloge); partie = null; const f = faits();
    hote.innerHTML = `<div class="sons-niveaux">${NIVEAUX.map((n, i) => { const ouvert = i === 0 || f[i]; return `<button type="button" data-niv="${i}" ${ouvert ? '' : 'disabled'}><b>${i + 1}</b><span><strong>${T(n.nom)}</strong><small>${n.p.length} ${T('diagnostics possibles')}</small></span>${f[i + 1] ? `<em>${ico('check')}${O.temps(f[i + 1])}</em>` : ouvert ? '' : ico('lock')}</button>`; }).join('')}</div>
      <h2>${T('Le carnet du diagnostic')}</h2><dl class="sons-carnet">${Object.values(PANNES).map(p => `<div><dt>${T(p[0])}</dt><dd>${T(p[1])}</dd></div>`).join('')}</dl>`;
  }
  function lancer(n) {
    const P = NIVEAUX[n].p, cas = []; while (cas.length < NB) { const l = P.slice().sort(() => Math.random() - .5); l.forEach(p => { if (cas.length < NB && (!cas.length || cas[cas.length - 1].panne !== p)) cas.push({ panne: p, tr: [900, 1200, 1500, 1500, 1800][Math.floor(Math.random() * 5)] }); }); }
    partie = { n, cas, i: 0, erreurs: 0, debut: Date.now(), lent: false, rep: null }; ecran(); audio(); jouer('malade'); clearInterval(horloge); horloge = setInterval(() => { const e = hote.querySelector('[data-chrono]'); if (e && partie && !partie.fini) e.textContent = O.temps(duree()); }, 100);
  }
  const duree = () => Math.round((Date.now() - partie.debut) / 100) + partie.erreurs * 100;
  function ecran() {
    const c = partie.cas[partie.i], N = NIVEAUX[partie.n];
    hote.innerHTML = `<div class="jeu-cadre sons-cadre" dir="ltr"><canvas role="img" aria-label="${T('Machine et spectre du son')}"></canvas><div class="sons-haut"><span dir="auto">${T('Machine')} ${partie.i + 1} / ${NB} · ${c.tr} ${T('tr/min')}</span><b data-chrono role="timer"></b></div></div>
      <div class="sons-ecoute"><button type="button" class="btn btn--ghost" data-son="malade" aria-pressed="false">${ico('play')}${T('Cette machine')}</button><button type="button" class="btn btn--ghost" data-son="saine" aria-pressed="false">${ico('play')}${T('La même, en bon état')}</button><button type="button" class="btn btn--ghost" data-lent aria-pressed="false">${ico('timer')}${T('Au ralenti')}</button></div>
      <h2>${T('Quel est le problème ?')}</h2><div class="sons-choix">${N.p.map(p => `<button type="button" data-rep="${p}">${T(PANNES[p][0])}</button>`).join('')}</div><div class="sons-verdict" aria-live="polite"></div>`;
    boutons(); dessiner();
  }
  function repondre(p, b) {
    if (partie.rep) return; const c = partie.cas[partie.i];
    if (p !== c.panne) { partie.erreurs++; b.disabled = true; b.classList.add('faux'); hote.querySelector('.sons-verdict').innerHTML = `<p><b>+10 s</b> · ${T(PANNES[p][1])}</p>`; return; }
    partie.rep = p; b.classList.add('juste'); hote.querySelectorAll('[data-rep]').forEach(x => { x.disabled = true; }); const der = partie.i === NB - 1; if (der) { partie.total = duree(); partie.fini = true; clearInterval(horloge); }
    hote.querySelector('.sons-verdict').innerHTML = `<p><b>${T('Bon diagnostic !')}</b> ${T(PANNES[p][1])}</p><button type="button" class="btn btn--primary btn--lg" data-suite>${T(der ? 'Voir le résultat' : 'Machine suivante')}</button>`; hote.querySelector('[data-suite]').focus({ preventScroll: true });
  }
  async function fin() {
    couper(); const n = partie.n + 1, s = partie.total, av = faits()[n]; if (!av || s < av) O.noter(d => { d.sons = d.sons || {}; d.sons[n] = s; }); const er = partie.erreurs, suite = n < NIVEAUX.length;
    hote.innerHTML = `<div class="duel-fin gagne"><h2>${T(er ? 'Machines réparées !' : 'Diagnostic parfait !')}</h2><p>${O.temps(s)} · ${er} ${T(er > 1 ? 'erreurs' : 'erreur')}</p>${av ? '' : '<p class="duel-xp">+40 XP</p>'}<div class="jeu-boutons">${suite ? `<button type="button" class="btn btn--primary btn--lg" data-niv="${n}">${T('Niveau suivant')}</button>` : ''}<button type="button" class="btn btn--ghost btn--lg" data-niv="${n - 1}">${ico('rotate')}${T('Rejouer')}</button><button type="button" class="btn btn--ghost btn--lg" data-accueil>${T('Retour')}</button></div></div><div data-pal></div>`;
    try { const p = await O.rpc('jeu_score', { p_jeu: 'sons', p_niveau: n, p_score: Math.max(60, s) }), z = hote.querySelector('[data-pal]'); if (z && p && p.premiers.length) z.innerHTML = `<h2>${T('Les meilleures oreilles')}</h2>${O.palmares(p, O.temps)}`; } catch (e) { console.warn(e.message); }
  }
  const dent = (c, cx, cy, r, n, a) => { c.beginPath(); for (let i = 0; i < n; i++) { const p = i / n * 6.283 + a, q = Math.PI / n; [[r, -.55], [r * 1.14, -.28], [r * 1.14, .28], [r, .55]].forEach(([k, s], j) => { const x = cx + Math.cos(p + s * q) * k, y = cy + Math.sin(p + s * q) * k; i || j ? c.lineTo(x, y) : c.moveTo(x, y); }); } c.closePath(); };
  let avant = 0;
  function dessiner(ts) {
    cancelAnimationFrame(raf); if (mort || !partie) return; const cv = hote.querySelector('.sons-cadre canvas'); if (!cv) return; raf = requestAnimationFrame(dessiner); if (document.hidden) return;
    const w = cv.clientWidth, h = Math.max(280, Math.min(380, w * .42)), k = Math.min(2, devicePixelRatio || 1); if (!w) return; if (cv.width !== Math.round(w * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); cv.style.height = h + 'px'; }
    const c = cv.getContext('2d'), P = partie.cas[partie.i], dt = Math.min(.05, avant ? ((ts || 0) - avant) / 1000 : 0); avant = ts || 0; c.setTransform(k, 0, 0, k, 0, 0); const f = c.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#10263F'); f.addColorStop(1, '#060E19'); c.fillStyle = f; c.fillRect(0, 0, w, h);
    if (joue) ang += dt * P.tr / 60 * 6.283 * (partie.lent ? .05 : .125) * (O.reduit() ? .2 : 1);
    const large = w > 620, mw = large ? w * .44 : w, mh = large ? h : h * .5, s = Math.min(mw / 330, mh / 190), sec = joue ? Math.sin(ang * 2) * 1.1 : 0; c.save(); c.translate(mw / 2 - 165 * s, mh / 2 - 84 * s + (large ? 10 : 18)); c.scale(s, s); c.translate(0, O.reduit() ? 0 : sec);
    c.fillStyle = '#0B1A2C'; c.fillRect(8, 150, 314, 14); const r = (x, y, l, m, z, q) => { c.fillStyle = q; c.beginPath(); c.roundRect ? c.roundRect(x, y, l, m, z) : c.rect(x, y, l, m); c.fill(); };
    r(20, 62, 104, 78, 12, '#1B4F8F'); for (let i = 0; i < 7; i++) r(28, 70 + i * 9, 88, 3, 1, '#153E72'); r(34, 138, 20, 12, 2, '#153E72'); r(90, 138, 20, 12, 2, '#153E72'); r(52, 48, 36, 16, 4, '#E2AE4F'); r(124, 94, 62, 13, 2, '#C6D0DB'); r(146, 82, 22, 37, 4, '#8391A0');
    c.strokeStyle = '#2B3A4C'; c.lineWidth = 2; for (let i = 0; i < 4; i++) { const y = 100.5 + Math.sin(ang + i * 1.57) * 17, v = Math.cos(ang + i * 1.57) > 0; if (v) { c.beginPath(); c.moveTo(147, y); c.lineTo(167, y); c.stroke(); } }
    r(184, 46, 128, 104, 10, '#26384D'); r(192, 54, 112, 88, 7, '#0D1826'); dent(c, 222, 100, 24, 14, ang); c.fillStyle = '#E2AE4F'; c.fill(); dent(c, 268, 100, 18.3, 11, -ang * 14 / 11 + .28); c.fillStyle = '#AEB9C6'; c.fill(); [[222, 100, 6], [268, 100, 5]].forEach(([x, y, z]) => { c.fillStyle = '#0D1826'; c.beginPath(); c.arc(x, y, z, 0, 7); c.fill(); }); c.restore();
    const sx = large ? w * .48 : 18, sw = w - sx - 18, sy = large ? 52 : h * .5 + 10, sh = h - sy - 26; c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1; c.font = '500 11px system-ui, sans-serif'; c.fillStyle = '#B9C6D5'; c.textAlign = 'center'; const xf = q => sx + sw * Math.log(q / 10) / Math.log(800);
    [20, 50, 100, 500, 1000, 5000].forEach(q => { const x = xf(q); c.beginPath(); c.moveTo(x, sy); c.lineTo(x, sy + sh); c.stroke(); c.fillText(q < 1000 ? q + ' Hz' : q / 1000 + ' kHz', x, sy + sh + 16); });
    if (ana && joue) { const D = new Uint8Array(ana.frequencyBinCount); ana.getByteFrequencyData(D); const nb = Math.floor(sw / 5), hz = ctx.sampleRate / ana.fftSize; for (let i = 0; i < nb; i++) { const a = 10 * Math.pow(800, i / nb), b = 10 * Math.pow(800, (i + 1) / nb); let m = 0; for (let j = Math.max(1, Math.floor(a / hz)); j <= Math.max(1, Math.ceil(b / hz)); j++) m = Math.max(m, D[j]); const v = m / 255 * sh; c.fillStyle = m > 190 ? '#FFB13B' : m > 120 ? '#E2AE4F' : '#3E78B4'; c.fillRect(sx + i * 5, sy + sh - v, 4, v); } }
  }
  hote.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.niv) lancer(+b.dataset.niv); else if (b.dataset.son) (joue === b.dataset.son ? couper() : jouer(b.dataset.son)); else if (b.hasAttribute('data-lent')) { partie.lent = !partie.lent; if (src) src.playbackRate.value = partie.lent ? .4 : 1; boutons(); } else if (b.dataset.rep) repondre(b.dataset.rep, b); else if (b.hasAttribute('data-suite')) { if (partie.fini) fin(); else { partie.i++; partie.rep = null; partie.lent = false; ecran(); jouer('malade'); } } else if (b.hasAttribute('data-accueil')) accueil(); });
  const cache = () => { if (document.hidden && joue) couper(); }; document.addEventListener('visibilitychange', cache);
  accueil();
  return { detruire() { mort = true; cancelAnimationFrame(raf); clearInterval(horloge); document.removeEventListener('visibilitychange', cache); if (src) try { src.stop(); } catch (e) {} if (ctx) ctx.close().catch(() => {}); } };
}
